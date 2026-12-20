"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ExtraServicesStrip } from "@/components/dashboard/bookings/extra-services-strip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  computeShortlistLeaders,
  sortAndFilterShortlist,
  type ShortlistFilterMode,
  type ShortlistSortMode,
} from "@/lib/stay-shortlist";
import { isTransportCategory } from "@/lib/transport-helpers";
import type { TripBooking, TripRoom } from "@/lib/types";

export function isTripOrganizer(
  trip: Pick<TripRoom, "organizerId" | "participants">,
  userId: string
): boolean {
  return (
    trip.organizerId === userId ||
    trip.participants.some((p) => p.userId === userId && p.role === "organizer")
  );
}

export function buildBookingEditPatch(booking: TripBooking) {
  return {
    title: booking.title,
    provider: booking.provider,
    bookingRef: booking.bookingRef,
    totalCost: booking.totalCost,
    startDateIso: booking.startDateIso,
    endDateIso: booking.endDateIso,
    locationLabel: booking.locationLabel,
    freeCancellationUntilIso: booking.freeCancellationUntilIso ?? "",
  };
}

export function useBookingsDerived(
  bookings: TripBooking[] | undefined,
  sortMode: ShortlistSortMode,
  filterMode: ShortlistFilterMode
) {
  const shortlistRaw = useMemo(
    () =>
      (bookings ?? []).filter(
        (b) => b.status === "proposed" && !isTransportCategory(b.category)
      ),
    [bookings]
  );
  const confirmedBookings = useMemo(
    () =>
      (bookings ?? []).filter(
        (b) =>
          (b.status === "confirmed" || b.status === "locked") &&
          !isTransportCategory(b.category)
      ),
    [bookings]
  );
  const visibleShortlist = useMemo(
    () => sortAndFilterShortlist(shortlistRaw, sortMode, filterMode),
    [shortlistRaw, sortMode, filterMode]
  );
  const leaders = useMemo(() => computeShortlistLeaders(shortlistRaw), [shortlistRaw]);
  return { shortlistRaw, confirmedBookings, visibleShortlist, leaders };
}

export function CancelBookingModal({
  booking,
  onClose,
  onConfirm,
}: {
  booking: TripBooking | null;
  onClose: () => void;
  onConfirm: (bookingId: string) => void;
}) {
  const t = useTranslations("bookings");
  return (
    <ModalDialog
      open={Boolean(booking)}
      onClose={onClose}
      title={t("cancelBookingTitle")}
      subtitle={t("cancelBookingSubtitle")}
    >
      {booking && (
        <p className="text-xs text-on-surface-variant">
          “{booking.title}” ({booking.bookingRef}) ·{" "}
          {booking.checkInLabel}
          {booking.checkOutLabel ? ` – ${booking.checkOutLabel}` : ""}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-3 border-t border-border-stone">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold"
        >
          {t("keepIt")}
        </button>
        <button
          type="button"
          onClick={() => {
            if (booking) onConfirm(booking.id);
            onClose();
          }}
          className="px-4 py-2 rounded-lg bg-error text-white text-xs font-semibold hover:opacity-90"
        >
          {t("cancelReservation")}
        </button>
      </div>
    </ModalDialog>
  );
}

export function BookingsFooter({ destination }: { destination: string }) {
  const t = useTranslations("bookings");
  return (
    <>
      <ExtraServicesStrip destination={destination} />

      <p className="text-[11px] text-on-surface-variant/85 text-center pt-1">
        {t("affiliateDisclaimer")}
      </p>
    </>
  );
}
