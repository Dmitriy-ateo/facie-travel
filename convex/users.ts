import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { GenericId } from "convex/values";
import {
  appMutation,
  appQuery,
  redactCardPanStrings,
  type AppMutationCtx,
  type AppQueryCtx,
} from "./auth";
import {
  buildAnonymizedParticipantPatch,
  isDeleteConfirmationValid,
  isSoloTripForUser,
  type GdprExportData,
} from "./gdprHelpers";

async function collectUserMemberships(
  ctx: AppQueryCtx | AppMutationCtx,
  userKeys: readonly string[]
) {
  const byId = new Map<string, Awaited<ReturnType<typeof queryMembershipsByUser>>[number]>();
  for (const key of userKeys) {
    const rows = await queryMembershipsByUser(ctx, key);
    for (const row of rows) {
      byId.set(String(row._id), row);
    }
  }
  return Array.from(byId.values());
}

function queryMembershipsByUser(ctx: AppQueryCtx | AppMutationCtx, userId: string) {
  return ctx.db
    .query("trip_participants")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
}

async function deleteSoloTripGraph(
  ctx: AppMutationCtx,
  tripId: GenericId<"trips">
): Promise<void> {
  const [
    participants,
    bookings,
    transportLegs,
    polls,
    milestones,
    expenses,
    messages,
    affiliateDeals,
  ] = await Promise.all([
    ctx.db.query("trip_participants").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("bookings").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("transport_legs").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("polls").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("trip_milestones").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db
      .query("messages")
      .withIndex("by_trip_and_scope", (q) => q.eq("tripId", tripId))
      .collect(),
    ctx.db.query("affiliate_deals").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
  ]);

  for (const row of [
    ...participants,
    ...bookings,
    ...transportLegs,
    ...polls,
    ...milestones,
    ...expenses,
    ...messages,
    ...affiliateDeals,
  ]) {
    await ctx.db.delete(row._id);
  }
  await ctx.db.delete(tripId);
}

async function anonymizeSharedTripData(
  ctx: AppMutationCtx,
  tripId: GenericId<"trips">,
  userKeys: ReadonlySet<string>,
  now: number
): Promise<void> {
  const [participants, messages] = await Promise.all([
    ctx.db.query("trip_participants").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db
      .query("messages")
      .withIndex("by_trip_and_scope", (q) => q.eq("tripId", tripId))
      .collect(),
  ]);

  for (const p of participants) {
    if (userKeys.has(p.userId)) {
      await ctx.db.patch(p._id, buildAnonymizedParticipantPatch(p.leftAt, now));
    }
  }

  for (const m of messages) {
    if (m.ownerUserId && userKeys.has(m.ownerUserId)) {
      await ctx.db.delete(m._id);
    } else if (userKeys.has(m.senderId)) {
      await ctx.db.patch(m._id, { senderName: "Deleted user" });
    }
  }
}

async function deleteConvexAuthAccountData(
  ctx: AppMutationCtx,
  userId: GenericId<"users">
): Promise<void> {
  const [sessions, accounts] = await Promise.all([
    ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", userId)).collect(),
    ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
      .collect(),
  ]);

  for (const session of sessions) {
    const tokens = await ctx.db
      .query("authRefreshTokens")
      .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
      .collect();
    for (const token of tokens) {
      await ctx.db.delete(token._id);
    }
    await ctx.db.delete(session._id);
  }

  for (const account of accounts) {
    const codes = await ctx.db
      .query("authVerificationCodes")
      .withIndex("accountId", (q) => q.eq("accountId", account._id))
      .collect();
    for (const code of codes) {
      await ctx.db.delete(code._id);
    }
    await ctx.db.delete(account._id);
  }

  await ctx.db.delete(userId);
}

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

async function collectTripExportSlice(
  ctx: AppQueryCtx,
  tripId: GenericId<"trips">,
  userKeySet: ReadonlySet<string>
): Promise<{
  trip: GdprExportData["trips"][number] | null;
  messages: GdprExportData["messages"];
  bookings: GdprExportData["bookings"];
  expenses: GdprExportData["expenses"];
}> {
  const [trip, tripMsgs, tripBookings, tripExpenses] = await Promise.all([
    ctx.db.get(tripId),
    ctx.db
      .query("messages")
      .withIndex("by_trip_and_scope", (q) => q.eq("tripId", tripId))
      .collect(),
    ctx.db.query("bookings").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
  ]);

  return {
    trip: trip
      ? {
          tripId: String(trip._id),
          title: trip.title,
          inviteSlug: trip.inviteSlug,
          shortCode: trip.shortCode,
          status: trip.status,
          confirmedDestination: trip.confirmedDestination,
          confirmedDateRange: trip.confirmedDateRange,
          createdAt: trip.createdAt,
        }
      : null,
    messages: tripMsgs
      .filter((m) => userKeySet.has(m.senderId) || Boolean(m.ownerUserId && userKeySet.has(m.ownerUserId)))
      .map((m) => ({
        tripId: String(m.tripId),
        scope: m.scope,
        senderName: m.senderName,
        content: m.content,
        createdAt: m.createdAt,
      })),
    bookings: tripBookings
      .filter(
        (b) =>
          Boolean(b.proposedByUserId && userKeySet.has(b.proposedByUserId)) ||
          Boolean(b.paidByUserId && userKeySet.has(b.paidByUserId)) ||
          Boolean(b.notes?.some((n) => userKeySet.has(n.userId)))
      )
      .map((b) => ({
        tripId: String(b.tripId),
        title: b.title,
        category: b.category,
        status: b.status,
        provider: b.provider,
        bookingRef: b.bookingRef,
        locationLabel: b.locationLabel,
        totalCost: b.totalCost,
        currency: b.currency,
        externalUrl: b.externalUrl,
        createdAt: b.createdAt,
      })),
    expenses: tripExpenses
      .filter((e) => userKeySet.has(e.payerId) || e.taggedParticipantIds.some((id) => userKeySet.has(id)))
      .map((e) => ({
        tripId: String(e.tripId),
        amount: e.amount,
        currency: e.currency,
        description: e.description,
        status: e.status,
        incurredAt: e.incurredAt,
        payerId: e.payerId,
      })),
  };
}

