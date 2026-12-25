import { formatDurationMinutes } from "./transport-helpers";
import {
  cleanDateRangeLabel,
  computeNightsCount,
  pickCoverGradient,
} from "./trip-card-display";
import type {
  DestinationCandidate,
  ItineraryDay,
  ScheduleCategory,
  ScheduleSlot,
  TransportLeg,
  TravelWindow,
  TripBooking,
  TripExpense,
  TripMessage,
  TripMilestone,
  TripParticipant,
  TripPoll,
  TripRoom,
} from "./types";

export interface ConvexRoomSnapshot {
  trip: {
    _id: string;
    inviteSlug: string;
    shortCode?: string;
    title: string;
    regionLabel?: string;
    locationSummary?: string;
    synopsis?: string;
    organizerId: string;
    organizerName: string;
    hostNote?: string;
    expectedGroupSize?: number;
    tripBrief: { rawPrompt: string; currency: string };
    status: TripRoom["status"];
    candidateWindows: TravelWindow[];
    destinationCandidates: Array<{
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
    }>;
    allowDestinationWriteIns: boolean;
    budgetRule: {
      mode: "floor_bound";
      currency: string;
      targetRangeMin: number;
      targetRangeMax: number;
      decisionWindowHours: number;
    };
    confirmedDestination?: string;
    confirmedDateRange?: { start: string; end: string };
    itinerary?: Array<{
      day: number;
      dateLabel: string;
      isoDate?: string;
      title: string;
      status: ItineraryDay["status"];
      statusBadge: string;
      locationTag: string;
      imageUrl?: string;
      activities: Array<{
        id?: string;
        time: string;
        slot?: ScheduleSlot;
        category?: ScheduleCategory;
        status?: "proposed" | "locked";
        title: string;
        description: string;
        location: string;
        estimatedCostPerPerson?: number;
        externalUrl?: string;
        createdByUserId?: string;
        createdByName?: string;
        upvoterIds?: string[];
        verifiedAt: number;
        freshnessStatus: "verified" | "unverified";
        bookingDealId?: string;
      }>;
    }>;
    createdAt: number;
  };
  participants: Array<{
    userId: string;
    name: string;
    email?: string;
    departureCity?: string;
    timezone?: string;
    role: "organizer" | "member";
    roleBadge?: string;
    flightSummary?: string;
    flightConfirmed?: boolean;
    isDriver?: boolean;
    depositPaid?: number;
    quizCompleted: boolean;
    selectedWindowIds: string[];
    availability: string[];
    votedDestinationIds: string[];
    travelVibe: string[];
    dietaryTags: string[];
    budgetMaxPrivate?: number;
    budgetVisibility?: "self" | "masked";
    leftAt?: number;
  }>;
  bookings: Array<{
    _id: string;
    category: TripBooking["category"];
    title: string;
    provider?: string;
    bookingRef?: string;
    pnr?: string;
    status: TripBooking["status"];
    startAt: number;
    endAt?: number;
    locationLabel?: string;
    totalCost: number;
    currency: string;
    paidByUserId?: string;
    linkedExpenseId?: string;
    freeCancellationUntil?: number;
    affiliateDealId?: string;
    qrCodeData?: string;
    metadata?: Record<string, string>;
    sourceType?: "ai_search" | "manual_search" | "custom_link";
    externalUrl?: string;
    imageUrl?: string;
    rating?: number;
    reviewCount?: number;
    nights?: number;
    guestCapacity?: number;
    propertyType?: string;
    amenities?: string[];
    proposedByUserId?: string;
    proposedByName?: string;
    upvoterIds?: string[];
    downvoterIds?: string[];
    notes?: Array<{
      id: string;
      userId: string;
      userName: string;
      text: string;
      createdAt: number;
    }>;
    priceCheckedAt?: number;
  }>;
  transportLegs: Array<{
    _id: string;
    order: number;
    fromLabel: string;
    toLabel: string;
    distanceKm: number;
    durationMinutes: number;
    routeNotes?: string;
    tollOrParkingNote?: string;
  }>;
  polls: Array<{
    _id: string;
    linkedDayNumber?: number;
    category: TripPoll["category"];
    title: string;
    contextNote?: string;
    aiRecommendedOptionId?: string;
    status: TripPoll["status"];
    winningOptionId?: string;
    options: Array<{
      id: string;
      label: string;
      priceDeltaPerPerson?: number;
      voterUserIds: string[];
    }>;
  }>;
  milestones: Array<{
    _id: string;
    type: TripMilestone["type"];
    title: string;
    description: string;
    linkedPollId?: string;
  }>;
  expenses: Array<{
    _id: string;
    payerId: string;
    amount: number;
    currency: string;
    description: string;
    splitType: "equal" | "custom";
    taggedParticipantIds: string[];
    status: TripExpense["status"];
    disputeNote?: string;
    incurredAt: number;
    receiptFileId?: string;
  }>;
  messages: Array<{
    _id: string;
    scope: TripMessage["scope"];
    senderId: string;
    senderName: string;
    senderRole: string;
    content: string;
    messageType?: "text" | "voice";
    audioFileId?: string;
    audioMimeType?: string;
    audioDurationSec?: number;
    transcript?: string;
    cardType?: string;
    cardPayload?: Record<string, unknown>;
    createdAt: number;
  }>;
}

