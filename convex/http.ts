import {
  httpActionGeneric,
  httpRouter,
  makeFunctionReference,
} from "convex/server";
import { isAllowedPartnerRedirect } from "./affiliateLinks";
import { auth } from "./auth";
import { type SettlementPayResolution } from "./settlements";

const recordAffiliateClickRef = makeFunctionReference<
  "mutation",
  {
    dealId: string;
    partner: string;
    targetUrl: string;
    clickedAt: number;
    tripSlug?: string;
    bookingId?: string;
    sourceSurface?: string;
  }
>("telemetry:recordAffiliateClick");

const getAffiliateDealByIdRef = makeFunctionReference<
  "query",
  { dealId: string },
  {
    dealId: string;
    partner: string;
    targetUrl: string;
    tripSlug?: string;
    bookingId?: string;
  } | null
>("telemetry:getAffiliateDealById");

/**
 * Fail-closed authentication for all custom Convex HTTP routes.
 *
 * RULE (all routes below): a missing `CONVEX_TELEMETRY_SECRET` in the environment is a
 * MISCONFIGURATION and must NOT degrade to open access — the route returns 503 until the
 * secret is configured in the Convex Dashboard. A header mismatch returns 401.
 *
 * OPS PREREQUISITE: set the same `CONVEX_TELEMETRY_SECRET` in Vercel AND Convex before
 * deploying this change (see docs/tech/settlements-pay-links-and-telemetry.md §9).
 */
function telemetryAuth(request: Request): "ok" | "misconfigured" | "unauthorized" {
  const expectedSecret = process.env.CONVEX_TELEMETRY_SECRET;
  if (!expectedSecret) return "misconfigured";
  return request.headers.get("x-facie-telemetry-secret") === expectedSecret ? "ok" : "unauthorized";
}

function authError(status: ReturnType<typeof telemetryAuth>): Response | null {
  if (status === "ok") return null;
  return new Response(
    JSON.stringify(
      status === "misconfigured"
        ? { error: "Telemetry endpoint is not configured on this deployment." }
        : { error: "Unauthorized" }
    ),
    { status: status === "misconfigured" ? 503 : 401, headers: { "Content-Type": "application/json" } }
  );
}

/**
 * Finite partner allowlist for registry-unknown click reports (static Edge deals that live
 * in the Next.js route, e.g. `villa-scopello`). Unknown partners are rejected so untrusted
 * callers can no longer stamp arbitrary values into `affiliate_clicks`.
 */
const KNOWN_PARTNERS = new Set<string>([
  "booking",
  "vrbo",
  "expedia",
  "hotels",
  "agoda",
  "tripcom",
  "airbnb",
  "liteapi",
  "duffel",
  "getyourguide",
  "discovercars",
  "simbye",
  "klook",
  "travelpayouts",
]);

function json(status: number, body: object, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
  path: "/affiliate-deal",
  method: "GET",
  handler: httpActionGeneric(async (ctx, request) => {
    const denied = authError(telemetryAuth(request));
    if (denied) return denied;

    const url = new URL(request.url);
    const dealId = url.searchParams.get("dealId")?.trim().slice(0, 128);
    if (!dealId) {
      return json(400, { error: "Missing dealId" });
    }

    const deal = await ctx.runQuery(getAffiliateDealByIdRef, { dealId });
    if (!deal) {
      return json(404, { error: "Not found" });
    }

    return json(200, deal, { "Cache-Control": "no-store" });
  }),
});

http.route({
  path: "/affiliate-click",
  method: "POST",
  handler: httpActionGeneric(async (ctx, request) => {
    const denied = authError(telemetryAuth(request));
    if (denied) return denied;

    const body = (await request.json().catch(() => null)) as {
      dealId?: unknown;
      partner?: unknown;
      targetUrl?: unknown;
      clickedAt?: unknown;
      tripSlug?: unknown;
      bookingId?: unknown;
      sourceSurface?: unknown;
    } | null;

    if (!body || typeof body.dealId !== "string" || !body.dealId.trim()) {
      return json(400, { error: "Invalid telemetry payload" });
    }

    const dealId = body.dealId.trim().slice(0, 128);
    const deal = await ctx.runQuery(getAffiliateDealByIdRef, { dealId });

    // partner/targetUrl (and trip/booking attribution) are derived from the deal registry
    // when the deal is known. For registry-unknown static Edge deals, body values are
    // accepted ONLY if the partner is a known partner and the URL passes the partner
    // host allowlist — closing the arbitrary-URL junk-write vector while preserving
    // static-deal click telemetry.
    let partner: string;
    let targetUrl: string;
    let tripSlug: string | undefined;
    let bookingId: string | undefined;

    if (deal) {
      partner = deal.partner;
      targetUrl = deal.targetUrl;
      tripSlug = deal.tripSlug;
      bookingId = deal.bookingId;
    } else {
      const rawPartner = typeof body.partner === "string" ? body.partner.slice(0, 32) : "";
      const rawUrl = typeof body.targetUrl === "string" ? body.targetUrl.slice(0, 2048) : "";
      if (!KNOWN_PARTNERS.has(rawPartner) || !isAllowedPartnerRedirect(rawUrl)) {
        return json(400, { error: "Unrecognized partner or target URL" });
      }
      partner = rawPartner;
      targetUrl = rawUrl;
      tripSlug =
        typeof body.tripSlug === "string" ? body.tripSlug.slice(0, 128) : undefined;
      bookingId =
        typeof body.bookingId === "string" ? body.bookingId.slice(0, 128) : undefined;
    }

    const clickedAt =
      typeof body.clickedAt === "number" && Number.isFinite(body.clickedAt)
        ? body.clickedAt
        : Date.now();

    await ctx.runMutation(recordAffiliateClickRef, {
      dealId,
      partner,
      targetUrl,
      clickedAt,
      tripSlug,
      bookingId,
      sourceSurface:
        typeof body.sourceSurface === "string" ? body.sourceSurface.slice(0, 32) : undefined,
    });

    return json(202, { ok: true });
  }),
});

http.route({
  path: "/settlement",
  method: "GET",
  handler: httpActionGeneric(async (ctx, request) => {
    const denied = authError(telemetryAuth(request));
    if (denied) return denied;

    const url = new URL(request.url);
    const slug = url.searchParams.get("slug")?.trim().slice(0, 64);
    if (!slug) {
      return json(400, { error: "Missing slug" });
    }

    const resolution = await ctx.runQuery(
      makeFunctionReference<"query", { slug: string }, SettlementPayResolution>(
        "settlements:resolveSettlementForPay"
      ),
      { slug }
    );

    if (!resolution) {
      return json(404, { error: "Settlement not found or not payable" });
    }

    return json(200, { ok: true, ...resolution }, { "Cache-Control": "no-store" });
  }),
});

export default http;
