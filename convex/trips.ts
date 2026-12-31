import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import type { DataModelFromSchemaDefinition, GenericDatabaseReader } from "convex/server";
import type schema from "./schema";
import {
  appMutation,
  appQuery,
  assertOrganizerAccess,
  assertRoomAccess,
  findAllMembershipsForUser,
  findTripMembershipForUser,
  isSameUser,
  maskParticipantBudgets,
  redactCardPanStrings,
  resolveCanonicalUserId,
  type AppMutationCtx,
  type AppQueryCtx,
} from "./auth";
import { generateConvexShortCode, isCompactShortCode } from "./shortCode";
import { recordFunnelEventRef } from "./funnel";

type AppDbReader = GenericDatabaseReader<DataModelFromSchemaDefinition<typeof schema>>;

async function findTripByInviteKey(db: AppDbReader, rawKey: string) {
  const key = rawKey.trim().toLowerCase();
  if (!key) return null;
  const byShort = await db
    .query("trips")
    .withIndex("by_short_code", (q) => q.eq("shortCode", key))
    .unique();
  if (byShort) return byShort;
  return db
    .query("trips")
    .withIndex("by_invite_slug", (q) => q.eq("inviteSlug", key))
    .unique();
}

async function isShortCodeTaken(
  db: AppDbReader,
  code: string,
  ignoreTripId?: string
): Promise<boolean> {
  const byShort = await db
    .query("trips")
    .withIndex("by_short_code", (q) => q.eq("shortCode", code))
    .first();
  if (byShort && String(byShort._id) !== ignoreTripId) return true;
  const bySlug = await db
    .query("trips")
    .withIndex("by_invite_slug", (q) => q.eq("inviteSlug", code))
    .first();
  return Boolean(bySlug && String(bySlug._id) !== ignoreTripId);
}

async function allocateUniqueShortCode(
  db: AppDbReader,
  preferred?: string,
  ignoreTripId?: string
): Promise<string> {
  if (preferred && isCompactShortCode(preferred)) {
    const clean = preferred.trim().toLowerCase();
    if (!(await isShortCodeTaken(db, clean, ignoreTripId))) return clean;
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = generateConvexShortCode();
    if (!(await isShortCodeTaken(db, candidate, ignoreTripId))) return candidate;
  }
  return generateConvexShortCode(9);
}

/**
 * Public-safe invite preview for `/join/[slug]`.
 * Strictly omits private participant budgets and personal emails.
 */
export const getInvitePreview = appQuery({
  args: { inviteSlug: v.string() },
  handler: async (ctx, args) => {
    const trip = await findTripByInviteKey(ctx.db, args.inviteSlug);
    if (!trip) return null;

    const participants = await ctx.db
      .query("trip_participants")
      .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
      .collect();

    return {
      tripId: trip._id,
      inviteSlug: trip.inviteSlug,
      shortCode: trip.shortCode,
      title: trip.title,
      organizerName: trip.organizerName,
      hostNote: trip.hostNote,
      expectedGroupSize: trip.expectedGroupSize ?? 5,
      candidateWindows: trip.candidateWindows,
      destinationCandidates: trip.destinationCandidates,
      allowDestinationWriteIns: trip.allowDestinationWriteIns,
      budgetRule: trip.budgetRule,
      onboardedFirstNames: participants.map((p) => p.name.split(" ")[0]),
    };
  },
});

async function resolveEffectiveProfileName(
  ctx: AppQueryCtx | AppMutationCtx
): Promise<string | null> {
  const authUserId = await getAuthUserId(ctx);
  if (!authUserId) return null;
  const user = await ctx.db.get(authUserId);
  const clean = typeof user?.name === "string" ? user.name.trim() : "";
  return clean && clean !== "Your friend" ? clean : null;
}

function applyEffectiveProfileNameToSnapshot<
  TTrip extends { organizerId: string; organizerName: string },
  TParticipant extends { userId: string; name: string },
