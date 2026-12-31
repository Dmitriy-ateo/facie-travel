import { isNonTransportBooking } from "./transport-helpers";
import type { TripRoom, TripStatus } from "./types";

export const ORGANIZER_SETTABLE_STATUSES: readonly TripStatus[] = [
  "planning",
  "booked",
  "active",
  "settled",
  "archived",
];

export interface TripStatusMeta {
  status: TripStatus;
  labelKey:
    | "draftSetup"
    | "onboarding"
    | "consensusReached"
    | "planning"
    | "booked"
    | "active"
    | "settled"
    | "archived";
  dotClass: string;
  badgeClass: string;
}

const STATUS_META_MAP: Record<TripStatus, TripStatusMeta> = {
  draft_setup: {
    status: "draft_setup",
    labelKey: "draftSetup",
    dotClass: "bg-outline",
    badgeClass: "bg-surface-container-low text-on-surface-variant border-outline-variant",
  },
  onboarding: {
    status: "onboarding",
    labelKey: "onboarding",
    dotClass: "bg-warning-ochre",
    badgeClass: "bg-warning-container/70 text-on-warning-container border-warning/25",
  },
  consensus_reached: {
    status: "consensus_reached",
    labelKey: "consensusReached",
    dotClass: "bg-secondary",
    badgeClass: "bg-secondary-container/70 text-on-secondary-container border-secondary/25",
  },
  planning: {
    status: "planning",
    labelKey: "planning",
    dotClass: "bg-warning-ochre",
    badgeClass: "bg-surface-container-lowest text-on-surface border-outline-variant",
  },
  booked: {
    status: "booked",
    labelKey: "booked",
    dotClass: "bg-secondary",
    badgeClass: "bg-secondary-container/80 text-on-secondary-container border-secondary/30",
  },
  active: {
    status: "active",
    labelKey: "active",
    dotClass: "bg-primary",
    badgeClass: "bg-primary-fixed text-on-primary-fixed border-primary/25",
  },
  settled: {
    status: "settled",
    labelKey: "settled",
    dotClass: "bg-success",
    badgeClass: "bg-success-container text-on-success-container border-success/25",
  },
  archived: {
    status: "archived",
    labelKey: "archived",
    dotClass: "bg-outline",
    badgeClass: "bg-surface-container text-on-surface-variant border-outline-variant",
  },
};

export function getTripStatusMeta(status: TripStatus): TripStatusMeta {
  return STATUS_META_MAP[status] ?? STATUS_META_MAP.planning;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function formatUtcIso(year: number, monthIdx: number, day: number): string {
  const dt = new Date(Date.UTC(year, monthIdx, day));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface TripDateBounds {
  startIso: string;
  endIso: string;
}

/**
 * Extracts reliable YYYY-MM-DD start/end bounds for a trip from candidate windows,
 * itinerary days, or human-readable date range strings.
 */
export function parseTripDateBounds(
  trip: Pick<TripRoom, "candidateWindows" | "itinerary" | "dateRangeLabel">
): TripDateBounds | null {
  const lockedWindow = trip.candidateWindows.find((w) => w.locked);
  const chosenWindow = lockedWindow ?? trip.candidateWindows[0];
  if (chosenWindow && ISO_DATE_RE.test(chosenWindow.start) && ISO_DATE_RE.test(chosenWindow.end)) {
    return {
      startIso: chosenWindow.start <= chosenWindow.end ? chosenWindow.start : chosenWindow.end,
      endIso: chosenWindow.start <= chosenWindow.end ? chosenWindow.end : chosenWindow.start,
    };
  }

  const itineraryDates = trip.itinerary
    .map((d) => d.isoDate)
    .filter((d): d is string => typeof d === "string" && ISO_DATE_RE.test(d))
    .sort();
  if (itineraryDates.length > 0) {
    return {
      startIso: itineraryDates[0],
      endIso: itineraryDates[itineraryDates.length - 1],
    };
  }

  const label = trip.dateRangeLabel || "";
  const isoPair = label.match(/(\d{4}-\d{2}-\d{2})\s*[–—-]\s*(\d{4}-\d{2}-\d{2})/);
  if (isoPair) {
    return { startIso: isoPair[1], endIso: isoPair[2] };
  }

  const humanRange = label.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2})\s*[–—-]\s*(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+)?(\d{1,2})(?:,\s*(\d{4}))?/i
  );
  if (humanRange) {
    if (!humanRange[5]) return null;
    const startMonth = MONTH_MAP[humanRange[1].toLowerCase()];
    const endMonth = humanRange[3] ? MONTH_MAP[humanRange[3].toLowerCase()] : startMonth;
    const year = Number(humanRange[5]);
    const startDay = Number(humanRange[2]);
    const endDay = Number(humanRange[4]);
    const endYear = endMonth < startMonth ? year + 1 : year;
    return {
      startIso: formatUtcIso(year, startMonth, startDay),
      endIso: formatUtcIso(endYear, endMonth, endDay),
    };
  }

  return null;
}

export function getTodayUtcIso(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function hasConfirmedStayBooking(
  bookings: TripRoom["bookings"]
): boolean {
  return bookings.some((b) => b.status === "confirmed" && isNonTransportBooking(b));
}

export function hasOpenSettlements(trip: Pick<TripRoom, "settlements">): boolean {
  return trip.settlements.some((s) => s.status !== "confirmed_received");
}

/**
 * Computes the automatic lifecycle status for a trip from key events and the current date:
 * - Never changes an explicitly "archived" trip.
 * - If today > endIso -> "settled" (trip ended).
 * - If startIso <= today <= endIso -> "active" (trip in progress).
 * - Before trip start:
 *   - Confirmed non-transport stay -> "booked"
 *   - All expected travelers onboarded -> promotes "draft_setup"/"onboarding" to "planning"
 */
export function deriveAutoTripStatus(
  trip: Pick<
    TripRoom,
    "status" | "candidateWindows" | "itinerary" | "dateRangeLabel" | "bookings" | "participants" | "expectedGroupSize"
  >,
  todayIso = getTodayUtcIso()
): TripStatus {
  if (trip.status === "archived") return "archived";

  const bounds = parseTripDateBounds(trip);
  if (bounds) {
    if (todayIso > bounds.endIso) {
      return "settled";
    }
    if (todayIso >= bounds.startIso && todayIso <= bounds.endIso) {
      return "active";
    }
  }

  if (trip.status === "settled") return "settled";

  if (hasConfirmedStayBooking(trip.bookings)) {
    return "booked";
  }

  const joined = trip.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
  if (
    (trip.status === "draft_setup" || trip.status === "onboarding") &&
    trip.expectedGroupSize > 0 &&
    joined >= trip.expectedGroupSize
  ) {
    return "planning";
  }

  return trip.status;
}

export function isTripEnded(
  trip: Pick<TripRoom, "candidateWindows" | "itinerary" | "dateRangeLabel">,
  todayIso = getTodayUtcIso()
): boolean {
  const bounds = parseTripDateBounds(trip);
  return Boolean(bounds && todayIso > bounds.endIso);
}
