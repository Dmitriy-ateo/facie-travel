"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays, CheckCircle2, Info, Sparkles } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  formatIsoDateRangeLabel,
  previewTripDateReschedule,
  type TripDateReschedulePreview,
} from "@/lib/schedule-planner";
import type { TripRoom } from "@/lib/types";

function ReschedulePreviewBox({ preview }: { preview: TripDateReschedulePreview }) {
  if (!preview.valid) {
    return (
      <p role="alert" className="text-xs font-semibold text-error">
        {preview.error}
      </p>
    );
  }
  return (
    <div className="rounded-xl bg-surface-sandstone/55 px-3.5 py-3 flex flex-col gap-1.5 text-xs">
      <div className="flex items-center gap-2 font-display font-bold text-on-surface">
        <CalendarDays className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
        <span>
          {preview.dateRangeLabel} · {preview.dayCount}{" "}
          {preview.dayCount === 1 ? "day" : "days"} ({preview.nightsCount}{" "}
          {preview.nightsCount === 1 ? "night" : "nights"})
        </span>
      </div>
      {preview.keptStopsCount > 0 && (
        <div className="flex items-center gap-1.5 text-[11px] text-secondary font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {preview.keptStopsCount}{" "}
            {preview.keptStopsCount === 1 ? "stop stays" : "stops stay"} on{" "}
            {preview.keptStopsCount === 1 ? "its" : "their"} exact calendar date
          </span>
        </div>
      )}
      {preview.movedToIdeasCount > 0 && (
        <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
          <Info className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
          <span>
            {preview.movedToIdeasCount}{" "}
            {preview.movedToIdeasCount === 1 ? "stop" : "stops"} on removed dates will move safely
            to Unscheduled Ideas
          </span>
        </div>
      )}
    </div>
  );
}

function addIsoDays(iso: string, offsetDays: number): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offsetDays));
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

interface RescheduleTripModalProps {
  open: boolean;
  trip: TripRoom;
  currentStartIso: string;
  currentEndIso: string;
  onClose: () => void;
  onSave: (startIso: string, endIso: string) => void;
}

export function RescheduleTripModal({
  open,
  trip,
  currentStartIso,
  currentEndIso,
  onClose,
  onSave,
}: RescheduleTripModalProps) {
  const [startIso, setStartIso] = useState(currentStartIso);
  const [endIso, setEndIso] = useState(currentEndIso);

  const confirmedStay = trip.bookings.find(
    (b) =>
      b.category === "accommodation" &&
      (b.status === "confirmed" || b.status === "locked") &&
      b.startDateIso &&
      b.endDateIso
  );
  const stayMatchesCurrent =
    confirmedStay?.startDateIso === currentStartIso &&
    confirmedStay?.endDateIso === currentEndIso;
  const showStayShortcut = Boolean(confirmedStay && !stayMatchesCurrent);

  const preview = previewTripDateReschedule(trip, startIso, endIso);
  const unchanged = startIso === currentStartIso && endIso === currentEndIso;

  const handleStartChange = (nextStart: string) => {
    setStartIso(nextStart);
    if (nextStart && (!endIso || nextStart > endIso)) {
      const spanNights = Math.max(0, Math.min(13, trip.nightsCount || 0));
      setEndIso(addIsoDays(nextStart, spanNights));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!preview.valid || unchanged) return;
    onSave(startIso, endIso);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Change Trip Dates"
      subtitle="Shift, shorten, or extend the schedule. Existing stops stay safe."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {showStayShortcut && confirmedStay?.startDateIso && confirmedStay.endDateIso && (
          <button
            type="button"
            onClick={() => {
              setStartIso(confirmedStay.startDateIso!);
              setEndIso(confirmedStay.endDateIso!);
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-xl bg-secondary-container/45 hover:bg-secondary-container/70 ring-1 ring-secondary/30 transition-colors flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-on-surface truncate">
                  Match confirmed stay ({formatIsoDateRangeLabel(confirmedStay.startDateIso, confirmedStay.endDateIso)})
                </div>
                <div className="text-[11px] text-on-surface-variant truncate">
                  {confirmedStay.title}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-secondary shrink-0">Use dates</span>
          </button>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="reschedule-start"
              className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1"
            >
              Start Date
            </label>
            <input
              id="reschedule-start"
              type="date"
              required
              value={startIso}
              onChange={(e) => handleStartChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
            />
          </div>
          <div>
            <label
              htmlFor="reschedule-end"
              className="block text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-1"
            >
              End Date
            </label>
            <input
              id="reschedule-end"
              type="date"
              required
              min={startIso || undefined}
              value={endIso}
              onChange={(e) => setEndIso(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
            />
          </div>
        </div>

        <ReschedulePreviewBox preview={preview} />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-stone/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-surface-sandstone/75 text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!preview.valid || unchanged}
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors disabled:opacity-45"
          >
            Update Dates
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
