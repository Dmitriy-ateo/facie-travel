import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { GenericId } from "convex/values";
import {
  appMutation,
  appQuery,
  findAllMembershipsForUser,
  isSameUser,
  redactCardPanStrings,
  type AppMutationCtx,
  type AppQueryCtx,
} from "./auth";
import {
  buildAnonymizedParticipantPatch,
  isDeleteConfirmationValid,
  isSoloTripForUser,
  matchesAuthUserKey,
  type GdprExportData,
} from "./gdprHelpers";

async function collectAllUserKeys(
  ctx: AppQueryCtx | AppMutationCtx,
  authUserId: GenericId<"users">,
  identitySubject: string
): Promise<string[]> {
  const authUserIdStr = String(authUserId);
  const sessions = await ctx.db
    .query("authSessions")
    .withIndex("userId", (q) => q.eq("userId", authUserId))
    .collect();
  return Array.from(
    new Set([
      identitySubject,
      authUserIdStr,
      ...sessions.map((s) => `${authUserIdStr}|${String(s._id)}`),
    ])
  );
}

async function collectUserMemberships(
  ctx: AppQueryCtx | AppMutationCtx,
  userKeys: readonly string[],
  authUserIdStr?: string
) {
  const byId = new Map<string, Awaited<ReturnType<typeof queryMembershipsByUser>>[number]>();
  for (const key of userKeys) {
    const rows = await queryMembershipsByUser(ctx, key);
    for (const row of rows) {
      byId.set(String(row._id), row);
    }
  }
  if (authUserIdStr) {
    const legacyOrCanonical = await findAllMembershipsForUser(ctx, authUserIdStr);
    for (const row of legacyOrCanonical) {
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

async function deleteStorageFileSafe(
  ctx: AppMutationCtx,
  fileId: GenericId<"_storage"> | undefined
): Promise<void> {
  if (!fileId) return;
  try {
    await ctx.storage.delete(fileId);
  } catch {
    // Missing or already-removed storage objects must not block account erasure
  }
}

async function deleteSoloTripGraph(
  ctx: AppMutationCtx,
  tripId: GenericId<"trips">,
  authUserIdStr: string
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
    settlements,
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
    ctx.db.query("settlements").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
  ]);

  await Promise.all([
    ...bookings.map((b) => deleteStorageFileSafe(ctx, b.voucherFileId)),
    ...expenses.map((e) => deleteStorageFileSafe(ctx, e.receiptFileId)),
    ...messages.map((m) => deleteStorageFileSafe(ctx, m.audioFileId)),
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
    ...settlements,
  ]) {
    await ctx.db.delete(row._id);
  }
  await ctx.db.delete(tripId);

  // A departing user's own payment profile row is erased with the auth records.
  const profileRows = await ctx.db
    .query("user_profiles")
    .withIndex("by_user", (q) => q.eq("userId", authUserIdStr))
    .collect();
  for (const row of profileRows) {
    await ctx.db.delete(row._id);
  }
}

async function anonymizeSharedTripData(
  ctx: AppMutationCtx,
  tripId: GenericId<"trips">,
  authUserIdStr: string,
  userKeys: ReadonlySet<string>,
  now: number
): Promise<void> {
  const [trip, participants, messages, bookings] = await Promise.all([
    ctx.db.get(tripId),
    ctx.db.query("trip_participants").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
    ctx.db
      .query("messages")
      .withIndex("by_trip_and_scope", (q) => q.eq("tripId", tripId))
      .collect(),
    ctx.db.query("bookings").withIndex("by_trip", (q) => q.eq("tripId", tripId)).collect(),
  ]);

  if (trip && matchesAuthUserKey(trip.organizerId, authUserIdStr, userKeys)) {
    await ctx.db.patch(trip._id, { organizerName: "Deleted user" });
  }

  for (const p of participants) {
    if (matchesAuthUserKey(p.userId, authUserIdStr, userKeys)) {
      await ctx.db.patch(p._id, buildAnonymizedParticipantPatch(p.leftAt, now));
    }
  }

  for (const m of messages) {
    if (matchesAuthUserKey(m.ownerUserId, authUserIdStr, userKeys)) {
      await ctx.db.delete(m._id);
    } else if (matchesAuthUserKey(m.senderId, authUserIdStr, userKeys)) {
      await ctx.db.patch(m._id, { senderName: "Deleted user" });
    }
  }

  for (const b of bookings) {
    const proposedByUser = matchesAuthUserKey(b.proposedByUserId, authUserIdStr, userKeys);
    const hasUserNote = Boolean(b.notes?.some((n) => matchesAuthUserKey(n.userId, authUserIdStr, userKeys)));
    if (!proposedByUser && !hasUserNote) continue;

    await ctx.db.patch(b._id, {
      ...(proposedByUser ? { proposedByName: "Deleted user" } : {}),
      ...(hasUserNote && b.notes
        ? {
            notes: b.notes.map((n) =>
              matchesAuthUserKey(n.userId, authUserIdStr, userKeys)
                ? { ...n, userName: "Deleted user" }
                : n
            ),
          }
        : {}),
    });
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

export const SAFE_PAYMENT_HANDLE_PATTERN = /^[a-zA-Z0-9._-]{2,64}$/;

/**
 * Returns the authenticated user's verified email, display name, and payment preferences
 * (joined from `user_profiles`) from Convex Auth's `users` table. Returns null when unauthenticated.
 */
export const getMe = appQuery({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const [user, profile] = await Promise.all([
      ctx.db.get(userId),
      ctx.db
        .query("user_profiles")
        .withIndex("by_user", (q) => q.eq("userId", String(userId)))
        .first(),
    ]);
    if (!user) return null;

    return {
      userId: String(userId),
      email: typeof user.email === "string" ? user.email : null,
      name: typeof user.name === "string" ? user.name : null,
      paymentProvider: profile?.paymentProvider ?? null,
      paymentHandle: profile?.paymentHandle ?? null,
      currency: profile?.currency ?? null,
      locale: profile?.locale ?? null,
    };
  },
});

function assertValidPaymentHandle(cleanHandle: string) {
  if (cleanHandle !== "" && !SAFE_PAYMENT_HANDLE_PATTERN.test(cleanHandle)) {
    throw new Error(
      "Payment handle must be 2-64 characters (letters, digits, dot, dash, underscore)."
    );
  }
}

async function upsertPaymentPreferences(
  ctx: AppMutationCtx,
  userId: GenericId<"users">,
  args: {
    paymentProvider?: "revolut" | "wise" | "venmo" | "paypal";
    paymentHandle?: string;
    currency?: string;
  }
) {
  const cleanHandle = redactCardPanStrings(args.paymentHandle?.trim() || "").replace(/^@/, "");
  const touched = [args.paymentHandle, args.paymentProvider, args.currency];
  if (touched.every((x) => x === undefined)) return;
  assertValidPaymentHandle(cleanHandle);
  const existing = await ctx.db
    .query("user_profiles")
    .withIndex("by_user", (q) => q.eq("userId", String(userId)))
    .first();
  const nextProvider = args.paymentProvider ?? existing?.paymentProvider ?? "revolut";
  const nextHandle = cleanHandle || existing?.paymentHandle || "";
  const nextCurrency =
    args.currency?.trim().toUpperCase().slice(0, 3) || existing?.currency || "EUR";
  const patch = {
    paymentProvider: nextProvider,
    paymentHandle: nextHandle,
    currency: /^[A-Z]{3}$/.test(nextCurrency) ? nextCurrency : "EUR",
    updatedAt: Date.now(),
  };
  if (existing) {
    await ctx.db.patch(existing._id, patch);
  } else {
    await ctx.db.insert("user_profiles", { userId: String(userId), ...patch });
  }
}

async function propagateDisplayName(ctx: AppMutationCtx, userIdStr: string, clean: string) {
  const prefixStart = `${userIdStr}|`;
  const prefixEnd = `${userIdStr}}`;
  const [exactRows, legacyRows] = await Promise.all([
    ctx.db
      .query("trip_participants")
      .withIndex("by_user", (q) => q.eq("userId", userIdStr))
      .collect(),
    ctx.db
      .query("trip_participants")
      .withIndex("by_user", (q) => q.gte("userId", prefixStart).lt("userId", prefixEnd))
      .collect(),
  ]);
  const uniqueTripIds = Array.from(new Set([...exactRows, ...legacyRows].map((m) => m.tripId)));
  await Promise.all([
    ...[...exactRows, ...legacyRows]
      .filter((m) => m.name !== clean)
      .map((m) => ctx.db.patch(m._id, { name: clean })),
    ...uniqueTripIds.map(async (tripId) => {
      const trip = await ctx.db.get(tripId);
      if (trip && isSameUser(trip.organizerId, userIdStr) && trip.organizerName !== clean) {
        await ctx.db.patch(trip._id, { organizerName: clean });
      }
    }),
  ]);
}

/**
 * Updates the authenticated user's display name and payment preferences. The name is
 * strictly scrubbed for card PANs (60-char cap); the payment handle is PAN-scrubbed,
 * pattern-validated, and stored in `user_profiles` (non-custodial: it only powers the
 * server-side `facie.to/pay` deep-link resolution).
 */
/**
 * Persists the authenticated user's preferred UI locale (`en` | `uk`) on `user_profiles`
 * so their language preference stays synced across desktop and mobile sessions.
 */
export const updateLocale = appMutation({
  args: {
    locale: v.union(v.literal("en"), v.literal("uk")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Unauthorized: Sign in to update your language preference.");
    }
    const existing = await ctx.db
      .query("user_profiles")
      .withIndex("by_user", (q) => q.eq("userId", String(userId)))
      .first();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { locale: args.locale, updatedAt: now });
    } else {
      await ctx.db.insert("user_profiles", {
        userId: String(userId),
        paymentProvider: "revolut",
        paymentHandle: "",
        currency: "EUR",
        locale: args.locale,
        updatedAt: now,
      });
    }
    return { locale: args.locale };
  },
});

