import {
  httpActionGeneric,
  httpRouter,
  makeFunctionReference,
} from "convex/server";
import { auth } from "./auth";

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

function isAuthorizedTelemetryRequest(request: Request): boolean {
  const expectedSecret = process.env.CONVEX_TELEMETRY_SECRET;
  if (!expectedSecret) return true;
  return request.headers.get("x-facie-telemetry-secret") === expectedSecret;
}

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
  path: "/affiliate-deal",
  method: "GET",
  handler: httpActionGeneric(async (ctx, request) => {
    if (!isAuthorizedTelemetryRequest(request)) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const url = new URL(request.url);
    const dealId = url.searchParams.get("dealId")?.trim().slice(0, 128);
    if (!dealId) {
      return new Response(JSON.stringify({ error: "Missing dealId" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const deal = await ctx.runQuery(getAffiliateDealByIdRef, { dealId });
    if (!deal) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(deal), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }),
});

http.route({
  path: "/affiliate-click",
  method: "POST",
  handler: httpActionGeneric(async (ctx, request) => {
    if (!isAuthorizedTelemetryRequest(request)) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = (await request.json().catch(() => null)) as {
      dealId?: unknown;
      partner?: unknown;
      targetUrl?: unknown;
      clickedAt?: unknown;
      tripSlug?: unknown;
      bookingId?: unknown;
      sourceSurface?: unknown;
    } | null;

    if (
      !body ||
      typeof body.dealId !== "string" ||
      typeof body.partner !== "string" ||
      typeof body.targetUrl !== "string"
    ) {
      return new Response(JSON.stringify({ error: "Invalid telemetry payload" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const clickedAt =
      typeof body.clickedAt === "number" && Number.isFinite(body.clickedAt)
        ? body.clickedAt
        : Date.now();

    await ctx.runMutation(recordAffiliateClickRef, {
      dealId: body.dealId.slice(0, 128),
      partner: body.partner.slice(0, 64),
      targetUrl: body.targetUrl.slice(0, 1024),
      clickedAt,
      tripSlug: typeof body.tripSlug === "string" ? body.tripSlug.slice(0, 128) : undefined,
      bookingId: typeof body.bookingId === "string" ? body.bookingId.slice(0, 128) : undefined,
      sourceSurface:
        typeof body.sourceSurface === "string" ? body.sourceSurface.slice(0, 32) : undefined,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 202,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
