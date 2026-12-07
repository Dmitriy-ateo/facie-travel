import { internalMutationGeneric, internalQueryGeneric } from "convex/server";
import { v } from "convex/values";
import { isAllowedPartnerRedirect } from "./affiliateLinks";
import type { AppQueryCtx } from "./auth";

export const recordAffiliateClick = internalMutationGeneric({
  args: {
    dealId: v.string(),
    partner: v.string(),
    targetUrl: v.string(),
    clickedAt: v.number(),
    tripSlug: v.optional(v.string()),
    bookingId: v.optional(v.string()),
    sourceSurface: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("affiliate_clicks", {
      dealId: args.dealId,
      partner: args.partner,
      targetUrl: args.targetUrl,
      clickedAt: args.clickedAt,
      tripSlug: args.tripSlug,
      bookingId: args.bookingId,
      sourceSurface: args.sourceSurface,
    });
  },
});

export const createAffiliateDeals = internalMutationGeneric({
  args: {
    deals: v.array(
      v.object({
        dealId: v.string(),
        tripId: v.optional(v.id("trips")),
        tripSlug: v.optional(v.string()),
        bookingId: v.optional(v.id("bookings")),
        partner: v.string(),
        targetUrl: v.string(),
        searchSummary: v.optional(v.string()),
        expiresAt: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    for (const deal of args.deals) {
      await ctx.db.insert("affiliate_deals", {
        dealId: deal.dealId.slice(0, 128),
        tripId: deal.tripId,
        tripSlug: deal.tripSlug?.slice(0, 128),
        bookingId: deal.bookingId,
        partner: deal.partner.slice(0, 64),
        targetUrl: deal.targetUrl.slice(0, 1024),
        searchSummary: deal.searchSummary?.slice(0, 180),
        createdAt: now,
        expiresAt: deal.expiresAt,
      });
    }
  },
});

export const getAffiliateDealById = internalQueryGeneric({
  args: { dealId: v.string() },
  handler: async (ctx, args) => {
    const typedCtx = ctx as unknown as AppQueryCtx;
    const deal = await typedCtx.db
      .query("affiliate_deals")
      .withIndex("by_deal_id", (q) => q.eq("dealId", args.dealId))
      .first();
    if (!deal) return null;
    if (deal.expiresAt < Date.now()) return null;
    return {
      dealId: deal.dealId,
      partner: deal.partner,
      targetUrl: deal.targetUrl,
      tripSlug: deal.tripSlug,
      bookingId: deal.bookingId ? String(deal.bookingId) : undefined,
    };
  },
});

export const updateAffiliateDealTargetUrl = internalMutationGeneric({
  args: {
    dealId: v.string(),
    targetUrl: v.string(),
  },
  handler: async (ctx, args) => {
    if (!isAllowedPartnerRedirect(args.targetUrl) || args.targetUrl.length > 1024) {
      return;
    }
    const deal = await ctx.db
      .query("affiliate_deals")
      .withIndex("by_deal_id", (q) => q.eq("dealId", args.dealId))
      .first();
    if (!deal) return;
    await ctx.db.patch(deal._id, { targetUrl: args.targetUrl });
  },
});
