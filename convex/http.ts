import {
  httpActionGeneric,
  httpRouter,
  internalMutationGeneric,
  makeFunctionReference,
} from "convex/server";
import { v } from "convex/values";

export const recordAffiliateClick = internalMutationGeneric({
  args: {
    dealId: v.string(),
    partner: v.string(),
    targetUrl: v.string(),
    clickedAt: v.number(),
    tripSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("affiliate_clicks", {
      dealId: args.dealId,
      partner: args.partner,
      targetUrl: args.targetUrl,
      clickedAt: args.clickedAt,
      tripSlug: args.tripSlug,
    });
  },
});

const recordAffiliateClickRef = makeFunctionReference<
  "mutation",
  {
    dealId: string;
    partner: string;
    targetUrl: string;
    clickedAt: number;
    tripSlug?: string;
  }
>("http:recordAffiliateClick");

const http = httpRouter();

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
