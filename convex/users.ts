import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { appMutation, appQuery, redactCardPanStrings } from "./auth";

/**
 * Returns the authenticated user's verified email and display name from Convex Auth's `users` table.
 * Returns null when unauthenticated.
 */
export const getMe = appQuery({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;

    return {
      userId: String(userId),
      email: typeof user.email === "string" ? user.email : null,
      name: typeof user.name === "string" ? user.name : null,
    };
  },
});

/**
 * Updates the authenticated user's display name in Convex Auth's `users` table.
 * Strictly scrubs potential card PANs and caps length to 60 characters.
 */
export const updateMyProfile = appMutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Unauthorized: Sign in to update your profile.");
    }
    const clean = redactCardPanStrings(args.name.trim()).slice(0, 60);
    await ctx.db.patch(userId, { name: clean || undefined });
    return { name: clean || null };
  },
});
