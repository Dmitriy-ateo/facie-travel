import {
  buildMultiPartnerStayLinks,
  computeStayNights,
  createOpaqueDealId,
  detectPartnerFromUrl,
  isAllowedAffiliateRedirectUrl,
  sanitizeExternalHttpUrl,
} from "./affiliate/deeplinks";
import type {
  StayPropertyType,
  StaySearchParams,
  StaySearchResult,
} from "./affiliate/types";
import { redactCardPanStrings } from "./consensus-math";
import type { TripBooking, TripRoom } from "./types";

export interface StayOptionInput {
  category?: TripBooking["category"];
  title: string;
  provider?: string;
  status?: "proposed" | "confirmed";
  startDateIso?: string;
  endDateIso?: string;
  locationLabel?: string;
  totalCost: number;
  currency?: string;
  nights?: number;
  guestCapacity?: number;
  propertyType?: string;
  rating?: number;
  reviewCount?: number;
  imageUrl?: string;
  amenities?: string[];
  freeCancellationUntilIso?: string;
  affiliateDealId?: string;
  externalUrl?: string;
  sourceType?: "ai_search" | "manual_search" | "custom_link";
  note?: string;
  bookingRef?: string;
  pnr?: string;
  metadata?: Record<string, string>;
  alsoLogExpense?: boolean;
}

export interface StayOptionPatch {
  title?: string;
  provider?: string;
  locationLabel?: string;
  totalCost?: number;
  startDateIso?: string;
  endDateIso?: string;
  nights?: number;
  guestCapacity?: number;
  propertyType?: string;
  externalUrl?: string;
  freeCancellationUntilIso?: string;
}

export interface ConfirmStayInput {
  bookingRef?: string;
  finalTotalCost?: number;
  freeCancellationUntilIso?: string;
  alsoLogExpense: boolean;
}

export type ShortlistSortMode = "votes" | "price_asc" | "rating" | "recent";
export type ShortlistFilterMode = "all" | "ai" | "crew";

export function computePlannedGroupSize(trip: Pick<TripRoom, "participants" | "expectedGroupSize">): number {
  const activeCount = trip.participants.filter((p) => !p.leftAt).length;
  return Math.max(activeCount, trip.expectedGroupSize || 1, 1);
}

export function deriveDefaultStaySearchParams(trip: TripRoom): StaySearchParams {
  const lockedWindow = trip.candidateWindows.find((w) => w.locked) ?? trip.candidateWindows[0];
  const topDest = [...trip.destinationCandidates].sort((a, b) => b.votes - a.votes)[0]?.name;
  const activeCount = trip.participants.filter((p) => !p.leftAt).length;
  const guests = Math.max(activeCount, trip.expectedGroupSize || 2, 2);

  return {
    destination: topDest || trip.locationSummary || trip.title,
    checkIn: lockedWindow?.start,
    checkOut: lockedWindow?.end,
    guests,
    rooms: Math.max(1, Math.ceil(guests / 2)),
    currency: trip.currency || "EUR",
    maxTotalPerPerson: trip.budgetRule.floorCapComputed || trip.budgetRule.targetRangeMax,
    propertyType: "any",
  };
}

export function buildLocalStaySearchFallback(
  trip: TripRoom,
  overrides: {
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    propertyType?: StayPropertyType;
  }
): StaySearchResult {
  const defaults = deriveDefaultStaySearchParams(trip);
  const guests = Math.max(1, Math.round(overrides.guests ?? defaults.guests));
  const query: StaySearchParams = {
    ...defaults,
    destination: overrides.destination?.trim() || defaults.destination,
    checkIn: overrides.checkIn?.trim() || defaults.checkIn,
    checkOut: overrides.checkOut?.trim() || defaults.checkOut,
    guests,
    rooms: Math.max(1, Math.min(10, guests, Math.round(overrides.rooms ?? defaults.rooms ?? 1))),
    propertyType: overrides.propertyType ?? "any",
  };
  const nights = computeStayNights(query.checkIn, query.checkOut, trip.nightsCount || 4);
  const partnerLinks = buildMultiPartnerStayLinks(query, {}, trip.slug).map((link) => ({
    ...link,
    dealId: createOpaqueDealId(link.partner),
    goPath: link.targetUrl,
  }));

  return {
    query,
    nights,
    sourceMode: "affiliate_deeplinks",
    candidates: [],
    partnerLinks,
    checkedAt: Date.now(),
  };
}