const VALID_HIGHLIGHT_ICONS = new Set<DestinationCandidate["highlightIcon"]>([
  "sunny",
  "restaurant",
  "hiking",
  "waves",
  "wine",
]);

const VALID_CARD_TYPES = new Set<NonNullable<TripMessage["cardType"]>>([
  "poll",
  "poll_resolved",
  "price_drop",
  "ledger_update",
  "group_intro",
  "stay_search_results",
  "booking_action",
  "expense_action",
  "trip_dates_action",
]);

export function normalizeConvexUserId(raw: string | undefined): string {
  if (!raw) return "";
  const pipeIdx = raw.indexOf("|");
  return pipeIdx >= 0 ? raw.slice(0, pipeIdx) : raw;
}

function dedupeNormalizedIds(ids: readonly string[] | undefined): string[] {
  if (!ids || ids.length === 0) return [];
  return Array.from(
    new Set(ids.map((id) => normalizeConvexUserId(id)).filter(Boolean))
  );
}

function toInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "GU"
  );
}

function formatShortDate(ms: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

function rankMappedParticipant(p: TripParticipant): number {
  return (
    (p.role === "organizer" ? 4 : 0) +
    (p.leftAt === undefined ? 2 : 0) +
    (p.budgetVisibility === "self" ? 1 : 0)
  );
}

function mapParticipants(rows: ConvexRoomSnapshot["participants"]): TripParticipant[] {
  const byUserId = new Map<string, TripParticipant>();
  for (const p of rows) {
    const mapped: TripParticipant = {
      userId: normalizeConvexUserId(p.userId),
      name: p.name,
      initials: toInitials(p.name),
      email: p.email,
      role: p.role,
      roleBadge: p.roleBadge || (p.role === "organizer" ? "Organizer" : "Member"),
      departureCity: p.departureCity,
      timezone: p.timezone,
      flightSummary: p.flightSummary,
      flightConfirmed: p.flightConfirmed,
      isDriver: p.isDriver,
      depositPaid: p.depositPaid ?? 0,
      quizCompleted: p.quizCompleted,
      selectedWindowIds: p.selectedWindowIds,
      availability: p.availability,
      votedDestinationIds: p.votedDestinationIds,
      travelVibe: p.travelVibe,
      dietaryTags: p.dietaryTags,
      budgetMaxPrivate: p.budgetMaxPrivate,
      budgetVisibility: p.budgetVisibility,
      leftAt: p.leftAt,
    };
    const existing = byUserId.get(mapped.userId);
    if (!existing || rankMappedParticipant(mapped) > rankMappedParticipant(existing)) {
      byUserId.set(mapped.userId, mapped);
    }
  }
  return Array.from(byUserId.values());
}

function toIsoDate(ms: number | undefined): string | undefined {
  if (!ms || !Number.isFinite(ms)) return undefined;
  return new Date(ms).toISOString().slice(0, 10);
}

function mapBookings(
  rows: ConvexRoomSnapshot["bookings"],
  nameByUserId: Map<string, string>,
  groupSize: number
): TripBooking[] {
  const divisor = Math.max(1, groupSize);
  const now = Date.now();
  return rows.map((b) => {
    const daysLeft = b.freeCancellationUntil
      ? Math.max(0, Math.ceil((b.freeCancellationUntil - now) / 86400000))
      : undefined;
    const paidByUserId = normalizeConvexUserId(b.paidByUserId);
    const proposedByUserId = b.proposedByUserId
      ? normalizeConvexUserId(b.proposedByUserId)
      : undefined;
    return {
      id: b._id,
      category: b.category,
      title: b.title,
      provider: b.provider || "Direct Partner",
      bookingRef: b.bookingRef || b._id.slice(0, 8).toUpperCase(),
      pnr: b.pnr,
      status: b.status,
      checkInLabel: formatShortDate(b.startAt),
      checkOutLabel: b.endAt ? formatShortDate(b.endAt) : undefined,
      startDateIso: toIsoDate(b.startAt),
      endDateIso: toIsoDate(b.endAt),
      locationLabel: b.locationLabel || "Destination",
      totalCost: b.totalCost,
      perPersonCost: Math.round((b.totalCost / divisor) * 100) / 100,
      currency: b.currency,
      paidByUserId,
      paidByName: (paidByUserId && nameByUserId.get(paidByUserId)) || "Group Member",
      freeCancellationUntil: b.freeCancellationUntil
        ? formatShortDate(b.freeCancellationUntil)
        : undefined,
      freeCancellationUntilIso: toIsoDate(b.freeCancellationUntil),
      freeCancellationDaysLeft: daysLeft,
      affiliateDealId: b.affiliateDealId,
      externalUrl: b.externalUrl,
      imageUrl: b.imageUrl,
      rating: b.rating,
      reviewCount: b.reviewCount,
      nights: b.nights,
      guestCapacity: b.guestCapacity,
      propertyType: b.propertyType,
      amenities: b.amenities,
      sourceType: b.sourceType,
      proposedByUserId,
      proposedByName:
        b.proposedByName || (proposedByUserId ? nameByUserId.get(proposedByUserId) : undefined),
      upvoterIds: dedupeNormalizedIds(b.upvoterIds),
      downvoterIds: dedupeNormalizedIds(b.downvoterIds),
      notes: (b.notes ?? []).map((n) => ({
        ...n,
        userId: normalizeConvexUserId(n.userId),
      })),
      priceCheckedAt: b.priceCheckedAt,
      qrCodeData: b.qrCodeData,
      metadata: b.metadata,
      linkedExpenseId: b.linkedExpenseId ? b.linkedExpenseId.slice(0, 64) : undefined,
    };
  });
}

function mapTransportLegs(rows: ConvexRoomSnapshot["transportLegs"]): TransportLeg[] {
  return [...rows]
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      id: t._id,
      order: t.order,
      fromLabel: t.fromLabel,
      toLabel: t.toLabel,
      distanceKm: t.distanceKm,
      durationLabel: formatDurationMinutes(t.durationMinutes),
      routeNotes: t.routeNotes || "",
      tollOrParkingNote: t.tollOrParkingNote || "",
    }));
}

