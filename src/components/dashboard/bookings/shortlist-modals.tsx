"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Link2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { computeStayNights, detectPartnerFromUrl } from "@/lib/affiliate/deeplinks";
import type { ConfirmStayInput, StayOptionInput, StayOptionPatch } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

interface EditorFormState {
  externalUrl: string;
  title: string;
  provider: string;
  locationLabel: string;
  totalCost: string;
  startDateIso: string;
  endDateIso: string;
  guestCapacity: string;
  propertyType: string;
  freeCancelIso: string;
  note: string;
}

function buildInitialEditorForm(
  editingStay: TripBooking | null,
  defaults: {
    location: string;
    checkIn?: string;
    checkOut?: string;
    guests: number;
    initialUrl?: string;
  }
): EditorFormState {
  if (editingStay) {
    return {
      externalUrl: editingStay.externalUrl || "",
      title: editingStay.title,
      provider: editingStay.provider,
      locationLabel: editingStay.locationLabel,
      totalCost: String(editingStay.totalCost),
      startDateIso: editingStay.startDateIso || "",
      endDateIso: editingStay.endDateIso || "",
      guestCapacity: String(editingStay.guestCapacity ?? defaults.guests),
      propertyType: editingStay.propertyType || "Apartment / Villa",
      freeCancelIso: editingStay.freeCancellationUntilIso || "",
      note: "",
    };
  }
  return {
    externalUrl: defaults.initialUrl || "",
    title: "",
    provider: "",
    locationLabel: defaults.location,
    totalCost: "",
    startDateIso: defaults.checkIn || "",
    endDateIso: defaults.checkOut || "",
    guestCapacity: String(defaults.guests),
    propertyType: "Apartment / Villa",
    freeCancelIso: "",
    note: "",
  };
}