export function computeNetVotes(booking: TripBooking): number {
  return (booking.upvoterIds?.length ?? 0) - (booking.downvoterIds?.length ?? 0);
}

export function canEditOrRemoveOption(
  booking: TripBooking,
  actorUserId: string,
  isOrganizer: boolean
): boolean {
  if (isOrganizer) return true;
  if (booking.status === "confirmed") return false;
  return booking.proposedByUserId === actorUserId || booking.paidByUserId === actorUserId;
}

/**
 * Edit/cancel permission for a reservation of ANY status (shortlisted or confirmed).
 * Organizer, the option proposer, or the payer — enforced identically by the UI
 * and by the Convex `bookings:updateBooking` / `bookings:cancelBooking` mutations.
 */
export function canEditOrRemoveBooking(
  booking: TripBooking,
  actorUserId: string,
  isOrganizer: boolean
): boolean {
  if (isOrganizer) return true;
  return booking.proposedByUserId === actorUserId || booking.paidByUserId === actorUserId;
}

export function sortAndFilterShortlist(
  items: TripBooking[],
  sortMode: ShortlistSortMode,
  filterMode: ShortlistFilterMode
): TripBooking[] {
  const filtered = items.filter((item) => {
    if (filterMode === "ai") return item.sourceType === "ai_search";
    if (filterMode === "crew") return item.sourceType !== "ai_search";
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortMode === "price_asc") return a.perPersonCost - b.perPersonCost;
    if (sortMode === "rating") return (b.rating ?? 0) - (a.rating ?? 0);
    if (sortMode === "recent") return (b.priceCheckedAt ?? 0) - (a.priceCheckedAt ?? 0);
    const diff = computeNetVotes(b) - computeNetVotes(a);
    return diff !== 0 ? diff : a.perPersonCost - b.perPersonCost;
  });
}

/** `YYYY-MM-DD` → `"Dec 26"` (UTC). Exported so reducers and mappers share one label format. */
export function formatShortIsoLabel(iso: string | undefined, fallback: string): string {
  if (!iso) return fallback;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(ms)) return fallback;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

function buildInitialBookingNotes(
  rawNote: string | undefined,
  actor: { userId: string; name: string },
  now: number
) {
  const cleanNote = rawNote ? redactCardPanStrings(rawNote.trim()) : "";
  return cleanNote
    ? [{ id: `note_${now}`, userId: actor.userId, userName: actor.name, text: cleanNote, createdAt: now }]
    : [];
}

function resolveFreeCancelFields(iso: string | undefined) {
  if (!iso) return { freeCancellationUntil: undefined, freeCancellationUntilIso: undefined };
  return {
    freeCancellationUntil: formatShortIsoLabel(iso, iso),
    freeCancellationUntilIso: iso,
  };
}

function buildBookingActorFields(
  isConfirmed: boolean,
  actor: { userId: string; name: string },
  input: StayOptionInput,
  now: number
) {
  return {
    bookingRef: input.bookingRef?.trim() || `SHORT-${String(now).slice(-4)}`,
    pnr: input.pnr?.trim() || undefined,
    paidByUserId: isConfirmed ? actor.userId : "",
    paidByName: isConfirmed ? actor.name : "",
    proposedByUserId: actor.userId,
    proposedByName: actor.name,
    upvoterIds: isConfirmed ? [] : [actor.userId],
    downvoterIds: [] as string[],
    notes: buildInitialBookingNotes(input.note, actor, now),
    priceCheckedAt: now,
    amenities: input.amenities,
    metadata: input.metadata,
  };
}