function mapPolls(
  rows: ConvexRoomSnapshot["polls"],
  nameByUserId: Map<string, string>
): TripPoll[] {
  return rows.map((p) => ({
    id: p._id,
    linkedDayNumber: p.linkedDayNumber,
    category: p.category,
    title: p.title,
    contextNote: p.contextNote || "Group vote",
    aiRecommendedOptionId: p.aiRecommendedOptionId,
    closingLabel: p.status === "locked" ? "Locked" : "Open",
    status: p.status,
    winningOptionId: p.winningOptionId,
    options: p.options.map((o) => {
      const voterUserIds = dedupeNormalizedIds(o.voterUserIds);
      return {
        id: o.id,
        label: o.label,
        priceDeltaPerPerson: o.priceDeltaPerPerson,
        voterUserIds,
        voterNames: voterUserIds.map((uid) => nameByUserId.get(uid) || "Member"),
      };
    }),
  }));
}

function mapExpenses(
  rows: ConvexRoomSnapshot["expenses"],
  nameByUserId: Map<string, string>
): TripExpense[] {
  return rows.map((e) => {
    const payerId = normalizeConvexUserId(e.payerId);
    return {
      id: e._id,
      payerId,
      payerName: nameByUserId.get(payerId) || "Group Member",
      amount: e.amount,
      currency: e.currency,
      description: e.description,
      splitType: e.splitType,
      taggedParticipantIds: dedupeNormalizedIds(e.taggedParticipantIds),
      status: e.status,
      disputeNote: e.disputeNote,
      incurredAt: e.incurredAt,
      receiptAttached: Boolean(e.receiptFileId),
    };
  });
}

