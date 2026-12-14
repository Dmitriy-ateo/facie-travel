"use client";

import { useState } from "react";
import { CalendarDays, Check, X } from "lucide-react";
import {
  formatIsoDateRangeLabel,
  previewTripDateReschedule,
} from "@/lib/schedule-planner";
import { useFacieStore } from "@/lib/store";
import type { TripRoom } from "@/lib/types";

interface TripDatesActionPayload {
  current?: { startDateIso?: string; endDateIso?: string };
  proposed?: { startDateIso?: string; endDateIso?: string; reason?: string };
}

function TripDatesActionFooter({
  state,
  isOrganizer,
  valid,
  dateRangeLabel,
  onApply,
  onDismiss,
}: {
  state: "idle" | "applied" | "dismissed";
  isOrganizer: boolean;
  valid: boolean;
  dateRangeLabel: string;
  onApply: () => void;
  onDismiss: () => void;
}) {
  if (state === "applied") {
    return (
      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
        <Check className="w-3.5 h-3.5" aria-hidden="true" />
        Dates updated to {dateRangeLabel}
      </div>
    );
  }
  if (!isOrganizer) {
    return (
      <p className="text-[11px] text-on-surface-variant">
        Only the trip organizer can apply trip date changes.
      </p>
    );
  }
  return (
    <div className="flex items-center gap-2 pt-0.5">
      <button
        type="button"
        disabled={!valid}
        onClick={onApply}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant disabled:opacity-45 transition-colors"
      >
        <Check className="w-3.5 h-3.5" aria-hidden="true" />
        Apply dates
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
        Dismiss
      </button>
    </div>
  );
}

export function TripDatesActionCard({
  trip,
  rawPayload,
}: {
  trip: TripRoom;
  rawPayload: Record<string, unknown> | undefined;
}) {
  const { currentUser, updateTripDates } = useFacieStore();
  const [state, setState] = useState<"idle" | "applied" | "dismissed">("idle");

  const payload = rawPayload as TripDatesActionPayload | undefined;
  const startIso = payload?.proposed?.startDateIso;
  const endIso = payload?.proposed?.endDateIso;
  if (!startIso || !endIso || state === "dismissed") return null;

  const isOrganizer =
    trip.organizerId === currentUser.userId ||
    trip.participants.some((p) => p.userId === currentUser.userId && p.role === "organizer");
  const preview = previewTripDateReschedule(trip, startIso, endIso);
  const currentRange =
    payload?.current?.startDateIso && payload?.current?.endDateIso
      ? formatIsoDateRangeLabel(payload.current.startDateIso, payload.current.endDateIso)
      : trip.dateRangeLabel;

  return (
    <div className="mt-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 p-3 flex flex-col gap-2 shadow-2xs">
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-bold text-on-surface">Reschedule trip dates</div>
          <div className="text-[11px] text-on-surface-variant">
            {currentRange} → <strong className="text-on-surface">{preview.dateRangeLabel}</strong>{" "}
            ({preview.dayCount} {preview.dayCount === 1 ? "day" : "days"})
          </div>
        </div>
      </div>

      {preview.movedToIdeasCount > 0 && (
        <p className="text-[11px] text-on-surface-variant">
          {preview.movedToIdeasCount}{" "}
          {preview.movedToIdeasCount === 1 ? "stop" : "stops"} on removed dates will move safely to
          Unscheduled Ideas.
        </p>
      )}

      <TripDatesActionFooter
        state={state}
        isOrganizer={isOrganizer}
        valid={preview.valid}
        dateRangeLabel={preview.dateRangeLabel}
        onApply={() => {
          updateTripDates(trip.slug, startIso, endIso);
          setState("applied");
        }}
        onDismiss={() => setState("dismissed")}
      />
    </div>
  );
}