function buildBookingFromInput(
  trip: TripRoom,
  input: StayOptionInput,
  actor: { userId: string; name: string },
  cleanTitle: string,
  now: number
): TripBooking {
  const totalCost = Number.isFinite(input.totalCost) ? Math.max(0, input.totalCost) : 0;
  const groupDivisor = computePlannedGroupSize(trip);
  const safeUrl = sanitizeExternalHttpUrl(input.externalUrl);
  const detected = detectPartnerFromUrl(safeUrl);
  const status = input.status ?? "proposed";
  const isConfirmed = status === "confirmed";
  const freeCancel = resolveFreeCancelFields(input.freeCancellationUntilIso);

  return {
    id: `stay_${now}_${Math.random().toString(36).slice(2, 6)}`,
    category: input.category ?? "accommodation",
    title: cleanTitle,
    provider: redactCardPanStrings(input.provider?.trim() || detected.label),
    status,
    checkInLabel: formatShortIsoLabel(input.startDateIso, trip.dateRangeLabel),
    checkOutLabel: input.endDateIso ? formatShortIsoLabel(input.endDateIso, "") : undefined,
    startDateIso: input.startDateIso,
    endDateIso: input.endDateIso,
    locationLabel: redactCardPanStrings(input.locationLabel?.trim() || trip.locationSummary),
    totalCost,
    perPersonCost: Math.round((totalCost / groupDivisor) * 100) / 100,
    currency: input.currency || trip.currency,
    ...freeCancel,
    affiliateDealId: input.affiliateDealId,
    externalUrl: safeUrl,
    imageUrl: sanitizeExternalHttpUrl(input.imageUrl),
    rating: input.rating,
    reviewCount: input.reviewCount,
    nights: input.nights ?? computeStayNights(input.startDateIso, input.endDateIso, trip.nightsCount),
    guestCapacity: input.guestCapacity ?? groupDivisor,
    propertyType: input.propertyType,
    sourceType: input.sourceType ?? "custom_link",
    ...buildBookingActorFields(isConfirmed, actor, input, now),
  };
}

export function applySaveStayOption(
  trip: TripRoom,
  input: StayOptionInput,
  actor: { userId: string; name: string },
  now = Date.now()
): TripRoom {
  const cleanTitle = redactCardPanStrings(input.title.trim());
  if (!cleanTitle) return trip;
  const booking = buildBookingFromInput(trip, input, actor, cleanTitle, now);
  return { ...trip, bookings: [booking, ...trip.bookings] };
}

export function applyVoteStayOption(
  trip: TripRoom,
  bookingId: string,
  vote: "up" | "down" | "clear",
  actorUserId: string
): TripRoom {
  return {
    ...trip,
    bookings: trip.bookings.map((b) => {
      if (b.id !== bookingId) return b;
      const up = new Set(b.upvoterIds ?? []);
      const down = new Set(b.downvoterIds ?? []);
      const wasUp = up.has(actorUserId);
      const wasDown = down.has(actorUserId);
      up.delete(actorUserId);
      down.delete(actorUserId);
      if (vote === "up" && !wasUp) up.add(actorUserId);
      if (vote === "down" && !wasDown) down.add(actorUserId);
      return { ...b, upvoterIds: Array.from(up), downvoterIds: Array.from(down) };
    }),
  };
}

function cleanOrFallback(val: string | undefined, fallback: string): string {
  if (val === undefined) return fallback;
  return redactCardPanStrings(val.trim()) || fallback;
}

function resolveUpdatedUrlFields(b: TripBooking, rawExternalUrl: string | undefined) {
  if (rawExternalUrl === undefined) {
    return { externalUrl: b.externalUrl, affiliateDealId: b.affiliateDealId };
  }
  const safe = sanitizeExternalHttpUrl(rawExternalUrl);
  const keepDeal = Boolean(safe && isAllowedAffiliateRedirectUrl(safe));
  return {
    externalUrl: safe,
    affiliateDealId: keepDeal ? b.affiliateDealId : undefined,
  };
}

