import { formatShortIsoLabel } from "@/lib/stay-shortlist";
import type { TripBooking } from "@/lib/types";

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface BookingDraft {
  title: string;
  category: TripBooking["category"];
  provider: string;
  bookingRef: string;
  totalCost: string;
  locationLabel: string;
  startDateIso: string;
  endDateIso: string;
  freeCancellationUntilIso: string;
}

function resolveSeedProvider(booking: TripBooking | null | undefined): string {
  if (!booking || booking.provider === "Direct Reservation") return "";
  return booking.provider;
}

export function seedBookingDraft(
  booking: TripBooking | null | undefined,
  defaultCheckIn?: string,
  defaultCheckOut?: string,
): BookingDraft {
  return {
    title: booking?.title ?? "",
    category: booking?.category ?? "activity",
    provider: resolveSeedProvider(booking),
    bookingRef: booking?.bookingRef ?? "",
    totalCost: booking ? String(booking.totalCost) : "120",
    locationLabel: booking?.locationLabel ?? "",
    startDateIso: booking?.startDateIso || defaultCheckIn || "",
    endDateIso: booking?.endDateIso || defaultCheckOut || "",
    freeCancellationUntilIso: booking?.freeCancellationUntilIso || "",
  };
}

export function computeDateRange(startDateIso: string, endDateIso: string) {
  const validStart = ISO_DATE_RE.test(startDateIso) ? startDateIso : undefined;
  const validEnd = ISO_DATE_RE.test(endDateIso) ? endDateIso : undefined;
  const dateError =
    validStart && validEnd && validEnd < validStart
      ? "End date must be on or after the start date."
      : null;
  return { validStart, validEnd, dateError };
}

export interface BuildBookingContext {
  booking?: TripBooking | null;
  participantCount: number;
  defaultDateLabel: string;
  defaultLocation: string;
  currency: string;
  currentUserId: string;
  currentUserName: string;
  validStart?: string;
  validEnd?: string;
}

function buildDateFields(ctx: BuildBookingContext, freeCancelRaw: string) {
  const { booking, validStart, validEnd, defaultDateLabel } = ctx;
  const validFreeCancel = ISO_DATE_RE.test(freeCancelRaw) ? freeCancelRaw : undefined;
  return {
    startDateIso: validStart ?? booking?.startDateIso,
    endDateIso: validEnd ?? booking?.endDateIso,
    checkInLabel: validStart
      ? formatShortIsoLabel(validStart, defaultDateLabel)
      : (booking?.checkInLabel ?? defaultDateLabel),
    checkOutLabel: validEnd
      ? formatShortIsoLabel(validEnd, "")
      : (booking?.checkOutLabel ?? undefined),
    freeCancellationUntilIso: validFreeCancel,
    freeCancellationUntil: validFreeCancel ? formatShortIsoLabel(validFreeCancel, "") : undefined,
  };
}

function buildOwnerFields(ctx: BuildBookingContext) {
  const { booking } = ctx;
  return {
    currency: booking?.currency ?? ctx.currency,
    paidByUserId: booking?.paidByUserId ?? ctx.currentUserId,
    paidByName: booking?.paidByName ?? ctx.currentUserName,
  };
}

function buildTextFields(draft: BookingDraft, booking?: TripBooking | null) {
  const { title, provider, bookingRef } = draft;
  return {
    title: title.trim(),
    provider: provider.trim() || booking?.provider || "Direct Reservation",
    bookingRef:
      bookingRef.trim() || booking?.bookingRef || `#FAC-${Math.floor(1000 + Math.random() * 9000)}`,
    qrCodeData: `FACIE-VOUCHER:${bookingRef.trim() || booking?.bookingRef || "CUSTOM"}:${title
      .trim()
      .toUpperCase()
      .slice(0, 16)}`,
  };
}

export function buildBookingFromDraft(draft: BookingDraft, ctx: BuildBookingContext): TripBooking {
  const { booking, participantCount } = ctx;
  const cost = Math.max(0, Number(draft.totalCost) || 0);
  const perPerson =
    participantCount > 0 ? Math.round((cost / participantCount) * 100) / 100 : cost;

  return {
    // In edit mode the existing identity/row fields are preserved.
    ...booking,
    id: booking?.id ?? `bk_${Date.now()}`,
    category: booking?.category ?? draft.category,
    ...buildTextFields(draft, booking),
    status: booking?.status ?? "confirmed",
    ...buildDateFields(ctx, draft.freeCancellationUntilIso),
    locationLabel: draft.locationLabel.trim() || booking?.locationLabel || ctx.defaultLocation,
    totalCost: cost,
    perPersonCost: perPerson,
    ...buildOwnerFields(ctx),
  };
}
