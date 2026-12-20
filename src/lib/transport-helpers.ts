import { redactCardPanStrings } from "./consensus-math";
import type {
  TransportBookingCategory,
  TransportLeg,
  TripBooking,
  TripExpense,
  TripRoom,
} from "./types";

export const INTERCITY_TRANSPORT_CATEGORIES: readonly TransportBookingCategory[] = [
  "flight",
  "train",
  "bus",
];

export const LOCAL_TRANSPORT_CATEGORIES: readonly TransportBookingCategory[] = [
  "vehicle",
  "transfer",
];

export const ALL_TRANSPORT_CATEGORIES: readonly TransportBookingCategory[] = [
  ...INTERCITY_TRANSPORT_CATEGORIES,
  ...LOCAL_TRANSPORT_CATEGORIES,
];

const TRANSPORT_CATEGORY_SET = new Set<string>(ALL_TRANSPORT_CATEGORIES);
const INTERCITY_CATEGORY_SET = new Set<string>(INTERCITY_TRANSPORT_CATEGORIES);

export interface TransportMetadata {
  originLabel: string;
  destinationLabel: string;
  carrierNumber: string;
  departureTimeLocal: string;
  arrivalTimeLocal: string;
  notes: string;
}

export function isTransportCategory(category: string): category is TransportBookingCategory {
  return TRANSPORT_CATEGORY_SET.has(category);
}

export function isActiveTransportBooking(booking: Pick<TripBooking, "category" | "status">): boolean {
  return booking.status !== "cancelled" && isTransportCategory(booking.category);
}

export function isNonTransportBooking(booking: Pick<TripBooking, "category" | "status">): boolean {
  return booking.status !== "cancelled" && !isTransportCategory(booking.category);
}

export function partitionTransportBookings(bookings: readonly TripBooking[]): {
  intercity: TripBooking[];
  local: TripBooking[];
  all: TripBooking[];
} {
  const all = bookings.filter(isActiveTransportBooking);
  const intercity: TripBooking[] = [];
  const local: TripBooking[] = [];
  for (const booking of all) {
    if (INTERCITY_CATEGORY_SET.has(booking.category)) {
      intercity.push(booking);
    } else {
      local.push(booking);
    }
  }
  return { intercity, local, all };
}

export function computeTransportSummary(
  bookings: readonly TripBooking[],
  legs: readonly TransportLeg[],
  activeTravelerCount: number
): {
  count: number;
  totalCost: number;
  perPersonCost: number;
  totalKm: number;
} {
  const active = bookings.filter(isActiveTransportBooking);
  const totalCost = active.reduce((sum, b) => sum + (Number.isFinite(b.totalCost) ? b.totalCost : 0), 0);
  const divisor = Math.max(1, activeTravelerCount);
  const perPersonCost = Math.round((totalCost / divisor) * 100) / 100;
  const totalKm = legs.reduce((sum, l) => sum + (Number.isFinite(l.distanceKm) ? l.distanceKm : 0), 0);
  return {
    count: active.length,
    totalCost: Math.round(totalCost * 100) / 100,
    perPersonCost,
    totalKm,
  };
}

export function readTransportMetadata(booking: TripBooking): TransportMetadata {
  const meta = booking.metadata ?? {};
  const noteParts = [meta.notes, meta.seats, meta.baggage, meta.drivers, meta.transponder].filter(
    Boolean
  );
  return {
    originLabel: meta.originLabel ?? "",
    destinationLabel: meta.destinationLabel ?? "",
    carrierNumber: meta.carrierNumber ?? "",
    departureTimeLocal: meta.departureTimeLocal ?? "",
    arrivalTimeLocal: meta.arrivalTimeLocal ?? "",
    notes: meta.notes ?? noteParts.join(" · "),
  };
}

