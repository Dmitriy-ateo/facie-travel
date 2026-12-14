"use client";

import { useState } from "react";
import { CalendarDays, Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const tChat = useTranslations("chat");
  const tCommon = useTranslations("common");
  if (state === "applied") {
    return (
      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-secondary">
        <Check className="w-3.5 h-3.5" aria-hidden="true" />
        {tChat("datesUpdatedTo", { range: dateRangeLabel })}
      </div>
    );
  }
  if (!isOrganizer) {
    return (
      <p className="text-[11px] text-on-surface-variant">
        {tChat("onlyOrganizerReschedule")}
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
        {tChat("applyDates")}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
        {tCommon("dismiss")}
      </button>
    </div>
  );
}

function parseTripDatesPayload(
  rawPayload: Record<string, unknown> | undefined,
  trip: TripRoom
): { startIso: string; endIso: string; currentRange: string; alreadyApplied: boolean } | null {
  const payload = rawPayload as TripDatesActionPayload | undefined;
  const proposed = payload?.proposed;
  if (!proposed?.startDateIso || !proposed.endDateIso) return null;

  const cur = payload?.current;
  const currentRange =
    cur?.startDateIso && cur.endDateIso
      ? formatIsoDateRangeLabel(cur.startDateIso, cur.endDateIso)
      : trip.dateRangeLabel;
  const activeWindow = trip.candidateWindows.find((w) => w.locked) ?? trip.candidateWindows[0];
  const alreadyApplied =
    activeWindow?.start === proposed.startDateIso && activeWindow?.end === proposed.endDateIso;

  return {
    startIso: proposed.startDateIso,
    endIso: proposed.endDateIso,
    currentRange,
    alreadyApplied,
  };
}

export function TripDatesActionCard({
  trip,
  isOrganizer,
  rawPayload,
}: {
  trip: TripRoom;
  isOrganizer: boolean;
  rawPayload: Record<string, unknown> | undefined;
}) {
  const tChat = useTranslations("chat");
  const { updateTripDates } = useFacieStore();
  const [state, setState] = useState<"idle" | "applied" | "dismissed">("idle");

  const parsed = parseTripDatesPayload(rawPayload, trip);
  if (!parsed || state === "dismissed") return null;

  const effectiveState = parsed.alreadyApplied ? "applied" : state;
  const preview = previewTripDateReschedule(trip, parsed.startIso, parsed.endIso);

  return (
    <div className="mt-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 p-3 flex flex-col gap-2 shadow-2xs">
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-bold text-on-surface">{tChat("rescheduleTitle")}</div>
          <div className="text-[11px] text-on-surface-variant">
            {parsed.currentRange} →{" "}
            <strong className="text-on-surface">{preview.dateRangeLabel}</strong> (
            {preview.dayCount} {preview.dayCount === 1 ? "day" : "days"})
          </div>
        </div>
      </div>

      {effectiveState === "idle" && preview.movedToIdeasCount > 0 && (
        <p className="text-[11px] text-on-surface-variant">
          {preview.movedToIdeasCount}{" "}
          {preview.movedToIdeasCount === 1 ? "stop" : "stops"} on removed dates will move safely to
          Unscheduled Ideas.
        </p>
      )}

      <TripDatesActionFooter
        state={effectiveState}
        isOrganizer={isOrganizer}
        valid={preview.valid}
        dateRangeLabel={preview.dateRangeLabel}
        onApply={() => {
          updateTripDates(trip.slug, parsed.startIso, parsed.endIso);
          setState("applied");
        }}
        onDismiss={() => setState("dismissed")}
      />
    </div>
  );
}
