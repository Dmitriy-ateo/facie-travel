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
  }
>("telemetry:recordAffiliateClick");

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
  path: "/affiliate-click",
  method: "POST",
  handler: httpActionGeneric(async (ctx, request) => {
    const expectedSecret = process.env.CONVEX_TELEMETRY_SECRET;
    if (expectedSecret) {
      const provided = request.headers.get("x-facie-telemetry-secret");
      if (provided !== expectedSecret) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    const body = (await request.json().catch(() => null)) as {
      dealId?: unknown;
      partner?: unknown;
      targetUrl?: unknown;
      clickedAt?: unknown;
      tripSlug?: unknown;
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
      targetUrl: body.targetUrl.slice(0, 512),
      clickedAt,
      tripSlug: typeof body.tripSlug === "string" ? body.tripSlug.slice(0, 128) : undefined,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 202,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
