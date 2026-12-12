"use client";

import { useMemo } from "react";
import { ExtraServicesStrip } from "@/components/dashboard/bookings/extra-services-strip";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  computeShortlistLeaders,
  sortAndFilterShortlist,
  type ShortlistFilterMode,
  type ShortlistSortMode,
} from "@/lib/stay-shortlist";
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
  };
}

export function useBookingsDerived(
  bookings: TripBooking[] | undefined,
  sortMode: ShortlistSortMode,
  filterMode: ShortlistFilterMode
) {
  const shortlistRaw = useMemo(
    () => (bookings ?? []).filter((b) => b.status === "proposed"),
    [bookings]
  );
  const confirmedBookings = useMemo(
    () => (bookings ?? []).filter((b) => b.status === "confirmed" || b.status === "locked"),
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
  return (
    <ModalDialog
      open={Boolean(booking)}
      onClose={onClose}
      title="Cancel this reservation?"
      subtitle="It's removed from the plan for the crew. Any shared-ledger entry for it stays untouched."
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
          Keep It
        </button>
        <button
          type="button"
          onClick={() => {
            if (booking) onConfirm(booking.id);
            onClose();
          }}
          className="px-4 py-2 rounded-lg bg-error text-white text-xs font-semibold hover:opacity-90"
        >
          Cancel Reservation
        </button>
      </div>
    </ModalDialog>
  );
}

export function BookingsFooter({ destination }: { destination: string }) {
  return (
    <>
      <ExtraServicesStrip destination={destination} />

      <p className="text-[11px] text-on-surface-variant/85 text-center pt-1">
        Partner links may earn Facie a small commission at no extra cost to you.
      </p>
    </>
  );
}