function mergeBookingPatch(
  b: TripBooking,
  patch: StayOptionPatch,
  groupDivisor: number
): TripBooking {
  const nextCost =
    patch.totalCost !== undefined && Number.isFinite(patch.totalCost) && patch.totalCost >= 0
      ? Math.round(patch.totalCost * 100) / 100
      : b.totalCost;
  const nextStartIso = patch.startDateIso ?? b.startDateIso;
  const nextEndIso = patch.endDateIso ?? b.endDateIso;
  const nextNights =
    patch.nights ??
    (patch.startDateIso !== undefined || patch.endDateIso !== undefined
      ? computeStayNights(nextStartIso, nextEndIso, b.nights ?? 4)
      : b.nights);
  const urlFields = resolveUpdatedUrlFields(b, patch.externalUrl);
  const nextFreeCancelIso =
    patch.freeCancellationUntilIso !== undefined
      ? patch.freeCancellationUntilIso || undefined
      : b.freeCancellationUntilIso;

  return {
    ...b,
    title: cleanOrFallback(patch.title, b.title),
    provider: cleanOrFallback(patch.provider, b.provider),
    locationLabel: cleanOrFallback(patch.locationLabel, b.locationLabel),
    totalCost: nextCost,
    perPersonCost: Math.round((nextCost / groupDivisor) * 100) / 100,
    startDateIso: nextStartIso,
    endDateIso: nextEndIso,
    checkInLabel:
      patch.startDateIso !== undefined
        ? formatShortIsoLabel(patch.startDateIso, b.checkInLabel)
        : b.checkInLabel,
    checkOutLabel:
      patch.endDateIso !== undefined
        ? formatShortIsoLabel(patch.endDateIso, b.checkOutLabel || "")
        : b.checkOutLabel,
    nights: nextNights,
    guestCapacity: patch.guestCapacity ?? b.guestCapacity,
    propertyType: patch.propertyType ?? b.propertyType,
    externalUrl: urlFields.externalUrl,
    affiliateDealId: urlFields.affiliateDealId,
    freeCancellationUntilIso: nextFreeCancelIso,
    freeCancellationUntil: nextFreeCancelIso
      ? formatShortIsoLabel(nextFreeCancelIso, nextFreeCancelIso)
      : undefined,
  };
}

export function applyUpdateStayOption(
  trip: TripRoom,
  bookingId: string,
  patch: StayOptionPatch
): TripRoom {
  const groupDivisor = computePlannedGroupSize(trip);
  return {
    ...trip,
    bookings: trip.bookings.map((b) =>
      b.id === bookingId ? mergeBookingPatch(b, patch, groupDivisor) : b
    ),
  };
}

export function applyRemoveStayOption(trip: TripRoom, bookingId: string): TripRoom {
  return { ...trip, bookings: trip.bookings.filter((b) => b.id !== bookingId) };
}

export function applyAddStayNote(
  trip: TripRoom,
  bookingId: string,
  rawText: string,
  actor: { userId: string; name: string },
  now = Date.now()
): TripRoom {
  const clean = redactCardPanStrings(rawText.trim());
  if (!clean) return trip;
  return {
    ...trip,
    bookings: trip.bookings.map((b) =>
      b.id !== bookingId
        ? b
        : {
            ...b,
            notes: [
              ...(b.notes ?? []),
              {
                id: `note_${now}_${Math.random().toString(36).slice(2, 5)}`,
                userId: actor.userId,
                userName: actor.name,
                text: clean,
                createdAt: now,
              },
            ],
          }
    ),
  };
}

export function applyDeleteStayNote(trip: TripRoom, bookingId: string, noteId: string): TripRoom {
  return {
    ...trip,
    bookings: trip.bookings.map((b) =>
      b.id !== bookingId ? b : { ...b, notes: (b.notes ?? []).filter((n) => n.id !== noteId) }
    ),
  };
}

