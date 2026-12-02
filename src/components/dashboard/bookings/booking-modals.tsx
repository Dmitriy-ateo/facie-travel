"use client";

import { useState, type FormEvent } from "react";
import { QrCode } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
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
  onAdd: (booking: TripBooking, alsoLogExpense: boolean) => void;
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
  onAdd,
}: AddBookingModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TripBooking["category"]>("activity");
  const [provider, setProvider] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [totalCost, setTotalCost] = useState("120");
  const [locationLabel, setLocationLabel] = useState("");
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const cost = Math.max(0, Number(totalCost) || 0);
    const perPerson =
      participantCount > 0 ? Math.round((cost / participantCount) * 100) / 100 : cost;

    const newBooking: TripBooking = {
      id: `bk_${Date.now()}`,
      category,
      title: title.trim(),
      provider: provider.trim() || "Direct Reservation",
      bookingRef: bookingRef.trim() || `#FAC-${Math.floor(1000 + Math.random() * 9000)}`,
      status: "confirmed",
      checkInLabel: defaultDateLabel,
      locationLabel: locationLabel.trim() || defaultLocation,
      totalCost: cost,
      perPersonCost: perPerson,
      currency,
      paidByUserId: currentUserId,
      paidByName: currentUserName,
      qrCodeData: `FACIE-VOUCHER:${bookingRef.trim() || "CUSTOM"}:${title.trim().toUpperCase().slice(0, 16)}`,
    };

    onAdd(newBooking, alsoLogExpense);
    setTitle("");
    setProvider("");
    setBookingRef("");
    setTotalCost("120");
    setLocationLabel("");
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Add Custom Reservation"
      subtitle="Automatically caches voucher metadata offline and optionally updates the shared ledger."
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
            <label className="text-xs font-semibold text-on-surface block mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TripBooking["category"])}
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
            <label className="text-xs font-semibold text-on-surface block mb-1">Provider</label>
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

        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Location</label>
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="e.g. Marina Pier 2"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={alsoLogExpense}
            onChange={(e) => setAlsoLogExpense(e.target.checked)}
            className="w-4 h-4 accent-secondary rounded"
          />
          <span>Also log into Shared Group Ledger (equal split across active travelers)</span>
        </label>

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
            Save Reservation
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface VoucherQrModalProps {
  booking: TripBooking | null;
  participantCount: number;
  onClose: () => void;
}

export function VoucherQrModal({ booking, participantCount, onClose }: VoucherQrModalProps) {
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
            <div className="font-semibold text-on-surface">{booking.checkInLabel}</div>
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
