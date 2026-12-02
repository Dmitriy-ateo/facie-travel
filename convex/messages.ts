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
 * Sends a room chat message with mandatory card PAN redaction.
 * Free-form prose never mutates the ledger; only explicit `/paid` or `/expense` commands do.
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

    const now = Date.now();
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: identity.subject,
      senderName: membership.name,
      senderRole: membership.role,
      content: sanitized,
      createdAt: now,
    });

    const commandMatch = sanitized.match(
      /^\/(?:paid|expense)\s+[€$£]?(\d+(?:\.\d{1,2})?)\s*(?:eur|usd|gbp|€|\$|£)?\s*(?:for\s+)?(.+)?$/i
    );
    if (!commandMatch) return;

    const amount = Number(commandMatch[1]);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) return;

    const trip = await ctx.db.get(args.tripId);
    const participants = await ctx.db
      .query("trip_participants")
      .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
      .collect();
    const activeIds = participants.filter((p) => !p.leftAt).map((p) => p.userId);
    if (activeIds.length === 0) return;

    const description = redactCardPanStrings((commandMatch[2] || "Group expense").trim());
    const currency = trip?.budgetRule.currency ?? "EUR";

    await ctx.db.insert("expenses", {
      tripId: args.tripId,
      payerId: identity.subject,
      amount: Math.round(amount * 100) / 100,
      currency,
      fxRate: 1,
      description,
      splitType: "equal",
      taggedParticipantIds: activeIds,
      status: "logged",
      incurredAt: now,
      createdAt: now,
    });

    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `Logged ${currency} ${amount.toFixed(2)} for "${description}" paid by ${membership.name}. Shared ledger recalculated!`,
      cardType: "ledger_update",
      createdAt: now + 1,
    });
  },
});
