import { makeFunctionReference } from "convex/server";
import { ConvexError, v, type GenericId } from "convex/values";
import {
  appMutation,
  assertRoomAccess,
  isSameUser,
  normalizeUserId,
  redactCardPanStrings,
  type AppMutationCtx,
} from "./auth";

const syncSettlementsRef = makeFunctionReference<"mutation", { tripId: string }, void>(
  "settlements:syncSettlements"
);

/**
 * Money-safety guard: once any transfer is awaiting confirmation or already confirmed,
 * the ledger is frozen for edits/deletes. Otherwise the pair amount would change under a
 * payer who already sent funds and the creditor would confirm a different amount.
 */
async function assertLedgerNotLockedBySettlement(
  ctx: AppMutationCtx,
  tripId: GenericId<"trips">
): Promise<void> {
  const rows = await ctx.db
    .query("settlements")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect();
  if (rows.some((r) => r.status === "pending_confirmation" || r.status === "confirmed_received")) {
    throw new ConvexError(
      "A settlement is already marked paid or confirmed, so existing expenses can no longer be edited or deleted. Log a new expense for any correction."
    );
  }
}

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
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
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
      participants
        .filter((p) => p.leftAt === undefined)
        .map((p) => normalizeUserId(p.userId))
        .filter(Boolean)
    );

    const uniqueTagged = Array.from(
      new Set(args.taggedParticipantIds.map((id) => normalizeUserId(id)))
    ).filter((id) => activeMemberIds.has(id));
    if (uniqueTagged.length === 0) {
      throw new Error("At least one active room participant must be tagged for an expense.");
    }

    const now = Date.now();
    const roundedAmount = Math.round(args.amount * 100) / 100;
    const expenseId = await ctx.db.insert("expenses", {
      tripId: args.tripId,
      payerId: userId,
      amount: roundedAmount,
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

    const perPerson = (roundedAmount / uniqueTagged.length).toFixed(2);
    const travelerWord = uniqueTagged.length === 1 ? "traveler" : "travelers";
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `Added ${args.currency} ${roundedAmount.toFixed(2)} for "${cleanDescription}" paid by ${membership.name} (${args.currency} ${perPerson}/pp across ${uniqueTagged.length} ${travelerWord}).`,
      cardType: "ledger_update",
      createdAt: now + 1,
    });

    return expenseId;
  },
});

/**
 * Updates an expense's description/amount. RBAC: payer, a tagged member, or the
 * organizer. Refreshes the settlement registry afterwards so balances never drift.
 */
export const updateExpense = appMutation({
  args: {
    tripId: v.id("trips"),
    expenseId: v.id("expenses"),
    description: v.optional(v.string()),
    amount: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, expense] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.expenseId),
    ]);
    if (!trip || !expense || expense.tripId !== args.tripId) {
      throw new ConvexError("Expense not found in this trip room.");
    }
    const allowed =
      membership.role === "organizer" ||
      isSameUser(trip.organizerId, userId) ||
      isSameUser(expense.payerId, userId) ||
      expense.taggedParticipantIds.some((id) => isSameUser(id, userId));
    if (!allowed) {
      throw new ConvexError(
        "Only the payer, a tagged member, or the organizer can update this expense."
      );
    }

    await assertLedgerNotLockedBySettlement(ctx, args.tripId);
    const patch: Record<string, unknown> = {};
    if (args.description !== undefined) {
      const clean = redactCardPanStrings(args.description.trim()).slice(0, 160);
      if (!clean) throw new ConvexError("Description cannot be empty.");
      patch.description = clean;
    }
    if (args.amount !== undefined) {
      if (!Number.isFinite(args.amount) || args.amount <= 0 || args.amount > 100000) {
        throw new ConvexError("Amount must be a positive number under 100,000.");
      }
      patch.amount = Math.round(args.amount * 100) / 100;
    }
    if (Object.keys(patch).length === 0) {
      throw new ConvexError("Nothing to update.");
    }

    await ctx.db.patch(args.expenseId, patch);
    await ctx.runMutation(syncSettlementsRef, { tripId: args.tripId });
    const newDescription = (patch.description as string | undefined) || expense.description;
    const newAmount = (patch.amount as number | undefined) ?? expense.amount;
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `${membership.name} updated “${newDescription}” to ${expense.currency} ${newAmount.toFixed(2)}. Splits & balances recalculated.`,
      cardType: "ledger_update",
      createdAt: Date.now(),
    });

    return true;
  },
});

/**
 * Deletes an expense from the ledger. RBAC: payer or organizer only (stricter than
 * update — a row gone is a row gone). Refreshes the settlement registry afterwards.
 */
export const deleteExpense = appMutation({
  args: {
    tripId: v.id("trips"),
    expenseId: v.id("expenses"),
  },
  handler: async (ctx, args) => {
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId, {
      requireActive: true,
    });
    const [trip, expense] = await Promise.all([
      ctx.db.get(args.tripId),
      ctx.db.get(args.expenseId),
    ]);
    if (!trip || !expense || expense.tripId !== args.tripId) {
      throw new ConvexError("Expense not found in this trip room.");
    }
    const allowed =
      membership.role === "organizer" ||
      isSameUser(trip.organizerId, userId) ||
      isSameUser(expense.payerId, userId);
    if (!allowed) {
      throw new ConvexError("Only the payer or the organizer can delete this expense.");
    }

    await assertLedgerNotLockedBySettlement(ctx, args.tripId);
    const { description, amount, currency } = expense;
    await ctx.db.delete(args.expenseId);
    await ctx.runMutation(syncSettlementsRef, { tripId: args.tripId });
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `${membership.name} removed “${description}” (${currency} ${amount.toFixed(2)}) from the ledger. Splits & balances recalculated.`,
      cardType: "ledger_update",
      createdAt: Date.now(),
    });

    return true;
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
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId);
    const expense = await ctx.db.get(args.expenseId);
    if (!expense || expense.tripId !== args.tripId) {
      throw new Error("Expense not found in this trip room.");
    }
    if (expense.status === "disputed") {
      throw new Error("Expense is already disputed.");
    }

    const canDispute =
      expense.taggedParticipantIds.some((id) => isSameUser(id, userId)) ||
      isSameUser(expense.payerId, userId) ||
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
    const { userId, membership } = await assertRoomAccess(ctx, args.tripId);
    const expense = await ctx.db.get(args.expenseId);
    if (!expense || expense.tripId !== args.tripId || expense.status !== "disputed") {
      throw new Error("Disputed expense not found.");
    }

    const canResolve = isSameUser(expense.payerId, userId) || membership.role === "organizer";
    if (!canResolve) {
      throw new Error("Forbidden: Only payer or organizer may resolve a dispute.");
    }

    await ctx.db.patch(args.expenseId, {
      status: "logged",
      disputeNote: undefined,
    });
  },
});
