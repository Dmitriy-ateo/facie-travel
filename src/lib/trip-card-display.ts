import { buildShortInviteUrl, getTripInviteCode } from "./short-code";
import { isConfirmedBooking } from "./transport-helpers";
import type { TripParticipant, TripRoom } from "./types";

export { buildShortInviteUrl, getTripInviteCode };

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  CHF: "CHF ",
  CAD: "CA$",
  AUD: "A$",
  JPY: "¥",
};

const CURATED_COVER_GRADIENTS: ReadonlyArray<string> = [
  "from-[#134e4a] via-[#0f6b60] to-[#1d4e6b]", // Deep Aegean Teal
  "from-[#1b4965] via-[#2b6777] to-[#528265]", // Amalfi Coast Dusk
  "from-[#7c2d12] via-[#b44b2c] to-[#1e525c]", // Terracotta Sunset
  "from-[#1e3a5f] via-[#2a5470] to-[#3f6a5e]", // Adriatic Evening
  "from-[#2d4a3e] via-[#1f6259] to-[#7c3f28]", // Tuscan Cypress & Clay
];

const PLACEHOLDER_HOST_NAMES = new Set(["your friend", "organizer", "guest traveler", ""]);

export interface ViewerIdentity {
  userId: string;
  name: string;
  initials: string;
  email?: string;
}

export interface ResolvedHostDisplay {
  isSelfHost: boolean;
  hostLabel: string;
  participants: TripParticipant[];
}

export type TripNextStep =
  | { kind: "invite"; missingCount: number; message: string }
  | { kind: "votes"; openVotes: number; message: string }
  | { kind: "bookings"; count: number }
  | { kind: "itinerary"; daysCount: number; message: string }
  | { kind: "ready"; message: string };

/**
 * Formats an amount using the trip's ISO currency code (e.g. EUR -> €1,050).
 */
export function formatCurrencyAmount(amount: number, currency = "EUR"): string {
  const code = currency.trim().toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  return `${symbol}${Math.round(amount).toLocaleString("en-US")}`;
}

/**
 * Formats an exact currency amount preserving cents (e.g. €45.50, €0.00).
 */