>(
  trip: TTrip,
  participants: TParticipant[],
  userId: string,
  effectiveName: string | null
): { trip: TTrip; participants: TParticipant[] } {
  if (!effectiveName) return { trip, participants };
  const patchedTrip =
    isSameUser(trip.organizerId, userId) && trip.organizerName === "Your friend"
      ? { ...trip, organizerName: effectiveName }
      : trip;
  const patchedParticipants = participants.map((p) =>
    isSameUser(p.userId, userId) && p.name === "Your friend"
      ? { ...p, name: effectiveName }
      : p
  );
  return { trip: patchedTrip, participants: patchedParticipants };
}

/**
 * Lists all trip room snapshots for the currently authenticated user.
 * Returns [] when unauthenticated so the client can gracefully fall back to local/demo mode.
 * Always masks non-self `budgetMaxPrivate` values via `maskParticipantBudgets`.
 */
export const listMyTrips = appQuery({
  args: {},
  handler: async (ctx) => {
    const resolved = await resolveCanonicalUserId(ctx);
    if (!resolved) return [];

    const [memberships, effectiveName] = await Promise.all([
      findAllMembershipsForUser(ctx, resolved.userId),
      resolveEffectiveProfileName(ctx),
    ]);

    const snapshots = await Promise.all(
      memberships.map(async (m) => {
        const trip = await ctx.db.get(m.tripId);
        if (!trip) return null;

        const [participants, bookings, transportLegs, polls, milestones, expenses, messages] =
          await Promise.all([
            ctx.db
              .query("trip_participants")
              .withIndex("by_trip", (q) => q.eq("tripId", m.tripId))
              .collect(),
            ctx.db.query("bookings").withIndex("by_trip", (q) => q.eq("tripId", m.tripId)).collect(),
            ctx.db
              .query("transport_legs")
              .withIndex("by_trip", (q) => q.eq("tripId", m.tripId))
              .collect(),
            ctx.db.query("polls").withIndex("by_trip", (q) => q.eq("tripId", m.tripId)).collect(),
            ctx.db
              .query("trip_milestones")
              .withIndex("by_trip", (q) => q.eq("tripId", m.tripId))
              .collect(),
            ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", m.tripId)).collect(),
            ctx.db
              .query("messages")
              .withIndex("by_trip_and_scope", (q) =>
                q.eq("tripId", m.tripId).eq("scope", "room_chat")
              )
              .collect(),
          ]);

        const patched = applyEffectiveProfileNameToSnapshot(
          trip,
          participants,
          resolved.userId,
          effectiveName
        );

        return {
          trip: patched.trip,
          participants: maskParticipantBudgets(patched.participants, resolved.userId),
          bookings,
          transportLegs,
          polls,
          milestones,
          expenses,
          messages,
        };
      })
    );

    return snapshots
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .sort((a, b) => b.trip.createdAt - a.trip.createdAt);
  },
});

/**
 * Full authenticated room snapshot for `/dashboard/rooms/[slug]`.
 * Enforces room membership and masks all non-self `budgetMaxPrivate` values.
 */
export const getRoomSnapshot = appQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    const { userId } = await assertRoomAccess(ctx, args.tripId);
    const [trip, effectiveName] = await Promise.all([
      ctx.db.get(args.tripId),
      resolveEffectiveProfileName(ctx),
    ]);
    if (!trip) return null;

    const [participants, bookings, transportLegs, polls, milestones, expenses, messages] =
      await Promise.all([
        ctx.db.query("trip_participants").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("bookings").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("transport_legs").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("polls").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("trip_milestones").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db
          .query("messages")
          .withIndex("by_trip_and_scope", (q) =>
            q.eq("tripId", args.tripId).eq("scope", "room_chat")
          )
          .collect(),
      ]);

    const patched = applyEffectiveProfileNameToSnapshot(
      trip,
      participants,
      userId,
      effectiveName
    );

    return {
      trip: patched.trip,
      participants: maskParticipantBudgets(patched.participants, userId),
      bookings,
      transportLegs,
      polls,
      milestones,
      expenses,
      messages,
    };
  },
});

function sanitizeRoomCreateInputs(
  rawOrganizerName: string | undefined,
  identityName: string | undefined,
  expectedGroupSize: number | undefined
): { organizerName: string; expectedGroupSize: number | undefined } {
  const raw = rawOrganizerName?.trim() || identityName || "Your friend";
  const organizerName = redactCardPanStrings(raw).slice(0, 60) || "Your friend";
  const safeGroupSize =
    typeof expectedGroupSize === "number" && Number.isFinite(expectedGroupSize)
      ? Math.min(12, Math.max(1, Math.round(expectedGroupSize)))
      : undefined;
  return { organizerName, expectedGroupSize: safeGroupSize };
}