function StayEditorFields({
  form,
  isEditing,
  currency,
  defaultGuests,
  detectedLabel,
  onPatch,
}: {
  form: EditorFormState;
  isEditing: boolean;
  currency: string;
  defaultGuests: number;
  detectedLabel: string;
  onPatch: (patch: Partial<EditorFormState>) => void;
}) {
  const parsedTotal = Math.max(0, Number(form.totalCost) || 0);
  const previewPerPerson = parsedTotal / Math.max(1, defaultGuests);

  return (
    <>
      <div>
        <label className="text-xs font-semibold text-on-surface flex items-center justify-between mb-1">
          <span>Listing URL (Booking, Vrbo, Airbnb, etc.)</span>
          {form.externalUrl.trim() && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
              <Link2 className="w-3 h-3" />
              {detectedLabel}
            </span>
          )}
        </label>
        <input
          type="url"
          value={form.externalUrl}
          onChange={(e) => onPatch({ externalUrl: e.target.value })}
          placeholder="https://www.booking.com/... or https://www.airbnb.com/rooms/..."
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface block mb-1">Property Name</label>
        <input
          type="text"
          required
          autoFocus={!isEditing}
          value={form.title}
          onChange={(e) => onPatch({ title: e.target.value })}
          placeholder="e.g. Old Town 4BR Loft with Terrace"
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Total Group Price ({currency})
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            required
            value={form.totalCost}
            onChange={(e) => onPatch({ totalCost: e.target.value })}
            placeholder="e.g. 1200"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
          />
          {parsedTotal > 0 && (
            <span className="text-[10px] text-secondary font-semibold mt-0.5 block">
              ≈ {formatCurrencyExact(previewPerPerson, currency)} per person ({defaultGuests}{" "}
              travelers)
            </span>
          )}
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Neighborhood / Area
          </label>
          <input
            type="text"
            value={form.locationLabel}
            onChange={(e) => onPatch({ locationLabel: e.target.value })}
            placeholder="e.g. Old Town Center"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Check-in</label>
          <input
            type="date"
            value={form.startDateIso}
            onChange={(e) => onPatch({ startDateIso: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Check-out</label>
          <input
            type="date"
            value={form.endDateIso}
            onChange={(e) => onPatch({ endDateIso: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Provider</label>
          <input
            type="text"
            value={form.provider}
            onChange={(e) => onPatch({ provider: e.target.value })}
            placeholder={detectedLabel}
            className="w-full px-2.5 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Style</label>
          <select
            value={form.propertyType}
            onChange={(e) => onPatch({ propertyType: e.target.value })}
            className="w-full px-2 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
          >
            <option value="Apartment / Villa">Villa / Apt</option>
            <option value="Boutique Hotel">Boutique</option>
            <option value="Hotel">Hotel</option>
            <option value="Chalet / Cabin">Chalet</option>
            <option value="Hostel">Hostel</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Max Guests</label>
          <input
            type="number"
            min={1}
            max={50}
            value={form.guestCapacity}
            onChange={(e) => onPatch({ guestCapacity: e.target.value })}
            className="w-full px-2.5 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface block mb-1">
          Free Cancellation Until (optional)
        </label>
        <input
          type="date"
          value={form.freeCancelIso}
          onChange={(e) => onPatch({ freeCancelIso: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
        />
      </div>

      {!isEditing && (
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Note for the crew (optional)
          </label>
          <input
            type="text"
            value={form.note}
            onChange={(e) => onPatch({ note: e.target.value })}
            placeholder="e.g. Great kitchen, 5 min walk from the square"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
          />
        </div>
      )}
    </>
  );
}

interface StayOptionEditorModalProps {
  open: boolean;
  editingStay: TripBooking | null;
  initialUrl?: string;
  defaultLocation: string;
  defaultCheckIn?: string;
  defaultCheckOut?: string;
  defaultGuests: number;
  defaultNights: number;
  currency: string;
  onClose: () => void;
  onCreate: (input: StayOptionInput) => void;
  onUpdate: (bookingId: string, patch: StayOptionPatch) => void;
}

export function StayOptionEditorModal({
  open,
  editingStay,
  initialUrl,
  defaultLocation,
  defaultCheckIn,
  defaultCheckOut,
  defaultGuests,
  defaultNights,
  currency,
  onClose,
  onCreate,
  onUpdate,
}: StayOptionEditorModalProps) {
  const [form, setForm] = useState<EditorFormState>(() =>
    buildInitialEditorForm(editingStay, {
      location: defaultLocation,
      checkIn: defaultCheckIn,
      checkOut: defaultCheckOut,
      guests: defaultGuests,
      initialUrl,
    })
  );

  useEffect(() => {
    if (!open) return;
    setForm(
      buildInitialEditorForm(editingStay, {
        location: defaultLocation,
        checkIn: defaultCheckIn,
        checkOut: defaultCheckOut,
        guests: defaultGuests,
        initialUrl,
      })
    );
  }, [open, editingStay, initialUrl, defaultLocation, defaultCheckIn, defaultCheckOut, defaultGuests]);

  const detected = detectPartnerFromUrl(form.externalUrl);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const parsedTotal = Math.max(0, Number(form.totalCost) || 0);
    const computedNights = computeStayNights(
      form.startDateIso || undefined,
      form.endDateIso || undefined,
      editingStay?.nights ?? defaultNights
    );
    const shared = {
      title: form.title.trim(),
      provider: form.provider.trim() || detected.label,
      locationLabel: form.locationLabel.trim() || defaultLocation,
      totalCost: parsedTotal,
      startDateIso: form.startDateIso || undefined,
      endDateIso: form.endDateIso || undefined,
      nights: computedNights,
      guestCapacity: Math.max(1, Number(form.guestCapacity) || defaultGuests),
      propertyType: form.propertyType.trim() || undefined,
      externalUrl: form.externalUrl.trim(),
      freeCancellationUntilIso: form.freeCancelIso,
    };

    if (editingStay) {
      onUpdate(editingStay.id, shared);
    } else {
      onCreate({
        ...shared,
        externalUrl: form.externalUrl.trim() || undefined,
        freeCancellationUntilIso: form.freeCancelIso || undefined,
        category: "accommodation",
        status: "proposed",
        currency,
        sourceType: "custom_link",
        note: form.note.trim() || undefined,
      });
    }
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingStay ? "Edit Shortlisted Stay" : "Add Stay Option to Shortlist"}
      subtitle={
        editingStay
          ? "Update details, pricing, or listing link for your crew."
          : "Paste a link from Booking.com, Vrbo, Airbnb, or any hotel so the group can compare and vote."
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 text-sm">
        <StayEditorFields
          form={form}
          isEditing={Boolean(editingStay)}
          currency={currency}
          defaultGuests={defaultGuests}
          detectedLabel={detected.label}
          onPatch={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        />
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
            {editingStay ? "Save Changes" : "Add to Shortlist"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface ConfirmStayModalProps {
  stay: TripBooking | null;
  participantCount: number;
  onClose: () => void;
  onConfirm: (bookingId: string, input: ConfirmStayInput) => void;
}

export function ConfirmStayModal({
  stay,
  participantCount,
  onClose,
  onConfirm,
}: ConfirmStayModalProps) {
  const [bookingRef, setBookingRef] = useState("");
  const [finalTotalCost, setFinalTotalCost] = useState("");
  const [freeCancelIso, setFreeCancelIso] = useState("");
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);

  useEffect(() => {
    if (!stay) return;
    setBookingRef(stay.bookingRef.startsWith("SHORT-") ? "" : stay.bookingRef);
    setFinalTotalCost(String(stay.totalCost));
    setFreeCancelIso(stay.freeCancellationUntilIso || "");
    setAlsoLogExpense(true);
  }, [stay]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!stay) return;
    onConfirm(stay.id, {
      bookingRef: bookingRef.trim() || undefined,
      finalTotalCost: Math.max(0, Number(finalTotalCost) || stay.totalCost),
      freeCancellationUntilIso: freeCancelIso || undefined,
      alsoLogExpense,
    });
    onClose();
  };

  const parsedCost = Math.max(0, Number(finalTotalCost) || 0);
  const perPerson = parsedCost / Math.max(1, participantCount);

  return (
    <ModalDialog
      open={Boolean(stay)}
      onClose={onClose}
      title="Confirm Booked Stay"
      subtitle={
        stay
          ? `Lock "${stay.title}" into Confirmed Reservations & offline vouchers.`
          : undefined
      }
    >
      {stay && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-on-surface block mb-1">
                Confirmation / Ref #
              </label>
              <input
                type="text"
                autoFocus
                value={bookingRef}
                onChange={(e) => setBookingRef(e.target.value)}
                placeholder="e.g. #BK-90421"
                className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-on-surface block mb-1">
                Final Paid Total ({stay.currency})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={finalTotalCost}
                onChange={(e) => setFinalTotalCost(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
              />
              <span className="text-[10px] text-secondary font-semibold mt-0.5 block">
                {formatCurrencyExact(perPerson, stay.currency)}/pp across {participantCount}
              </span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Free Cancellation Deadline (optional)
            </label>
            <input
              type="date"
              value={freeCancelIso}
              onChange={(e) => setFreeCancelIso(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Confirm Reservation</span>
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
