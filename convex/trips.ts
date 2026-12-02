import { v } from "convex/values";
import {
  appMutation,
  appQuery,
  assertOrganizerAccess,
  assertRoomAccess,
  maskParticipantBudgets,
} from "./auth";

/**
 * Public-safe invite preview for `/join/[slug]`.
 * Strictly omits private participant budgets and personal emails.
 */
export const getInvitePreview = appQuery({
  args: { inviteSlug: v.string() },
  handler: async (ctx, args) => {
    const trip = await ctx.db
      .query("trips")
      .withIndex("by_invite_slug", (q) => q.eq("inviteSlug", args.inviteSlug))
      .unique();
    if (!trip) return null;

    const participants = await ctx.db
      .query("trip_participants")
      .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
      .collect();

    return {
      tripId: trip._id,
      inviteSlug: trip.inviteSlug,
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

/**
 * Lists all trip room snapshots for the currently authenticated user.
 * Returns [] when unauthenticated so the client can gracefully fall back to local/demo mode.
 * Always masks non-self `budgetMaxPrivate` values via `maskParticipantBudgets`.
 */
export const listMyTrips = appQuery({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const memberships = await ctx.db
      .query("trip_participants")
      .withIndex("by_user", (q) => q.eq("userId", identity.subject))
      .collect();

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

        return {
          trip,
          participants: maskParticipantBudgets(participants, identity.subject),
          bookings,
          transportLegs,
          polls,
          milestones,
          expenses,
          messages,
        };
      })
    );

    return snapshots.filter((s): s is NonNullable<typeof s> => s !== null);
  },
});

/**
 * Full authenticated room snapshot for `/dashboard/rooms/[slug]`.
 * Enforces room membership and masks all non-self `budgetMaxPrivate` values.
 */
export const getRoomSnapshot = appQuery({
  args: { tripId: v.id("trips") },
  handler: async (ctx, args) => {
    const { identity } = await assertRoomAccess(ctx, args.tripId);
    const trip = await ctx.db.get(args.tripId);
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

    return {
      trip,
      participants: maskParticipantBudgets(participants, identity.subject),
      bookings,
      transportLegs,
      polls,
      milestones,
      expenses,
      messages,
    };
  },
});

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
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized: Sign in to create a trip room.");
    }

    const cleanSlug = args.inviteSlug.trim().toLowerCase();
    if (!cleanSlug) {
      throw new Error("Invite slug is required.");
    }
    const existingSlug = await ctx.db
      .query("trips")
      .withIndex("by_invite_slug", (q) => q.eq("inviteSlug", cleanSlug))
      .first();
    if (existingSlug) {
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
    const organizerName = identity.name || "Trip Organizer";
    const tripId = await ctx.db.insert("trips", {
      inviteSlug: cleanSlug,
      title: args.title,
      organizerId: identity.subject,
      organizerName,
      expectedGroupSize: 5,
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
      userId: identity.subject,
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
      content: `Trip room "${args.title}" is live! Share facie.to/join/${args.inviteSlug} to collect 60s alignment votes.`,
      createdAt: now,
    });

    return tripId;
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
    const { identity } = await assertRoomAccess(ctx, args.tripId, { requireActive: true });
    const poll = await ctx.db.get(args.pollId);
    if (!poll || poll.tripId !== args.tripId || poll.status === "locked") {
      throw new Error("Poll is not available for voting.");
    }
    if (!poll.options.some((opt) => opt.id === args.optionId)) {
      throw new Error("Invalid poll option.");
    }

    const updatedOptions = poll.options.map((opt) => {
      const cleaned = opt.voterUserIds.filter((id) => id !== identity.subject);
      return opt.id === args.optionId
        ? { ...opt, voterUserIds: [...cleaned, identity.subject] }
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
    await assertOrganizerAccess(ctx, args.tripId);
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
  },
});