function mapMessages(rows: ConvexRoomSnapshot["messages"]): TripMessage[] {
  return rows.map((m) => ({
    id: m._id,
    scope: m.scope,
    senderId: m.senderId === "ai_agent" ? "ai_agent" : normalizeConvexUserId(m.senderId),
    senderName: m.senderName,
    senderInitials: m.senderId === "ai_agent" ? "AI" : toInitials(m.senderName),
    senderRole: m.senderRole,
    content: m.content,
    timestampLabel: formatShortDate(m.createdAt),
    messageType: m.messageType,
    audioFileId: m.audioFileId,
    audioMimeType: m.audioMimeType,
    audioDurationSec: m.audioDurationSec,
    transcript: m.transcript,
    cardType:
      m.cardType && VALID_CARD_TYPES.has(m.cardType as NonNullable<TripMessage["cardType"]>)
        ? (m.cardType as NonNullable<TripMessage["cardType"]>)
        : undefined,
    cardPayload: m.cardPayload,
  }));
}

function advanceIsoDate(isoDate: string, offsetDays: number): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + offsetDays)
  );
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function mapItinerary(
  rows: ConvexRoomSnapshot["trip"]["itinerary"],
  fallbackIso: string
): ItineraryDay[] {
  return (rows || []).map((day) => ({
    day: day.day,
    dateLabel: day.dateLabel,
    isoDate: day.isoDate || (day.day >= 1 ? advanceIsoDate(fallbackIso, day.day - 1) : ""),
    title: day.title,
    status: day.status,
    statusBadge: day.statusBadge,
    locationTag: day.locationTag,
    imageUrl: day.imageUrl,
    activities: day.activities.map((a, idx) => ({
      id: a.id || `day_${day.day}_act_${idx}`,
      time: a.time,
      slot: a.slot,
      category: a.category,
      status: a.status,
      icon: a.category || "sightseeing",
      title: a.title,
      description: a.description,
      location: a.location,
      estimatedCostPerPerson: a.estimatedCostPerPerson,
      externalUrl: a.externalUrl,
      createdByUserId: a.createdByUserId
        ? normalizeConvexUserId(a.createdByUserId)
        : undefined,
      createdByName: a.createdByName,
      upvoterIds: a.upvoterIds ? dedupeNormalizedIds(a.upvoterIds) : undefined,
      verifiedAt: a.verifiedAt,
      freshnessStatus: a.freshnessStatus,
      bookingDealId: a.bookingDealId,
    })),
  }));
}