export const updateMyProfile = appMutation({
  args: {
    name: v.string(),
    paymentProvider: v.optional(
      v.union(v.literal("revolut"), v.literal("wise"), v.literal("venmo"), v.literal("paypal"))
    ),
    paymentHandle: v.optional(v.string()),
    currency: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Unauthorized: Sign in to update your profile.");
    }
    const clean = redactCardPanStrings(args.name.trim()).slice(0, 60);
    await ctx.db.patch(userId, { name: clean || undefined });

    await upsertPaymentPreferences(ctx, userId, args);
    if (clean) {
      await propagateDisplayName(ctx, String(userId), clean);
    }
    const finalProfile = await ctx.db
      .query("user_profiles")
      .withIndex("by_user", (q) => q.eq("userId", String(userId)))
      .first();
    return {
      name: clean || null,
      paymentProvider: finalProfile?.paymentProvider ?? "revolut",
      paymentHandle: finalProfile?.paymentHandle ?? null,
      currency: finalProfile?.currency ?? "EUR",
    };
  },
});

async function collectTripExportSlice(
  ctx: AppQueryCtx,
  tripId: GenericId<"trips">,
  authUserIdStr: string,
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
      .filter(
        (m) =>
          matchesAuthUserKey(m.senderId, authUserIdStr, userKeySet) ||
          matchesAuthUserKey(m.ownerUserId, authUserIdStr, userKeySet)
      )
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
          matchesAuthUserKey(b.proposedByUserId, authUserIdStr, userKeySet) ||
          matchesAuthUserKey(b.paidByUserId, authUserIdStr, userKeySet) ||
          Boolean(b.notes?.some((n) => matchesAuthUserKey(n.userId, authUserIdStr, userKeySet)))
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
      .filter(
        (e) =>
          matchesAuthUserKey(e.payerId, authUserIdStr, userKeySet) ||
          e.taggedParticipantIds.some((id) => matchesAuthUserKey(id, authUserIdStr, userKeySet))
      )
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

    const authUserIdStr = String(authUserId);
    const [user, userKeys] = await Promise.all([
      ctx.db.get(authUserId),
      collectAllUserKeys(ctx, authUserId, identity.subject),
    ]);
    const userKeySet = new Set(userKeys);
    const memberships = await collectUserMemberships(ctx, userKeys, authUserIdStr);
    const tripIds = Array.from(new Set(memberships.map((m) => m.tripId)));
    const slices = await Promise.all(
      tripIds.map((tripId) => collectTripExportSlice(ctx, tripId, authUserIdStr, userKeySet))
    );

    return {
      exportedAt: Date.now(),
      profile: {
        userId: authUserIdStr,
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
    const authUserIdStr = String(authUserId);
    const userKeys = await collectAllUserKeys(ctx, authUserId, identity.subject);
    const userKeySet = new Set(userKeys);
    const memberships = await collectUserMemberships(ctx, userKeys, authUserIdStr);
    const tripIds = Array.from(new Set(memberships.map((m) => m.tripId)));

    let deletedSoloTrips = 0;
    let anonymizedSharedTrips = 0;

    for (const tripId of tripIds) {
      const allParticipants = await ctx.db
        .query("trip_participants")
        .withIndex("by_trip", (q) => q.eq("tripId", tripId))
        .collect();
      if (isSoloTripForUser(allParticipants, authUserIdStr, userKeySet)) {
        await deleteSoloTripGraph(ctx, tripId, authUserIdStr);
        deletedSoloTrips += 1;
      } else {
        await anonymizeSharedTripData(ctx, tripId, authUserIdStr, userKeySet, now);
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