export function formatCurrencyExact(amount: number, currency = "EUR"): string {
  const code = currency.trim().toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  return `${symbol}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Computes an accurate night count from ISO start/end dates or a fallback window label.
 */
export function computeNightsCount(
  start?: string,
  end?: string,
  label?: string,
  itineraryLength = 0
): number {
  if (start && end) {
    const s = new Date(`${start}T00:00:00Z`).getTime();
    const e = new Date(`${end}T00:00:00Z`).getTime();
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
      return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
    }
  }
  const labelMatch = label?.match(/\((\d+)\s*nights?\)/i);
  if (labelMatch) {
    const parsed = Number.parseInt(labelMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return itineraryLength > 0 ? itineraryLength : 5;
}

/**
 * Cleans trailing "(N nights)" suffixes from date range labels so date + duration never duplicate.
 */
export function cleanDateRangeLabel(label: string): string {
  return label
    .replace(/^Window \d+:\s*/i, "")
    .replace(/\s*\(\d+\s*nights?\)\s*$/i, "")
    .trim();
}

/**
 * Formats a single consistent date + duration line, e.g. "Dec 26–30 · 4 nights".
 */
export function formatTripDateLine(dateRangeLabel: string, nightsCount: number): string {
  const cleanDate = cleanDateRangeLabel(dateRangeLabel) || "Dates TBD";
  if (!Number.isFinite(nightsCount) || nightsCount <= 0) return cleanDate;
  const unit = nightsCount === 1 ? "night" : "nights";
  return `${cleanDate} · ${nightsCount} ${unit}`;
}

/**
 * Deterministically assigns a refined Mediterranean cover gradient per trip slug,
 * upgrading legacy muddy gradients while honoring explicit custom palettes.
 */
export function pickCoverGradient(slug: string, existingGradient?: string): string {
  if (
    existingGradient &&
    existingGradient !== "from-primary/90 via-secondary/80 to-tertiary/80"
  ) {
    return existingGradient;
  }
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return CURATED_COVER_GRADIENTS[hash % CURATED_COVER_GRADIENTS.length];
}

function isMatchingCurrentUser(
  participant: TripParticipant,
  viewer: ViewerIdentity,
  totalParticipants: number
): boolean {
  if (participant.budgetVisibility === "self") return true;
  if (participant.userId === viewer.userId) return true;
  if (
    viewer.email &&
    participant.email &&
    viewer.email.trim().toLowerCase() === participant.email.trim().toLowerCase()
  ) {
    return true;
  }
  // In a solo room (only 1 participant, returned from listMyTrips), that sole organizer is the viewer.
  return totalParticipants === 1 && participant.role === "organizer";
}

/**
 * Resolves host label ("Hosted by you" vs "Host: Name") and replaces stale placeholder
 * organizer initials ("YF") with the signed-in user's current profile name/initials.
 */
export function resolveHostDisplay(
  trip: Pick<TripRoom, "organizerId" | "organizerName" | "participants">,
  viewer: ViewerIdentity
): ResolvedHostDisplay {
  const viewerHasRealName = !PLACEHOLDER_HOST_NAMES.has(viewer.name.trim().toLowerCase());
  const totalParticipants = trip.participants.length;
  const organizerParticipant = trip.participants.find((p) => p.role === "organizer");

  const isSelfHost =
    trip.organizerId === viewer.userId ||
    Boolean(
      organizerParticipant && isMatchingCurrentUser(organizerParticipant, viewer, totalParticipants)
    );

  const participants = trip.participants.map((p) => {
    if (
      viewerHasRealName &&
      PLACEHOLDER_HOST_NAMES.has(p.name.trim().toLowerCase()) &&
      isMatchingCurrentUser(p, viewer, totalParticipants)
    ) {
      return { ...p, name: viewer.name, initials: viewer.initials };
    }
    return p;
  });

  const cleanHostName = trip.organizerName.trim();
  const hostLabel = isSelfHost
    ? "Hosted by you"
    : cleanHostName && !PLACEHOLDER_HOST_NAMES.has(cleanHostName.toLowerCase())
      ? `Host: ${cleanHostName}`
      : "Group trip";

  return { isSelfHost, hostLabel, participants };
}

/**
 * Chooses the single highest-value next step cue for a trip card in human language.
 */
export function pickTripNextStep(
  trip: Pick<
    TripRoom,
    "status" | "expectedGroupSize" | "participants" | "polls" | "milestones" | "bookings" | "itinerary"
  >
): TripNextStep {
  const joinedCount = trip.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
  const missingCount = Math.max(0, trip.expectedGroupSize - joinedCount);
  const openVotes = trip.polls.filter((p) => p.status === "open").length;

  if (openVotes > 0) {
    const milestoneTitle = trip.milestones[0]?.title;
    return {
      kind: "votes",
      openVotes,
      message: milestoneTitle || `${openVotes} group ${openVotes === 1 ? "vote" : "votes"} waiting`,
    };
  }
  if (missingCount > 0 && trip.status !== "booked" && trip.status !== "settled") {
    return {
      kind: "invite",
      missingCount,
      message: `Waiting on ${missingCount} ${missingCount === 1 ? "friend" : "friends"} to join`,
    };
  }
  const confirmedBookingsCount = trip.bookings.filter(isConfirmedBooking).length;
  if (confirmedBookingsCount > 0) {
    return { kind: "bookings", count: confirmedBookingsCount };
  }
  if (trip.itinerary.length > 0) {
    const dayWord = trip.itinerary.length === 1 ? "day" : "days";
    return {
      kind: "itinerary",
      daysCount: trip.itinerary.length,
      message: `${trip.itinerary.length}-${dayWord} itinerary ready offline`,
    };
  }
  return {
    kind: "ready",
    message: "Everyone's aligned — open the room to lock dates & stays",
  };
}

/**
 * Generates a calm, actionable 1-line summary for the My Trips header.
 */
export function buildTripsOverviewSubtitle(activeTrips: TripRoom[]): string {
  if (activeTrips.length === 0) {
    return "Start a group trip and align dates, places, and budgets in under a minute.";
  }
  const openVotes = activeTrips.reduce(
    (sum, t) => sum + t.polls.filter((p) => p.status === "open").length,
    0
  );
  const waitingFriends = activeTrips.reduce((sum, t) => {
    if (t.status === "booked") return sum;
    const joined = t.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
    return sum + Math.max(0, t.expectedGroupSize - joined);
  }, 0);

  const tripWord = activeTrips.length === 1 ? "active trip" : "active trips";
  const parts = [`${activeTrips.length} ${tripWord}`];

  if (openVotes > 0) {
    parts.push(`${openVotes} open ${openVotes === 1 ? "vote" : "votes"}`);
  } else if (waitingFriends > 0) {
    parts.push(
      `waiting on ${waitingFriends} ${waitingFriends === 1 ? "friend" : "friends"} to join`
    );
  } else {
    parts.push("all caught up");
  }

  return parts.join(" · ");
}
