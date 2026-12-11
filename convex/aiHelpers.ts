import { internalMutationGeneric, internalQueryGeneric } from "convex/server";
import { v } from "convex/values";
import { assertRoomAccess, redactCardPanStrings, type AppQueryCtx } from "./auth";

function computeAnonymizedFloorCap(caps: number[], fallbackMax: number): number {
  const valid = caps.filter((c) => Number.isFinite(c) && c > 0).sort((a, b) => a - b);
  if (valid.length === 0) return fallbackMax;
  const minCap = valid[0];
  const maxCap = valid[valid.length - 1];
  if (valid.length <= 4 || maxCap > minCap * 1.45) {
    return minCap;
  }
  const p25Index = Math.max(0, Math.floor(valid.length * 0.25));
  return valid[p25Index];
}

/**
 * Loads strictly anonymized room context for the Co-Organizer LLM & stay search actions.
 * Enforces room membership via `assertRoomAccess` and NEVER returns individual
 * `budgetMaxPrivate` values, emails, or private notes.
 */
export const getAnonymizedRoomContext = internalQueryGeneric({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    const typedCtx = ctx as unknown as AppQueryCtx;
    await assertRoomAccess(typedCtx, args.tripId);

    const trip = await typedCtx.db.get(args.tripId);
    if (!trip) throw new Error("Trip room not found.");

    const [participants, polls, messages, expenses, bookings] = await Promise.all([
      typedCtx.db
        .query("trip_participants")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect(),
      typedCtx.db
        .query("polls")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect(),
      typedCtx.db
        .query("messages")
        .withIndex("by_trip_and_scope", (q) =>
          q.eq("tripId", args.tripId).eq("scope", "room_chat")
        )
        .collect(),
      typedCtx.db
        .query("expenses")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect(),
      typedCtx.db
        .query("bookings")
        .withIndex("by_trip", (q) => q.eq("tripId", args.tripId))
        .collect(),
    ]);

    const active = participants.filter((p) => p.leftAt === undefined);
    const floorCap = computeAnonymizedFloorCap(
      active.map((p) => p.budgetMaxPrivate),
      trip.budgetRule.targetRangeMax
    );
    const dietaryTags = Array.from(new Set(active.flatMap((p) => p.dietaryTags)));
    const vibeTags = Array.from(new Set(active.flatMap((p) => p.travelVibe))).slice(0, 6);
    const validExpenses = expenses.filter((e) => e.status !== "disputed");
    const totalSpent =
      Math.round(validExpenses.reduce((sum, e) => sum + e.amount, 0) * 100) / 100;
    const perPersonSpent =
      active.length > 0 ? Math.round((totalSpent / active.length) * 100) / 100 : totalSpent;

    const shortlistedStays = bookings
      .filter((b) => b.category === "accommodation" && b.status !== "cancelled")
      .slice(-10)
      .map((b) => ({
        title: redactCardPanStrings(b.title),
        provider: b.provider || "Direct Site",
        status: b.status,
        totalCost: b.totalCost,
        currency: b.currency,
        upvotes: b.upvoterIds?.length ?? 0,
      }));

    const toIsoDate = (ms?: number) =>
      ms && Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : undefined;
    // Room-visible reservation state (ids included so the model can target them in
    // update_booking / cancel_booking tool calls). No private data.
    const confirmedBookings = bookings
      .filter((b) => b.status === "confirmed" || b.status === "locked")
      .slice(-10)
      .map((b) => ({
        id: b._id,
        category: b.category,
        title: redactCardPanStrings(b.title),
        provider: b.provider || "Direct Site",
        bookingRef: b.bookingRef ? redactCardPanStrings(b.bookingRef) : undefined,
        status: b.status,
        checkIn: toIsoDate(b.startAt),
        checkOut: toIsoDate(b.endAt),
        totalCost: b.totalCost,
        currency: b.currency,
      }));

    return {
      tripSlug: trip.inviteSlug,
      title: trip.title,
      currency: trip.budgetRule.currency,
      floorCapPerPerson: floorCap,
      targetRangeMin: trip.budgetRule.targetRangeMin,
      targetRangeMax: trip.budgetRule.targetRangeMax,
      activeMemberCount: active.length,
      expectedGroupSize: trip.expectedGroupSize ?? active.length,
      confirmedDestination: trip.confirmedDestination,
      confirmedDateRange: trip.confirmedDateRange,
      destinations: trip.destinationCandidates.map((d) => ({
        name: d.name,
        votes: d.votes,
        estimatedCostPerPerson: d.estimatedCostPerPerson,
      })),
      windows: trip.candidateWindows.map((w) => ({
        label: w.label,
        start: w.start,
        end: w.end,
        locked: w.locked,
      })),
      dietaryTags,
      vibeTags,
      shortlistedStays,
      confirmedBookings,
      openPolls: polls
        .filter((p) => p.status === "open")
        .map((p) => ({
          title: p.title,
          options: p.options.map((o) => `${o.label} (${o.voterUserIds.length} votes)`),
        })),
      expensesSummary: {
        totalSpent,
        perPersonSpent,
        count: validExpenses.length,
        items: validExpenses.slice(-12).map((e) => ({
          id: e._id,
          description: redactCardPanStrings(e.description),
          amount: e.amount,
          currency: e.currency,
          splitAcross: e.taggedParticipantIds.length,
        })),
      },
      recentMessages: messages.slice(-8).map((m) => ({
        sender: m.senderId === "ai_agent" ? "Facie AI" : m.senderName.split(" ")[0],
        content: redactCardPanStrings(m.content),
      })),
    };
  },
});

export const recordAiMessage = internalMutationGeneric({
  args: {
    tripId: v.id("trips"),
    content: v.string(),
    cardType: v.optional(v.string()),
    cardPayload: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const clean = redactCardPanStrings(args.content.trim());
    if (!clean) return;
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: clean.slice(0, 1200),
      cardType: args.cardType,
      cardPayload: args.cardPayload,
      createdAt: Date.now(),
    });
  },
});