/**
 * Creates a new trip room from organizer setup and registers the organizer as a participant.
 */
export const createRoom = appMutation({
  args: {
    inviteSlug: v.string(),
    title: v.string(),
    rawPrompt: v.string(),
    currency: v.string(),
    targetRangeMin: v.number(),
    targetRangeMax: v.number(),
    allowDestinationWriteIns: v.boolean(),
    candidateWindows: v.array(
      v.object({
        id: v.string(),
        label: v.string(),
        start: v.string(),
        end: v.string(),
        timezone: v.string(),
        locked: v.boolean(),
      })
    ),
    destinationCandidates: v.array(
      v.object({
        id: v.string(),
        name: v.string(),
        subRegion: v.string(),
        highlightIcon: v.string(),
        highlightText: v.string(),
        summaryLine: v.string(),
        estimatedCostPerPerson: v.number(),
        fitLabel: v.string(),
        votes: v.number(),
        aiSuggested: v.boolean(),
        proposedByUserId: v.optional(v.string()),
      })
    ),
    organizerName: v.optional(v.string()),
    expectedGroupSize: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveCanonicalUserId(ctx);
    if (!resolved) {
      throw new Error("Unauthorized: Sign in to create a trip room.");
    }
    const { identity, userId } = resolved;

    const cleanSlug = args.inviteSlug.trim().toLowerCase();
    if (!cleanSlug) {
      throw new Error("Invite slug is required.");
    }
    const effectiveProfileName = await resolveEffectiveProfileName(ctx);
    const explicitOrganizerName = args.organizerName?.trim();
    const preferredOrganizerName =
      explicitOrganizerName && explicitOrganizerName !== "Your friend"
        ? explicitOrganizerName
        : effectiveProfileName ?? identity.name;
    const { organizerName: cleanOrganizerName, expectedGroupSize: safeGroupSize } =
      sanitizeRoomCreateInputs(preferredOrganizerName, identity.name, args.expectedGroupSize);
    const existingSlug = await ctx.db
      .query("trips")
      .withIndex("by_invite_slug", (q) => q.eq("inviteSlug", cleanSlug))
      .first();
    if (existingSlug) {
      if (isSameUser(existingSlug.organizerId, userId)) {
        await ctx.db.patch(existingSlug._id, {
          title: args.title,
          organizerName: cleanOrganizerName,
          expectedGroupSize: safeGroupSize ?? existingSlug.expectedGroupSize,
          tripBrief: {
            rawPrompt: args.rawPrompt,
            estimatedBudgetPerPerson: args.targetRangeMax,
            currency: args.currency,
          },
          candidateWindows: args.candidateWindows,
          destinationCandidates: args.destinationCandidates,
          allowDestinationWriteIns: args.allowDestinationWriteIns,
          budgetRule: {
            mode: "floor_bound",
            currency: args.currency,
            targetRangeMin: args.targetRangeMin,
            targetRangeMax: args.targetRangeMax,
            decisionWindowHours: existingSlug.budgetRule.decisionWindowHours,
          },
        });
        return existingSlug._id;
      }
      throw new Error("Invite slug already exists.");
    }

    if (
      !Number.isFinite(args.targetRangeMin) ||
      !Number.isFinite(args.targetRangeMax) ||
      args.targetRangeMin <= 0 ||
      args.targetRangeMin > args.targetRangeMax
    ) {
      throw new Error("Budget range must be positive with min <= max.");
    }

    const now = Date.now();
    const organizerName = cleanOrganizerName;
    const shortCode = await allocateUniqueShortCode(ctx.db, cleanSlug);
    const tripId = await ctx.db.insert("trips", {
      inviteSlug: cleanSlug,
      shortCode,
      title: args.title,
      organizerId: userId,
      organizerName,
      expectedGroupSize: safeGroupSize ?? 5,
      tripBrief: {
        rawPrompt: args.rawPrompt,
        estimatedBudgetPerPerson: args.targetRangeMax,
        currency: args.currency,
      },
      status: "onboarding",
      candidateWindows: args.candidateWindows,
      destinationCandidates: args.destinationCandidates,
      allowDestinationWriteIns: args.allowDestinationWriteIns,
      budgetRule: {
        mode: "floor_bound",
        currency: args.currency,
        targetRangeMin: args.targetRangeMin,
        targetRangeMax: args.targetRangeMax,
        decisionWindowHours: 72,
      },
      createdAt: now,
    });

    await ctx.db.insert("trip_participants", {
      tripId,
      userId,
      name: organizerName,
      email: identity.email,
      role: "organizer",
      roleBadge: "Organizer",
      onboardingStep: 5,
      quizCompleted: true,
      selectedWindowIds: args.candidateWindows[0] ? [args.candidateWindows[0].id] : [],
      availability: [],
      votedDestinationIds: args.destinationCandidates[0] ? [args.destinationCandidates[0].id] : [],
      travelVibe: ["Balanced Pace"],
      dietaryTags: [],
      budgetMaxPrivate: args.targetRangeMax,
    });

    await ctx.db.insert("messages", {
      tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `Trip room "${args.title}" is live! Share facie.to/j/${shortCode} to collect 60s alignment votes.`,
      createdAt: now,
    });

    // Funnel: new room created (idempotent slug-reuse path above deliberately skips this).
    await ctx.runMutation(recordFunnelEventRef, {
      step: "room_created",
      tripId,
      tripSlug: cleanSlug,
      actorUserId: userId,
    });

    return tripId;
  },
});

