import { v } from "convex/values";
import { appMutation, assertRoomAccess, redactCardPanStrings } from "./auth";

/**
 * Logs a validated group expense with mandatory PAN redaction and active member verification.
 */
export const logExpense = appMutation({
  args: {
    tripId: v.id("trips"),
    amount: v.number(),
    currency: v.string(),
    fxRate: v.optional(v.number()),
    description: v.string(),
    splitType: v.union(v.literal("equal"), v.literal("custom")),
    taggedParticipantIds: v.array(v.string()),
    receiptFileId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const { identity } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    if (!Number.isFinite(args.amount) || args.amount <= 0 || args.amount > 100000) {
      throw new Error("Expense amount must be a positive finite number.");
    }

    const cleanDescription = redactCardPanStrings(args.description.trim());
    if (!cleanDescription) {
      throw new Error("Expense description is required.");
    }

    const participants = await ctx.db
      .query("trip_participants")
      .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
      .collect();
    const activeMemberIds = new Set(
      participants.filter((p) => p.leftAt === undefined).map((p) => p.userId)
    );

    const uniqueTagged = Array.from(new Set(args.taggedParticipantIds)).filter((id) =>
      activeMemberIds.has(id)
    );
    if (uniqueTagged.length === 0) {
      throw new Error("At least one active room participant must be tagged for an expense.");
    }

    const now = Date.now();
    return await ctx.db.insert("expenses", {
      tripId: args.tripId,
      payerId: identity.subject,
      amount: Math.round(args.amount * 100) / 100,
      currency: args.currency,
      fxRate: args.fxRate ?? 1,
      description: cleanDescription,
      receiptFileId: args.receiptFileId,
      splitType: args.splitType,
      taggedParticipantIds: uniqueTagged,
      status: "logged",
      incurredAt: now,
      createdAt: now,
    });
  },
});

/**
 * Flags a logged expense as disputed (allowed for tagged members, payer, or organizer).
 */
export const flagDispute = appMutation({
  args: {
    tripId: v.id("trips"),
    expenseId: v.id("expenses"),
    disputeNote: v.string(),
  },
  handler: async (ctx, args) => {
    const { identity, membership } = await assertRoomAccess(ctx, args.tripId);
    const expense = await ctx.db.get(args.expenseId);
    if (!expense || expense.tripId !== args.tripId) {
      throw new Error("Expense not found in this trip room.");
    }
    if (expense.status === "disputed") {
      throw new Error("Expense is already disputed.");
    }

    const canDispute =
      expense.taggedParticipantIds.includes(identity.subject) ||
      expense.payerId === identity.subject ||
      membership.role === "organizer";
    if (!canDispute) {
      throw new Error("Forbidden: Only tagged members, payer, or organizer may dispute.");
    }

    const cleanNote = redactCardPanStrings(args.disputeNote.trim());
    if (!cleanNote) {
      throw new Error("Dispute note is required.");
    }

    await ctx.db.patch(args.expenseId, {
      status: "disputed",
      disputeNote: cleanNote,
    });
  },
});

/**
 * Resolves a disputed expense (payer or organizer only).
 */
export const resolveDispute = appMutation({
  args: {
    tripId: v.id("trips"),
    expenseId: v.id("expenses"),
  },
  handler: async (ctx, args) => {
    const { identity, membership } = await assertRoomAccess(ctx, args.tripId);
    const expense = await ctx.db.get(args.expenseId);
    if (!expense || expense.tripId !== args.tripId || expense.status !== "disputed") {
      throw new Error("Disputed expense not found.");
    }

    const canResolve = expense.payerId === identity.subject || membership.role === "organizer";
    if (!canResolve) {
      throw new Error("Forbidden: Only payer or organizer may resolve a dispute.");
    }

    await ctx.db.patch(args.expenseId, {
      status: "logged",
      disputeNote: undefined,
    });
  },
});