export function buildTransportMetadataRecord(
  input: Partial<TransportMetadata>
): Record<string, string> | undefined {
  const entries: Array<[string, string]> = [];
  const pairs: Array<[keyof TransportMetadata, string | undefined]> = [
    ["originLabel", input.originLabel],
    ["destinationLabel", input.destinationLabel],
    ["carrierNumber", input.carrierNumber],
    ["departureTimeLocal", input.departureTimeLocal],
    ["arrivalTimeLocal", input.arrivalTimeLocal],
    ["notes", input.notes],
  ];
  for (const [key, raw] of pairs) {
    const clean = raw?.trim();
    if (clean) entries.push([key, clean.slice(0, 160)]);
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

export function buildDefaultTransportTitle(params: {
  category: TransportBookingCategory;
  originLabel?: string;
  destinationLabel?: string;
  provider?: string;
  carrierNumber?: string;
}): string {
  const origin = params.originLabel?.trim();
  const dest = params.destinationLabel?.trim();
  const num = params.carrierNumber?.trim();
  const provider = params.provider?.trim();

  if (origin && dest) {
    return num ? `${origin} → ${dest} (${num})` : `${origin} → ${dest}`;
  }
  if (provider && num) return `${provider} ${num}`;
  if (provider && dest) return `${provider} — ${dest}`;
  if (dest) return dest;
  if (provider) return provider;
  return params.category.charAt(0).toUpperCase() + params.category.slice(1);
}

export function isTransportExpenseLogged(
  booking: TripBooking,
  expenses: readonly TripExpense[]
): boolean {
  if (booking.linkedExpenseId) {
    return expenses.some((e) => e.id === booking.linkedExpenseId);
  }
  const cleanTitle = booking.title.trim().toLowerCase();
  return expenses.some(
    (e) =>
      e.description.trim().toLowerCase() === cleanTitle &&
      Math.abs(e.amount - booking.totalCost) < 0.01
  );
}

export interface TransportLegInput {
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  durationMinutes: number;
  routeNotes?: string;
  tollOrParkingNote?: string;
}

export interface TransportLegPatch {
  fromLabel?: string;
  toLabel?: string;
  distanceKm?: number;
  durationMinutes?: number;
  routeNotes?: string;
  tollOrParkingNote?: string;
}

export function formatDurationMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 min";
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function computeRouteDurationLabel(
  departureTimeLocal: string | undefined,
  arrivalTimeLocal: string | undefined
): string {
  if (!departureTimeLocal || !arrivalTimeLocal) return "";
  const parse = (raw: string): number | null => {
    const m = raw.trim().match(/(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
    if (!m) return null;
    let h = Number(m[1]);
    const min = Number(m[2]);
    const meridiem = m[3]?.toUpperCase();
    if (meridiem === "PM" && h < 12) h += 12;
    if (meridiem === "AM" && h === 12) h = 0;
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const dep = parse(departureTimeLocal);
  const arr = parse(arrivalTimeLocal);
  if (dep === null || arr === null || dep === arr) return "";
  let diff = arr - dep;
  if (diff < 0) diff += 24 * 60;
  return formatDurationMinutes(diff);
}

export function parseDurationLabelToMinutes(label: string | undefined): number {
  if (!label) return 30;
  const clean = label.trim().toLowerCase();
  const hoursMatch = clean.match(/(\d+(?:\.\d+)?)\s*h/);
  const minsMatch = clean.match(/(\d+)\s*m/);
  if (hoursMatch || minsMatch) {
    const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
    const mins = minsMatch ? Number(minsMatch[1]) : 0;
    const total = Math.round(hours * 60 + mins);
    return total > 0 ? total : 30;
  }
  const plainNum = Number(clean.replaceAll(/[^\d.]/g, ""));
  return Number.isFinite(plainNum) && plainNum > 0 ? Math.round(plainNum) : 30;
}

export function canManageTransportLegs(
  trip: Pick<TripRoom, "organizerId" | "participants">,
  userId: string
): boolean {
  if (!userId) return false;
  if (trip.organizerId === userId) return true;
  return trip.participants.some((p) => p.userId === userId && p.role === "organizer");
}

function clampDistanceKm(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.round(Math.min(20000, raw) * 10) / 10;
}

function clampDurationMins(raw: number): number {
  if (!Number.isFinite(raw) || raw < 1) return 15;
  return Math.round(Math.min(10080, raw));
}

export function applyAddTransportLeg(
  trip: TripRoom,
  input: TransportLegInput,
  userId: string,
  now = Date.now()
): TripRoom {
  if (!canManageTransportLegs(trip, userId)) return trip;
  const fromLabel = redactCardPanStrings(input.fromLabel.trim()).slice(0, 100);
  const toLabel = redactCardPanStrings(input.toLabel.trim()).slice(0, 100);
  if (!fromLabel || !toLabel) return trip;

  const nextOrder = trip.transportLegs.reduce((max, l) => Math.max(max, l.order), 0) + 1;
  const baseId = `leg_${now}`;
  const uniqueId = trip.transportLegs.some((l) => l.id === baseId)
    ? `${baseId}_${nextOrder}`
    : baseId;
  const newLeg: TransportLeg = {
    id: uniqueId,
    order: nextOrder,
    fromLabel,
    toLabel,
    distanceKm: clampDistanceKm(input.distanceKm),
    durationLabel: formatDurationMinutes(clampDurationMins(input.durationMinutes)),
    routeNotes: redactCardPanStrings((input.routeNotes ?? "").trim()).slice(0, 240),
    tollOrParkingNote: redactCardPanStrings((input.tollOrParkingNote ?? "").trim()).slice(0, 160),
  };

  return {
    ...trip,
    transportLegs: [...trip.transportLegs, newLeg],
  };
}

export function applyUpdateTransportLeg(
  trip: TripRoom,
  legId: string,
  patch: TransportLegPatch,
  userId: string
): TripRoom {
  if (!canManageTransportLegs(trip, userId)) return trip;
  const target = trip.transportLegs.find((l) => l.id === legId);
  if (!target) return trip;

  const nextFrom =
    patch.fromLabel !== undefined
      ? redactCardPanStrings(patch.fromLabel.trim()).slice(0, 100) || target.fromLabel
      : target.fromLabel;
  const nextTo =
    patch.toLabel !== undefined
      ? redactCardPanStrings(patch.toLabel.trim()).slice(0, 100) || target.toLabel
      : target.toLabel;

  return {
    ...trip,
    transportLegs: trip.transportLegs.map((leg) =>
      leg.id === legId
        ? {
            ...leg,
            fromLabel: nextFrom,
            toLabel: nextTo,
            distanceKm:
              patch.distanceKm !== undefined ? clampDistanceKm(patch.distanceKm) : leg.distanceKm,
            durationLabel:
              patch.durationMinutes !== undefined
                ? formatDurationMinutes(clampDurationMins(patch.durationMinutes))
                : leg.durationLabel,
            routeNotes:
              patch.routeNotes !== undefined
                ? redactCardPanStrings(patch.routeNotes.trim()).slice(0, 240)
                : leg.routeNotes,
            tollOrParkingNote:
              patch.tollOrParkingNote !== undefined
                ? redactCardPanStrings(patch.tollOrParkingNote.trim()).slice(0, 160)
                : leg.tollOrParkingNote,
          }
        : leg
    ),
  };
}

export function applyDeleteTransportLeg(
  trip: TripRoom,
  legId: string,
  userId: string
): TripRoom {
  if (!canManageTransportLegs(trip, userId)) return trip;
  const remaining = trip.transportLegs
    .filter((l) => l.id !== legId)
    .sort((a, b) => a.order - b.order)
    .map((leg, idx) => ({ ...leg, order: idx + 1 }));

  return {
    ...trip,
    transportLegs: remaining,
  };
}

export type TransportRouteDirection = "outbound" | "return" | "local" | "route";

export interface ClassifiedTransportBooking {
  booking: TripBooking;
  direction: TransportRouteDirection;
  origin: string;
  destination: string;
}

export interface PlannedRouteNode {
  id: string;
  kind: "start" | "destination" | "return";
  label: string;
  activityCount?: number;
}

export function isConfirmedBooking(booking: Pick<TripBooking, "status">): boolean {
  return booking.status === "confirmed" || booking.status === "locked";
}

function splitRoutePair(raw: string): { origin: string; destination: string } | null {
  const arrowMatch = raw.match(/^(.+?)\s*(?:→|->)\s*(.+)$/);
  if (!arrowMatch) return null;
  const origin = arrowMatch[1].trim();
  const destination = arrowMatch[2].replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!origin || !destination) return null;
  return { origin, destination };
}

function extractEndpoints(booking: TripBooking): { origin: string; destination: string } {
  const meta = readTransportMetadata(booking);
  if (meta.originLabel && meta.destinationLabel) {
    return { origin: meta.originLabel.trim(), destination: meta.destinationLabel.trim() };
  }
  const fromLocation = splitRoutePair(booking.locationLabel || "");
  if (fromLocation) return fromLocation;
  const fromTitle = splitRoutePair(booking.title || "");
  if (fromTitle) return fromTitle;
  return {
    origin: meta.originLabel.trim(),
    destination: meta.destinationLabel.trim() || booking.locationLabel.trim(),
  };
}

function normalizePlaceToken(raw: string): string {
  return raw.split(",")[0]?.trim().toLowerCase() ?? "";
}

function placesMatch(a: string, b: string): boolean {
  const na = normalizePlaceToken(a);
  const nb = normalizePlaceToken(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

/**
 * Classifies confirmed/locked transport bookings as `outbound` ("there"), `return` ("back"),
 * `local` (rental/transfer), or generic `route`, using destination hint and reverse-route symmetry.
 */
export function inferTransportRouteDirections(
  bookings: readonly TripBooking[],
  destinationHint: string
): ClassifiedTransportBooking[] {
  const confirmed = bookings
    .filter((b) => isConfirmedBooking(b) && isTransportCategory(b.category))
    .map((booking) => {
      const { origin, destination } = extractEndpoints(booking);
      return { booking, origin, destination };
    })
    .sort((a, b) => {
      const dateA = a.booking.startDateIso ?? "";
      const dateB = b.booking.startDateIso ?? "";
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      const timeA = a.booking.metadata?.departureTimeLocal ?? "";
      const timeB = b.booking.metadata?.departureTimeLocal ?? "";
      return timeA.localeCompare(timeB);
    });

  const intercity = confirmed.filter((item) => INTERCITY_CATEGORY_SET.has(item.booking.category));
  const firstIntercity = intercity[0];

  return confirmed.map((item) => {
    if (!INTERCITY_CATEGORY_SET.has(item.booking.category)) {
      return { ...item, direction: "local" as const };
    }
    const destMatchesHint = Boolean(destinationHint) && placesMatch(item.destination, destinationHint);
    const originMatchesHint = Boolean(destinationHint) && placesMatch(item.origin, destinationHint);
    if (destMatchesHint && !originMatchesHint) {
      return { ...item, direction: "outbound" as const };
    }
    if (originMatchesHint && !destMatchesHint) {
      return { ...item, direction: "return" as const };
    }
    if (firstIntercity && item.booking.id !== firstIntercity.booking.id) {
      const isReverse =
        placesMatch(item.origin, firstIntercity.destination) &&
        placesMatch(item.destination, firstIntercity.origin);
      if (isReverse) {
        return { ...item, direction: "return" as const };
      }
    }
    if (firstIntercity && item.booking.id === firstIntercity.booking.id && intercity.length >= 2) {
      return { ...item, direction: "outbound" as const };
    }
    return { ...item, direction: "route" as const };
  });
}

function collectPlannedStops(
  scheduleDays: TripRoom["itinerary"],
  fallbackDest: string,
  totalActivities: number
): Array<{ label: string; activityCount: number }> {
  const stops: Array<{ label: string; activityCount: number }> = [];
  for (const day of scheduleDays) {
    const tag = day.locationTag.trim();
    if (!tag) {
      // Attribute untagged day activities to the active stop so totals stay accurate.
      const last = stops[stops.length - 1];
      if (last) last.activityCount += day.activities.length;
      continue;
    }
    const prev = stops[stops.length - 1];
    if (prev && placesMatch(prev.label, tag)) {
      prev.activityCount += day.activities.length;
    } else {
      stops.push({ label: tag, activityCount: day.activities.length });
    }
  }
  if (stops.length === 0 && fallbackDest) {
    stops.push({ label: fallbackDest, activityCount: totalActivities });
  } else if (stops.length > 0) {
    const assigned = stops.reduce((sum, s) => sum + s.activityCount, 0);
    if (assigned < totalActivities) {
      stops[0].activityCount += totalActivities - assigned;
    }
  }
  return stops;
}

/**
 * Builds the Overview "Planned route" scheme:
 * Start (from outbound transport origin) -> Destination(s) with planned activity count -> Return.
 */
export function buildPlannedRouteScheme(
  trip: Pick<TripRoom, "locationSummary" | "itinerary" | "bookings">
): { nodes: PlannedRouteNode[]; totalActivities: number } {
  const classified = inferTransportRouteDirections(trip.bookings, trip.locationSummary);
  const outbound = classified.find((c) => c.direction === "outbound");
  const returning = classified.find((c) => c.direction === "return");

  const scheduleDays = trip.itinerary.filter((d) => d.day >= 1);
  const totalActivities = scheduleDays.reduce((sum, d) => sum + d.activities.length, 0);
  const fallbackDest =
    trip.locationSummary.trim() || outbound?.destination || returning?.origin || "";
  const stops = collectPlannedStops(scheduleDays, fallbackDest, totalActivities);

  const nodes: PlannedRouteNode[] = [];
  const startLabel = outbound?.origin ?? "";
  if (startLabel && (!stops[0] || !placesMatch(startLabel, stops[0].label))) {
    nodes.push({ id: "route_start", kind: "start", label: startLabel });
  }

  for (let idx = 0; idx < stops.length; idx += 1) {
    nodes.push({
      id: `route_dest_${idx}`,
      kind: "destination",
      label: stops[idx].label,
      activityCount: stops[idx].activityCount,
    });
  }

  const returnLabel = returning?.destination ?? "";
  const lastStop = stops[stops.length - 1];
  if (returnLabel && (!lastStop || !placesMatch(returnLabel, lastStop.label))) {
    nodes.push({ id: "route_return", kind: "return", label: returnLabel });
  }

  return { nodes, totalActivities };
}