function resolveTripHeaderMeta(
  trip: ConvexRoomSnapshot["trip"],
  destinationCandidates: DestinationCandidate[],
  participantCount: number
) {
  const firstWindow = trip.candidateWindows[0];
  const dateRangeLabel = firstWindow?.label ? cleanDateRangeLabel(firstWindow.label) : "Dates TBD";
  const nightsCount = computeNightsCount(
    firstWindow?.start,
    firstWindow?.end,
    firstWindow?.label,
    trip.itinerary?.length ?? 0
  );
  const locationSummary =
    trip.locationSummary ||
    trip.confirmedDestination ||
    destinationCandidates.map((d) => d.name.split(",")[0]).join(" · ") ||
    "Voting Open";
  return {
    firstWindow,
    dateRangeLabel,
    nightsCount,
    locationSummary,
    regionLabel: trip.regionLabel || trip.confirmedDestination || "Group Trip",
    expectedGroupSize: trip.expectedGroupSize ?? Math.max(participantCount, 5),
    currency: trip.budgetRule.currency || trip.tripBrief.currency || "EUR",
  };
}

export function mapConvexSnapshotToTripRoom(snapshot: ConvexRoomSnapshot): TripRoom {
  const { trip } = snapshot;
  const participants = mapParticipants(snapshot.participants);
  const nameByUserId = new Map(participants.map((p) => [p.userId, p.name]));

  const destinationCandidates: DestinationCandidate[] = trip.destinationCandidates.map((d) => ({
    ...d,
    proposedByUserId: d.proposedByUserId
      ? normalizeConvexUserId(d.proposedByUserId)
      : undefined,
    highlightIcon: VALID_HIGHLIGHT_ICONS.has(d.highlightIcon as DestinationCandidate["highlightIcon"])
      ? (d.highlightIcon as DestinationCandidate["highlightIcon"])
      : "sunny",
  }));

  const meta = resolveTripHeaderMeta(trip, destinationCandidates, participants.length);

  const activeCount = participants.filter((p) => p.leftAt === undefined).length;
  const plannedGroupSize = Math.max(activeCount, meta.expectedGroupSize, 1);

  return {
    convexId: trip._id,
    slug: trip.inviteSlug,
    shortCode: trip.shortCode,
    title: trip.title,
    regionLabel: meta.regionLabel,
    locationSummary: meta.locationSummary,
    dateRangeLabel: meta.dateRangeLabel,
    nightsCount: meta.nightsCount,
    synopsis: trip.synopsis || trip.tripBrief.rawPrompt,
    coverGradient: pickCoverGradient(trip.inviteSlug),
    organizerId: normalizeConvexUserId(trip.organizerId),
    organizerName: trip.organizerName,
    hostNote: trip.hostNote || `Welcome to ${trip.title}!`,
    expectedGroupSize: meta.expectedGroupSize,
    status: trip.status,
    currency: meta.currency,
    tripBriefPrompt: trip.tripBrief.rawPrompt,
    candidateWindows: trip.candidateWindows,
    destinationCandidates,
    allowDestinationWriteIns: trip.allowDestinationWriteIns,
    budgetRule: {
      ...trip.budgetRule,
      floorCapComputed: trip.budgetRule.targetRangeMax,
    },
    participants,
    itinerary: mapItinerary(trip.itinerary, meta.firstWindow?.start || "2026-10-10"),
    bookings: mapBookings(snapshot.bookings, nameByUserId, plannedGroupSize),
    transportLegs: mapTransportLegs(snapshot.transportLegs),
    polls: mapPolls(snapshot.polls, nameByUserId),
    milestones: snapshot.milestones.map((m) => ({
      id: m._id,
      type: m.type,
      title: m.title,
      description: m.description,
      linkedPollId: m.linkedPollId,
    })),
    expenses: mapExpenses(snapshot.expenses, nameByUserId),
    settlements: [],
    messages: mapMessages(snapshot.messages),
  };
}