function mergeWildcardDestinations<
  TDest extends {
    id: string;
    name: string;
    subRegion: string;
    highlightIcon: string;
    highlightText: string;
    summaryLine: string;
    estimatedCostPerPerson: number;
    fitLabel: string;
    votes: number;
    aiSuggested: boolean;
    proposedByUserId?: string;
  },
>(
  existing: TDest[],
  votedIds: Set<string>,
  customDestinations: string[] | undefined,
  allowWriteIns: boolean,
  targetRangeMax: number,
  cleanName: string,
  userId: string
): TDest[] {
  const updated = [...existing];
  if (!allowWriteIns || !customDestinations?.length) return updated;

  const existingNames = new Set(updated.map((d) => d.name.trim().toLowerCase()));
  for (const rawPlace of customDestinations.slice(0, 5)) {
    const place = rawPlace.trim().slice(0, 80);
    if (!place || existingNames.has(place.toLowerCase())) continue;
    const newId = `dest_wildcard_${Date.now()}_${updated.length}`;
    updated.push({
      id: newId,
      name: place,
      subRegion: "Member Wildcard Pick",
      highlightIcon: "sunny",
      highlightText: "Suggested during 60s quiz",
      summaryLine: `Suggested by ${cleanName}`,
      // CRITICAL PRIVACY GUARDRAIL: never stamp budgetMaxPrivate onto destination cards
      estimatedCostPerPerson: targetRangeMax,
      fitLabel: "Wildcard",
      votes: 0,
      aiSuggested: false,
      proposedByUserId: userId,
    } as TDest);
    votedIds.add(newId);
    existingNames.add(place.toLowerCase());
  }
  return updated;
}

/**
 * Authenticated invitee onboarding submission for `/join/[slug]`.
 * Upserts the caller's participant record (storing `budgetMaxPrivate` strictly in `trip_participants`,
 * never on `trips`) and updates destination vote counts without duplicate inflation.
 */
