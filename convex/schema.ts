import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  ...authTables,
  // Public room state — subscribed by all room members (NEVER stores private individual budgets)
  trips: defineTable({
    inviteSlug: v.string(),
    shortCode: v.optional(v.string()),
    title: v.string(),
    regionLabel: v.optional(v.string()),
    locationSummary: v.optional(v.string()),
    synopsis: v.optional(v.string()),
    coverImageUrl: v.optional(v.string()),
    organizerId: v.string(),
    organizerName: v.string(),
    hostNote: v.optional(v.string()),
    expectedGroupSize: v.optional(v.number()),
    tripBrief: v.object({
      rawPrompt: v.string(),
      targetMonthOrSeason: v.optional(v.string()),
      estimatedBudgetPerPerson: v.optional(v.number()),
      currency: v.string(),
    }),
    status: v.union(
      v.literal("draft_setup"),
      v.literal("onboarding"),
      v.literal("consensus_reached"),
      v.literal("planning"),
      v.literal("booked"),
      v.literal("active"),
      v.literal("settled"),
      v.literal("archived")
    ),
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
    allowDestinationWriteIns: v.boolean(),
    budgetRule: v.object({
      mode: v.literal("floor_bound"),
      currency: v.string(),
      targetRangeMin: v.number(),
      targetRangeMax: v.number(),
      decisionWindowHours: v.number(),
    }),
    confirmedDestination: v.optional(v.string()),
    confirmedDateRange: v.optional(
      v.object({
        start: v.string(),
        end: v.string(),
      })
    ),
    itinerary: v.optional(
      v.array(
        v.object({
          day: v.number(),
          dateLabel: v.string(),
          isoDate: v.optional(v.string()),
          title: v.string(),
          status: v.union(v.literal("locked"), v.literal("voting"), v.literal("tickets_held")),
          statusBadge: v.string(),
          locationTag: v.string(),
          imageUrl: v.optional(v.string()),
          activities: v.array(
            v.object({
              id: v.optional(v.string()),
              time: v.string(),
              slot: v.optional(
                v.union(
                  v.literal("morning"),
                  v.literal("afternoon"),
                  v.literal("evening"),
                  v.literal("unscheduled")
                )
              ),
              category: v.optional(
                v.union(
                  v.literal("food"),
                  v.literal("sightseeing"),
                  v.literal("activity"),
                  v.literal("transport"),
                  v.literal("stay"),
                  v.literal("downtime")
                )
              ),
              status: v.optional(v.union(v.literal("proposed"), v.literal("locked"))),
              title: v.string(),
              description: v.string(),
              location: v.string(),
              estimatedCostPerPerson: v.optional(v.number()),
              externalUrl: v.optional(v.string()),
              createdByUserId: v.optional(v.string()),
              createdByName: v.optional(v.string()),
              upvoterIds: v.optional(v.array(v.string())),
              verifiedAt: v.number(),
              freshnessStatus: v.union(v.literal("verified"), v.literal("unverified")),
              bookingDealId: v.optional(v.string()),
            })
          ),
        })
      )
    ),
    consensusDeadlockAt: v.optional(v.number()),
    organizerSuccessionTriggered: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_invite_slug", ["inviteSlug"])
    .index("by_short_code", ["shortCode"]),

  // Private participant profiles — budgetMaxPrivate is strictly stripped for other users
  trip_participants: defineTable({
    tripId: v.id("trips"),
    userId: v.string(),
    name: v.string(),
    email: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    departureCity: v.optional(v.string()),
    timezone: v.optional(v.string()),
    role: v.union(v.literal("organizer"), v.literal("member")),
    roleBadge: v.optional(v.string()),
    flightSummary: v.optional(v.string()),
    flightConfirmed: v.optional(v.boolean()),
    isDriver: v.optional(v.boolean()),
    depositPaid: v.optional(v.number()),
    onboardingStep: v.number(),
    quizCompleted: v.boolean(),
    selectedWindowIds: v.array(v.string()),
    availability: v.array(v.string()),
    votedDestinationIds: v.array(v.string()),
    travelVibe: v.array(v.string()),
    dietaryTags: v.array(v.string()),
    // Confidential fields — NEVER exposed in public queries for other users
    budgetMaxPrivate: v.number(),
    privateNotes: v.optional(v.string()),
    leftAt: v.optional(v.number()),
  })
    .index("by_trip", ["tripId"])
    .index("by_user", ["userId"])
    .index("by_trip_and_user", ["tripId", "userId"]),

  // Scoped conversational streams
  messages: defineTable({
    tripId: v.id("trips"),
    scope: v.union(
      v.literal("organizer_setup"),
      v.literal("member_onboarding"),
      v.literal("room_chat")
    ),
    ownerUserId: v.optional(v.string()),
    turnNumber: v.optional(v.number()),
    turnLabel: v.optional(v.string()),
    senderId: v.union(v.string(), v.literal("ai_agent")),
    senderName: v.string(),
    senderRole: v.string(),
    content: v.string(),
    messageType: v.optional(v.union(v.literal("text"), v.literal("voice"))),
    audioFileId: v.optional(v.id("_storage")),
    audioMimeType: v.optional(v.string()),
    audioDurationSec: v.optional(v.number()),
    transcript: v.optional(v.string()),
    cardType: v.optional(v.string()),
    cardPayload: v.optional(v.any()),
    createdAt: v.number(),
  })
    .index("by_trip_and_scope", ["tripId", "scope"])
    .index("by_trip_scope_owner", ["tripId", "scope", "ownerUserId"]),

  // Shared Expense Ledger with dispute & 2-phase settlement
  expenses: defineTable({
    tripId: v.id("trips"),
    payerId: v.string(),
    amount: v.number(),
    currency: v.string(),
    fxRate: v.number(),
    description: v.string(),
    receiptFileId: v.optional(v.id("_storage")),
    splitType: v.union(v.literal("equal"), v.literal("custom")),
    taggedParticipantIds: v.array(v.string()),
    status: v.union(
      v.literal("logged"),
      v.literal("disputed"),
      v.literal("marked_paid"),
      v.literal("confirmed_received")
    ),
    disputeNote: v.optional(v.string()),
    incurredAt: v.number(),
    createdAt: v.number(),
  }).index("by_trip", ["tripId"]),

  // Structured Bookings & Offline Vouchers
  bookings: defineTable({
    tripId: v.id("trips"),
    category: v.union(
      v.literal("accommodation"),
      v.literal("flight"),
      v.literal("train"),
      v.literal("bus"),
      v.literal("vehicle"),
      v.literal("transfer"),
      v.literal("activity"),
      v.literal("dining")
    ),
    title: v.string(),
    provider: v.optional(v.string()),
    bookingRef: v.optional(v.string()),
    pnr: v.optional(v.string()),
    status: v.union(
      v.literal("proposed"),
      v.literal("locked"),
      v.literal("confirmed"),
      v.literal("cancelled")
    ),
    startAt: v.number(),
    endAt: v.optional(v.number()),
    locationLabel: v.optional(v.string()),
    gpsCoords: v.optional(v.object({ lat: v.number(), lng: v.number() })),
    totalCost: v.number(),
    currency: v.string(),
    paidByUserId: v.optional(v.string()),
    linkedExpenseId: v.optional(v.id("expenses")),
    freeCancellationUntil: v.optional(v.number()),
    affiliateDealId: v.optional(v.string()),
    voucherFileId: v.optional(v.id("_storage")),
    qrCodeData: v.optional(v.string()),
    sourceType: v.optional(
      v.union(v.literal("ai_search"), v.literal("manual_search"), v.literal("custom_link"))
    ),
    externalUrl: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    rating: v.optional(v.number()),
    reviewCount: v.optional(v.number()),
    nights: v.optional(v.number()),
    guestCapacity: v.optional(v.number()),
    propertyType: v.optional(v.string()),
    amenities: v.optional(v.array(v.string())),
    proposedByUserId: v.optional(v.string()),
    proposedByName: v.optional(v.string()),
    upvoterIds: v.optional(v.array(v.string())),
    downvoterIds: v.optional(v.array(v.string())),
    notes: v.optional(
      v.array(
        v.object({
          id: v.string(),
          userId: v.string(),
          userName: v.string(),
          text: v.string(),
          createdAt: v.number(),
        })
      )
    ),
    priceCheckedAt: v.optional(v.number()),
    // Intentionally an empty object (no writer exists): documents "no untyped free-form data here".
    metadata: v.optional(v.record(v.string(), v.string())),
    createdAt: v.number(),
  })
    .index("by_trip", ["tripId"])
    .index("by_trip_and_category", ["tripId", "category"])
    .index("by_trip_and_status", ["tripId", "status"]),

  // Transit Route Legs
  transport_legs: defineTable({
    tripId: v.id("trips"),
    order: v.number(),
    dayNumber: v.optional(v.number()),
    fromLabel: v.string(),
    toLabel: v.string(),
    distanceKm: v.number(),
    durationMinutes: v.number(),
    routeNotes: v.optional(v.string()),
    tollOrParkingNote: v.optional(v.string()),
    waypoints: v.optional(
      v.array(v.object({ label: v.string(), lat: v.number(), lng: v.number() }))
    ),
  }).index("by_trip", ["tripId"]),

  // Interactive In-Chat Consensus Polls
  polls: defineTable({
    tripId: v.id("trips"),
    messageId: v.optional(v.id("messages")),
    linkedDayNumber: v.optional(v.number()),
    category: v.union(
      v.literal("activity"),
      v.literal("transport"),
      v.literal("accommodation"),
      v.literal("general")
    ),
    title: v.string(),
    contextNote: v.optional(v.string()),
    aiRecommendedOptionId: v.optional(v.string()),
    options: v.array(
      v.object({
        id: v.string(),
        label: v.string(),
        priceDeltaPerPerson: v.optional(v.number()),
        voterUserIds: v.array(v.string()),
      })
    ),
    status: v.union(v.literal("open"), v.literal("locked")),
    winningOptionId: v.optional(v.string()),
    closesAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_trip", ["tripId"]),

  // Trip Milestones & Action Triggers
  trip_milestones: defineTable({
    tripId: v.id("trips"),
    type: v.union(
      v.literal("open_vote"),
      v.literal("poi_unverified"),
      v.literal("checkin_reminder"),
      v.literal("cancellation_deadline")
    ),
    title: v.string(),
    description: v.string(),
    dueAt: v.optional(v.number()),
    status: v.union(v.literal("pending"), v.literal("completed")),
    linkedPollId: v.optional(v.id("polls")),
    linkedBookingId: v.optional(v.id("bookings")),
  }).index("by_trip", ["tripId"]),

  // Dynamic Affiliate Deal Registry for Edge `facie.to/go/:dealId`
  affiliate_deals: defineTable({
    dealId: v.string(),
    tripId: v.optional(v.id("trips")),
    tripSlug: v.optional(v.string()),
    bookingId: v.optional(v.id("bookings")),
    partner: v.string(),
    targetUrl: v.string(),
    searchSummary: v.optional(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_deal_id", ["dealId"])
    .index("by_trip", ["tripId"]),

  // Edge Affiliate Click Telemetry
  affiliate_clicks: defineTable({
    dealId: v.string(),
    tripSlug: v.optional(v.string()),
    bookingId: v.optional(v.string()),
    sourceSurface: v.optional(v.string()),
    partner: v.string(),
    targetUrl: v.string(),
    clickedAt: v.number(),
  }).index("by_deal", ["dealId"]),

  // Per-user payment preferences (non-custodial handles; powers server-side facie.to/pay resolution)
  user_profiles: defineTable({
    userId: v.string(),
    paymentProvider: v.union(
      v.literal("revolut"),
      v.literal("wise"),
      v.literal("venmo"),
      v.literal("paypal")
    ),
    paymentHandle: v.string(),
    currency: v.string(),
    locale: v.optional(v.union(v.literal("en"), v.literal("uk"))),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  // Server-side settlement registry: stable pairKey + high-entropy slug, integer cents
  settlements: defineTable({
    tripId: v.id("trips"),
    pairKey: v.string(),
    fromUserId: v.string(),
    toUserId: v.string(),
    amountCents: v.number(),
    confirmedAmountCents: v.optional(v.number()),
    currency: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("pending_confirmation"),
      v.literal("confirmed_received"),
      v.literal("superseded")
    ),
    slug: v.string(),
    updatedAt: v.number(),
  })
    .index("by_trip", ["tripId"])
    .index("by_trip_pair", ["tripId", "pairKey"])
    .index("by_slug", ["slug"]),

  // Funnel / conversion measurement (plan §11 KPIs); recorded server-side only
  funnel_events: defineTable({
    step: v.union(
      v.literal("invite_opened"),
      v.literal("room_created"),
      v.literal("quiz_submitted"),
      v.literal("consensus_reached"),
      v.literal("booking_confirmed"),
      v.literal("settlement_done")
    ),
    tripId: v.id("trips"),
    tripSlug: v.optional(v.string()),
    actorUserId: v.optional(v.string()),
    detail: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_step_trip", ["step", "tripId"])
    .index("by_created", ["createdAt"]),
});