export function applyConfirmStayBooking(
  trip: TripRoom,
  bookingId: string,
  input: ConfirmStayInput,
  actor: { userId: string; name: string },
  now = Date.now()
): TripRoom {
  const target = trip.bookings.find((b) => b.id === bookingId);
  if (!target || target.status === "confirmed") return trip;
  const activeIds = trip.participants.filter((p) => !p.leftAt).map((p) => p.userId);
  const totalCost =
    input.finalTotalCost !== undefined && Number.isFinite(input.finalTotalCost) && input.finalTotalCost >= 0
      ? Math.round(input.finalTotalCost * 100) / 100
      : target.totalCost;
  const ref = redactCardPanStrings(input.bookingRef?.trim() || "") || target.bookingRef;
  const groupDivisor = computePlannedGroupSize(trip);
  const nextFreeCancelIso = input.freeCancellationUntilIso || target.freeCancellationUntilIso;

  const nextBookings = trip.bookings.map((b) =>
    b.id !== bookingId
      ? b
      : {
          ...b,
          status: "confirmed" as const,
          bookingRef: ref,
          totalCost,
          perPersonCost: Math.round((totalCost / groupDivisor) * 100) / 100,
          paidByUserId: actor.userId,
          paidByName: actor.name,
          freeCancellationUntilIso: nextFreeCancelIso,
          freeCancellationUntil: nextFreeCancelIso
            ? formatShortIsoLabel(nextFreeCancelIso, nextFreeCancelIso)
            : b.freeCancellationUntil,
          qrCodeData: `FACIE-VOUCHER:${ref}:${b.title.toUpperCase().slice(0, 16)}`,
        }
  );

  const nextExpenses =
    input.alsoLogExpense && totalCost > 0
      ? [
          ...trip.expenses,
          {
            id: `exp_stay_${now}`,
            payerId: actor.userId,
            payerName: actor.name,
            amount: totalCost,
            currency: target.currency,
            description: target.title,
            splitType: "equal" as const,
            taggedParticipantIds: activeIds,
            status: "logged" as const,
            incurredAt: now,
          },
        ]
      : trip.expenses;

  return { ...trip, bookings: nextBookings, expenses: nextExpenses };
}

export interface ShortlistLeaderSummary {
  topVoteScore: number;
  tiedAtTopCount: number;
  soleLeaderId: string | null;
  tiedPairIds: ReadonlySet<string>;
  topVotedStay: TripBooking | null;
  lowestPerPerson: number;
  bestValueStay: TripBooking | null;
  highestRatedStay: TripBooking | null;
}

/**
 * Computes honest shortlist highlights so a 3+ way tie (e.g. 5 newly saved options
 * each auto-upvoted to +1) never highlights every card as "Top Voted".
 */
export function computeShortlistLeaders(shortlist: TripBooking[]): ShortlistLeaderSummary {
  if (shortlist.length === 0) {
    return {
      topVoteScore: 0,
      tiedAtTopCount: 0,
      soleLeaderId: null,
      tiedPairIds: new Set(),
      topVotedStay: null,
      lowestPerPerson: -1,
      bestValueStay: null,
      highestRatedStay: null,
    };
  }
  const byVotes = [...shortlist].sort((a, b) => computeNetVotes(b) - computeNetVotes(a));
  const topVoteScore = computeNetVotes(byVotes[0]);
  const topGroup = topVoteScore > 0 ? byVotes.filter((s) => computeNetVotes(s) === topVoteScore) : [];
  const soleLeaderId = topGroup.length === 1 ? topGroup[0].id : null;
  const tiedPairIds = new Set(topGroup.length === 2 ? topGroup.map((s) => s.id) : []);

  const byPrice = [...shortlist].sort((a, b) => a.perPersonCost - b.perPersonCost);
  const lowestPerPerson = shortlist.length > 1 ? byPrice[0].perPersonCost : -1;
  const bestValueStay = shortlist.length > 1 ? byPrice[0] : null;

  const rated = shortlist.filter((s) => typeof s.rating === "number");
  const highestRatedStay =
    rated.length > 0 ? [...rated].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))[0] : null;

  return {
    topVoteScore,
    tiedAtTopCount: topGroup.length,
    soleLeaderId,
    tiedPairIds,
    topVotedStay: byVotes[0] ?? null,
    lowestPerPerson,
    bestValueStay,
    highestRatedStay,
  };
}