/**
 * GDPR Art. 20 self-service portability export: returns ONLY the caller's own
 * profile, memberships (including own private budget), authored messages, bookings, and expenses.
 */
export const exportMyData = appQuery({
  args: {},
  handler: async (ctx): Promise<GdprExportData> => {
    const [authUserId, identity] = await Promise.all([
      getAuthUserId(ctx),
      ctx.auth.getUserIdentity(),
    ]);
    if (!authUserId || !identity) {
      throw new Error("Unauthorized: Sign in to export your data.");
    }

    const user = await ctx.db.get(authUserId);
    const userKeys = Array.from(new Set([identity.subject, String(authUserId)]));
    const userKeySet = new Set(userKeys);
    const memberships = await collectUserMemberships(ctx, userKeys);
    const tripIds = Array.from(new Set(memberships.map((m) => m.tripId)));
    const slices = await Promise.all(
      tripIds.map((tripId) => collectTripExportSlice(ctx, tripId, userKeySet))
    );

    return {
      exportedAt: Date.now(),
      profile: {
        userId: String(authUserId),
        email: typeof user?.email === "string" ? user.email : null,
        name: typeof user?.name === "string" ? user.name : null,
      },
      memberships: memberships.map((m) => ({
        tripId: String(m.tripId),
        role: m.role,
        name: m.name,
        email: m.email,
        departureCity: m.departureCity,
        timezone: m.timezone,
        flightSummary: m.flightSummary,
        selectedWindowIds: m.selectedWindowIds,
        availability: m.availability,
        votedDestinationIds: m.votedDestinationIds,
        travelVibe: m.travelVibe,
        dietaryTags: m.dietaryTags,
        budgetMaxPrivate: m.budgetMaxPrivate,
        privateNotes: m.privateNotes,
        leftAt: m.leftAt,
      })),
      trips: slices.flatMap((s) => (s.trip ? [s.trip] : [])),
      messages: slices.flatMap((s) => s.messages),
      bookings: slices.flatMap((s) => s.bookings),
      expenses: slices.flatMap((s) => s.expenses),
    };
  },
});

/**
 * GDPR Art. 17 self-service erasure: deletes solo trips & auth records, and anonymizes
 * shared-trip participation while preserving other travelers' penny-accurate ledger splits.
 */
export const deleteMyAccount = appMutation({
  args: {
    confirmText: v.string(),
  },
  handler: async (ctx, args) => {
    if (!isDeleteConfirmationValid(args.confirmText)) {
      throw new Error('Please type DELETE to confirm permanent account deletion.');
    }
    const [authUserId, identity] = await Promise.all([
      getAuthUserId(ctx),
      ctx.auth.getUserIdentity(),
    ]);
    if (!authUserId || !identity) {
      throw new Error("Unauthorized: Sign in to delete your account.");
    }

    const now = Date.now();
    const userKeys = Array.from(new Set([identity.subject, String(authUserId)]));
    const userKeySet = new Set(userKeys);
    const memberships = await collectUserMemberships(ctx, userKeys);
    const tripIds = Array.from(new Set(memberships.map((m) => m.tripId)));

    let deletedSoloTrips = 0;
    let anonymizedSharedTrips = 0;

    for (const tripId of tripIds) {
      const allParticipants = await ctx.db
        .query("trip_participants")
        .withIndex("by_trip", (q) => q.eq("tripId", tripId))
        .collect();
      if (isSoloTripForUser(allParticipants, userKeySet)) {
        await deleteSoloTripGraph(ctx, tripId);
        deletedSoloTrips += 1;
      } else {
        await anonymizeSharedTripData(ctx, tripId, userKeySet, now);
        anonymizedSharedTrips += 1;
      }
    }

    await deleteConvexAuthAccountData(ctx, authUserId);
    return {
      deleted: true,
      deletedSoloTrips,
      anonymizedSharedTrips,
    };
  },
});
