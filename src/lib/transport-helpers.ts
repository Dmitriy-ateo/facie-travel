import type {
  TransportBookingCategory,
  TransportLeg,
  TripBooking,
  TripExpense,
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

export function isActiveTransportBooking(booking: TripBooking): boolean {
  return booking.status !== "cancelled" && isTransportCategory(booking.category);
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
