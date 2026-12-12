"use client";

import { useEffect, useState, type FormEvent } from "react";
import { QrCode } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  buildBookingFromDraft,
  computeDateRange,
  seedBookingDraft,
} from "@/components/dashboard/bookings/booking-form-helpers";
import type { TripBooking } from "@/lib/types";

interface AddBookingModalProps {
  open: boolean;
  onClose: () => void;
  defaultDateLabel: string;
  defaultLocation: string;
  currency: string;
  participantCount: number;
  currentUserId: string;
  currentUserName: string;
  /** ISO `YYYY-MM-DD` defaults (the trip's locked window) for the date inputs. */
  defaultCheckIn?: string;
  defaultCheckOut?: string;
  /** When set, the modal edits this booking instead of creating one. */
  booking?: TripBooking | null;
  onAdd: (booking: TripBooking, alsoLogExpense: boolean) => void;
}

function BookingFormFooter({
  isEdit,
  onClose,
}: {
  isEdit: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex justify-end gap-2 pt-2 border-t border-border-stone">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold"
      >
        Cancel
      </button>
      <button
        type="submit"
        className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
      >
        {isEdit ? "Save Changes" : "Save Reservation"}
      </button>
    </div>
  );
}

export function AddBookingModal({
  open,
  onClose,
  defaultDateLabel,
  defaultLocation,
  currency,
  participantCount,
  currentUserId,
  currentUserName,
  defaultCheckIn,
  defaultCheckOut,
  booking,
  onAdd,
}: AddBookingModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TripBooking["category"]>("activity");
  const [provider, setProvider] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [totalCost, setTotalCost] = useState("120");
  const [locationLabel, setLocationLabel] = useState("");
  const [startDateIso, setStartDateIso] = useState("");
  const [endDateIso, setEndDateIso] = useState("");
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);

  // Re-seed from the (possibly different) target each time the modal opens, so a
  // previous draft can never leak into a new booking or an edit session.
  useEffect(() => {
    if (!open) return;
    const seed = seedBookingDraft(booking, defaultCheckIn, defaultCheckOut);
    setTitle(seed.title);
    setCategory(seed.category);
    setProvider(seed.provider);
    setBookingRef(seed.bookingRef);
    setTotalCost(seed.totalCost);
    setLocationLabel(seed.locationLabel);
    setStartDateIso(seed.startDateIso);
    setEndDateIso(seed.endDateIso);
    setAlsoLogExpense(true);
  }, [open, booking, defaultCheckIn, defaultCheckOut]);

  const { validStart, validEnd, dateError } = computeDateRange(
    startDateIso,
    endDateIso,
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (dateError) return;
    const newBooking = buildBookingFromDraft(
      {
        title,
        category,
        provider,
        bookingRef,
        totalCost,
        locationLabel,
        startDateIso,
        endDateIso,
      },
      {
        booking,
        participantCount,
        defaultDateLabel,
        defaultLocation,
        currency,
        currentUserId,
        currentUserName,
        validStart,
        validEnd,
      },
    );

    onAdd(newBooking, alsoLogExpense);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={booking ? "Edit Reservation" : "Add Custom Reservation"}
      subtitle={
        booking
          ? "Fix dates, cost, or reference — the crew sees the change in the room chat."
          : "Automatically caches voucher metadata offline and optionally updates the shared ledger."
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-sm">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Reservation Title
          </label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sunset Catamaran Charter"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as TripBooking["category"])
              }
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
            >
              <option value="activity">Activity / Tour</option>
              <option value="dining">Dining Deposit</option>
              <option value="accommodation">Accommodation</option>
              <option value="flight">Flight</option>
              <option value="vehicle">Vehicle / Transfer</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Total Cost (€)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={totalCost}
              onChange={(e) => setTotalCost(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Provider
            </label>
            <input
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="e.g. GetYourGuide"
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Booking Reference
            </label>
            <input
              type="text"
              value={bookingRef}
              onChange={(e) => setBookingRef(e.target.value)}
              placeholder="e.g. #GYG-8841"
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDateIso}
              onChange={(e) => setStartDateIso(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDateIso}
              min={startDateIso || undefined}
              onChange={(e) => setEndDateIso(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
            />
          </div>
        </div>
        {dateError && (
          <p
            role="alert"
            className="text-[11px] font-semibold text-error -mt-1.5"
          >
            {dateError}
          </p>
        )}

        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Location
          </label>
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="e.g. Marina Pier 2"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
          />
        </div>

        {!booking && (
          <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={alsoLogExpense}
              onChange={(e) => setAlsoLogExpense(e.target.checked)}
              className="w-4 h-4 accent-secondary rounded"
            />
            <span>
              Also log into Shared Group Ledger (equal split across active
              travelers)
            </span>
          </label>
        )}

        <BookingFormFooter isEdit={Boolean(booking)} onClose={onClose} />
      </form>
    </ModalDialog>
  );
}

interface VoucherQrModalProps {
  booking: TripBooking | null;
  participantCount: number;
  onClose: () => void;
}

export function VoucherQrModal({
  booking,
  participantCount,
  onClose,
}: VoucherQrModalProps) {
  return (
    <ModalDialog
      open={Boolean(booking)}
      onClose={onClose}
      title={booking?.title || "Offline Voucher"}
      subtitle={`Ref ${booking?.bookingRef || ""} • Cached in PWA storage for offline check-in`}
    >
      {booking && (
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-48 h-48 rounded-2xl bg-surface-sandstone border-2 border-dashed border-border-stone flex flex-col items-center justify-center gap-2 p-4">
            <QrCode className="w-24 h-24 text-on-surface" />
            <span className="font-mono text-[10px] text-on-surface-variant break-all">
              {booking.qrCodeData}
            </span>
          </div>
          <div className="text-xs text-on-surface-variant space-y-1">
            <div className="font-semibold text-on-surface">
              {booking.checkInLabel}
            </div>
            <div>{booking.locationLabel}</div>
            <div className="text-tertiary font-semibold">
              Available offline · Verified for {participantCount} guests
            </div>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