export const submitOnboarding = appMutation({
  args: {
    inviteSlug: v.string(),
    name: v.string(),
    email: v.optional(v.string()),
    departureCity: v.optional(v.string()),
    timezone: v.optional(v.string()),
    selectedWindowIds: v.array(v.string()),
    availability: v.array(v.string()),
    votedDestinationIds: v.array(v.string()),
    travelVibe: v.array(v.string()),
    dietaryTags: v.array(v.string()),
    budgetMaxPrivate: v.number(),
    customDestinations: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveCanonicalUserId(ctx);
    if (!resolved) {
      // ConvexError messages survive production redaction so the invitee sees an actionable reason.
      throw new ConvexError("Please verify your email with the 6-digit code before joining this trip room.");
    }
    const { identity, userId } = resolved;

    const trip = await findTripByInviteKey(ctx.db, args.inviteSlug);
    if (!trip) {
      throw new ConvexError("This trip room no longer exists. Ask the organizer for a new invite link.");
    }

    if (
      !Number.isFinite(args.budgetMaxPrivate) ||
      args.budgetMaxPrivate <= 0 ||
      args.budgetMaxPrivate > 100000
    ) {
      throw new ConvexError("Private budget ceiling must be a positive number up to 100,000.");
    }

    const cleanName = args.name.trim() || identity.name || "Guest Traveler";
    const existing = await findTripMembershipForUser(ctx, trip._id, userId);

    const votedIds = new Set(args.votedDestinationIds);
    const updatedDestinations = mergeWildcardDestinations(
      trip.destinationCandidates,
      votedIds,
      args.customDestinations,
      trip.allowDestinationWriteIns,
      trip.budgetRule.targetRangeMax,
      cleanName,
      userId
    );

    const participantPatch = {
      name: cleanName,
      email: args.email?.trim() || identity.email,
      departureCity: args.departureCity?.trim() || undefined,
      timezone: args.timezone?.trim() || trip.candidateWindows[0]?.timezone || "CET",
      onboardingStep: 5,
      quizCompleted: true,
      selectedWindowIds: args.selectedWindowIds,
      availability: args.availability,
      votedDestinationIds: Array.from(votedIds),
      travelVibe: args.travelVibe,
      dietaryTags: args.dietaryTags,
      budgetMaxPrivate: args.budgetMaxPrivate,
    };

    if (existing) {
      await ctx.db.patch(existing._id, { ...participantPatch, userId });
    } else {
      await ctx.db.insert("trip_participants", {
        tripId: trip._id,
        userId,
        role: "member",
        roleBadge: "Confirmed Member",
        ...participantPatch,
      });
    }

    const allParticipants = await ctx.db
      .query("trip_participants")
      .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
      .collect();

    const recountedDestinations = updatedDestinations.map((dest) => ({
      ...dest,
      votes: allParticipants.filter((p) => p.votedDestinationIds.includes(dest.id)).length,
    }));

    await ctx.db.patch(trip._id, {
      destinationCandidates: recountedDestinations,
    });

    // Funnel: quiz complete (Onboarding KPI; server-side dedup absorbs re-submissions).
    await ctx.runMutation(recordFunnelEventRef, {
      step: "quiz_submitted",
      tripId: trip._id,
      tripSlug: trip.inviteSlug,
      actorUserId: userId,
    });

    return trip._id;
  },
});

/**
 * Votes on an open consensus poll inside a trip room.
 */
export const voteOnPoll = appMutation({
  args: {
    tripId: v.id("trips"),
    pollId: v.id("polls"),
    optionId: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    const poll = await ctx.db.get(args.pollId);
    if (!poll || poll.tripId !== args.tripId || poll.status === "locked") {
      throw new Error("Poll is not available for voting.");
    }
    if (!poll.options.some((opt) => opt.id === args.optionId)) {
      throw new Error("Invalid poll option.");
    }

    const updatedOptions = poll.options.map((opt) => {
      const cleaned = opt.voterUserIds.filter((id) => !isSameUser(id, userId));
      return opt.id === args.optionId
        ? { ...opt, voterUserIds: [...cleaned, userId] }
        : { ...opt, voterUserIds: cleaned };
    });

    await ctx.db.patch(args.pollId, { options: updatedOptions });
  },
});

/**
 * Locks a poll winner (organizer only).
 */
