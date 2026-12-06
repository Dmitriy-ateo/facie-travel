import { v } from "convex/values";
import { appMutation, appQuery, assertRoomAccess, redactCardPanStrings } from "./auth";

export const listRoomMessages = appQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId);
    return await ctx.db
      .query("messages")
      .withIndex("by_trip_and_scope", (q) =>
        q.eq("tripId", args.tripId).eq("scope", "room_chat")
      )
      .collect();
  },
});

/**
 * Sends a team chat message with mandatory card PAN redaction.
 * Chat messages never auto-mutate the financial ledger; expenses are logged strictly
 * via interactive user confirmation cards or the Ledger/Bookings forms.
 */
export const sendRoomMessage = appMutation({
  args: {
    tripId: v.id("trips"),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const { identity, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const sanitized = redactCardPanStrings(args.content.trim());
    if (!sanitized) {
      throw new Error("Message content cannot be empty.");
    }

    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: identity.subject,
      senderName: membership.name,
      senderRole: membership.role,
      content: sanitized,
      createdAt: Date.now(),
    });
  },
});
