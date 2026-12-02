import { internalMutationGeneric } from "convex/server";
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