export const lockPollWinner = appMutation({
  args: {
    tripId: v.id("trips"),
    pollId: v.id("polls"),
    winningOptionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await assertOrganizerAccess(ctx, args.tripId);
    const poll = await ctx.db.get(args.pollId);
    if (!poll || poll.tripId !== args.tripId || poll.status === "locked") {
      throw new Error("Poll cannot be locked.");
    }

    const winner =
      poll.options.find((o) => o.id === args.winningOptionId) ??
      [...poll.options].sort((a, b) => b.voterUserIds.length - a.voterUserIds.length)[0];
    if (!winner) return;

    await ctx.db.patch(args.pollId, {
      status: "locked",
      winningOptionId: winner.id,
    });

    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `Consensus locked for "${poll.title}": ${winner.label}.`,
      cardType: "poll_resolved",
      createdAt: Date.now(),
    });

    // Funnel: Consensus KPI — the organizer's poll lock is the operative signal (no
    // backend mutation currently flips `trips.status` to `consensus_reached`).
    const trip = await ctx.db.get(args.tripId);
    await ctx.runMutation(recordFunnelEventRef, {
      step: "consensus_reached",
      tripId: args.tripId,
      tripSlug: trip?.inviteSlug,
      actorUserId: userId,
      detail: poll.category,
    });
  },
});

const PLANNING_DELETABLE_STATUSES = new Set([
  "draft_setup",
  "onboarding",
  "consensus_reached",
  "planning",
  "booked",
]);

/**
 * Permanently removes a planning trip room and all its child documents (organizer only).
 */
export const deleteTrip = appMutation({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertOrganizerAccess(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found.");
    if (!PLANNING_DELETABLE_STATUSES.has(trip.status)) {
      throw new Error("Only planning trips can be deleted. Archive past or active trips instead.");
    }

    const [participants, bookings, transportLegs, polls, milestones, expenses, messages] =
      await Promise.all([
        ctx.db.query("trip_participants").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("bookings").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("transport_legs").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("polls").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("trip_milestones").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", args.tripId)).collect(),
        ctx.db.query("messages").withIndex("by_trip_and_scope", (q) => q.eq("tripId", args.tripId)).collect(),
      ]);

    for (const row of [
      ...participants,
      ...bookings,
      ...transportLegs,
      ...polls,
      ...milestones,
      ...expenses,
      ...messages,
    ]) {
      await ctx.db.delete(row._id);
    }
    await ctx.db.delete(args.tripId);
  },
});

/**
 * Updates a trip's lifecycle status manually (organizer only) and posts a short room update.
 */
export const updateTripStatus = appMutation({
  args: {
    tripId: v.id("trips"),
    status: v.union(
      v.literal("planning"),
      v.literal("booked"),
      v.literal("active"),
      v.literal("settled"),
      v.literal("archived")
    ),
  },
  handler: async (ctx, args) => {
    const { membership } = await assertOrganizerAccess(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found.");
    if (trip.status === args.status) return;
    await ctx.db.patch(args.tripId, { status: args.status });

    const labelMap: Record<typeof args.status, string> = {
      planning: "Planning",
      booked: "Booked",
      active: "In progress",
      settled: "Settled / Completed",
      archived: "Archived",
    };
    await ctx.db.insert("messages", {
      tripId: args.tripId,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      content: `${membership.name} updated the trip status to ${labelMap[args.status]}.`,
      createdAt: Date.now(),
    });
  },
});

/**
 * Archives a trip (organizer only) so previous trips move cleanly out of the active workspace.
 */
export const archiveTrip = appMutation({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertOrganizerAccess(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found.");
    await ctx.db.patch(args.tripId, { status: "archived" });
  },
});

/**
 * Restores an archived trip back to settled or planning (organizer only).
 */
export const restoreTrip = appMutation({
  args: {
    tripId: v.id("trips"),
    targetStatus: v.optional(v.union(v.literal("planning"), v.literal("settled"))),
  },
  handler: async (ctx, args) => {
    await assertOrganizerAccess(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found.");
    await ctx.db.patch(args.tripId, { status: args.targetStatus ?? "settled" });
  },
});

/**
 * Lazily assigns a permanent 7-character shortCode to legacy trips created with long slugs.
 * Strictly guarded by room membership and idempotent once assigned.
 */
export const ensureShortCode = appMutation({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    await assertRoomAccess(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
    if (!trip) throw new Error("Trip not found.");
    if (trip.shortCode) return trip.shortCode;
    const shortCode = await allocateUniqueShortCode(ctx.db, trip.inviteSlug, String(trip._id));
    await ctx.db.patch(args.tripId, { shortCode });
    return shortCode;
  },
});
