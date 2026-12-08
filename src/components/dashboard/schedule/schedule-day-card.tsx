"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  BedDouble,
  Check,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  TrainFront,
  X,
} from "lucide-react";
import {
  buildDayGoogleMapsUrl,
  canEditDayMeta,
  deriveLocalTimePeriod,
  parseLocalTimeMinutes,
  sortActivitiesByLocalTime,
  type DayAnchorItem,
} from "@/lib/schedule-planner";
import type { ItineraryActivity, ItineraryDay, ScheduleSlot } from "@/lib/types";
import { ScheduleActivityCard } from "./schedule-activity-card";

interface ScheduleDayCardProps {
  day: ItineraryDay;
  allDays: ItineraryDay[];
  anchors: DayAnchorItem[];
  currency: string;
  timezoneLabel?: string;
  currentUserId: string;
  isOrganizer: boolean;
  onBackToAllDays?: () => void;
  onAddStop: (dayNumber: number, presetTime?: string) => void;
  onEditStop: (dayNumber: number, activity: ItineraryActivity) => void;
  onRemoveStop: (dayNumber: number, activityId: string) => void;
  onMoveStop: (params: {
    fromDay: number;
    toDay: number;
    activityId: string;
    direction?: "up" | "down";
  }) => void;
  onToggleVote: (dayNumber: number, activityId: string) => void;
  onToggleLock: (dayNumber: number, activityId: string) => void;
  onUpdateDayMeta: (dayNumber: number, patch: { title?: string; locationTag?: string }) => void;
}

const PERIOD_SECTIONS: ReadonlyArray<{
  slot: ScheduleSlot;
  label: string;
}> = [
  { slot: "morning", label: "Morning · Before 12:00" },
  { slot: "afternoon", label: "Afternoon · 12:00–17:00" },
  { slot: "evening", label: "Evening · 17:00+" },
  { slot: "unscheduled", label: "Anytime" },
];

function DayCardHeader({
  day,
  isIdeasBacklog,
  allowMetaEdit,
  timezoneLabel,
  mapsUrl,
  onBackToAllDays,
  onAddStop,
  onUpdateDayMeta,
}: {
  day: ItineraryDay;
  isIdeasBacklog: boolean;
  allowMetaEdit: boolean;
  timezoneLabel?: string;
  mapsUrl: string | null;
  onBackToAllDays?: () => void;
  onAddStop: () => void;
  onUpdateDayMeta: (patch: { title?: string; locationTag?: string }) => void;
}) {
  const [editingMeta, setEditingMeta] = useState(false);
  const [titleDraft, setTitleDraft] = useState(day.title);
  const [locDraft, setLocDraft] = useState(day.locationTag);

  const handleSaveMeta = (e: FormEvent) => {
    e.preventDefault();
    onUpdateDayMeta({
      title: titleDraft.trim() || day.title,
      locationTag: locDraft.trim() || day.locationTag,
    });
    setEditingMeta(false);
  };

  return (
    <header className="px-4 sm:px-5 py-3.5 bg-surface-sandstone/45 border-b border-border-stone/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {onBackToAllDays && (
          <button
            type="button"
            onClick={onBackToAllDays}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-on-surface-variant hover:text-on-surface shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            All Days
          </button>
        )}

        <span
          className={`px-2.5 py-1 rounded-lg font-display text-xs font-bold tracking-wide shrink-0 ${
            isIdeasBacklog ? "bg-surface-container-highest text-on-surface" : "bg-primary text-white"
          }`}
        >
          {isIdeasBacklog ? "IDEAS" : `DAY ${day.day}`}
        </span>

        {editingMeta ? (
          <form onSubmit={handleSaveMeta} className="flex flex-wrap items-center gap-2 min-w-0">
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              aria-label="Day title"
              className="px-2.5 py-1 rounded-lg border border-border-stone bg-surface-container-lowest text-xs font-semibold text-on-surface"
            />
            <input
              type="text"
              value={locDraft}
              onChange={(e) => setLocDraft(e.target.value)}
              aria-label="Day location"
              className="px-2.5 py-1 rounded-lg border border-border-stone bg-surface-container-lowest text-xs text-on-surface-variant w-36"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-white text-xs font-semibold"
            >
              <Check className="w-3.5 h-3.5" /> Save
            </button>
            <button
              type="button"
              onClick={() => {
                setTitleDraft(day.title);
                setLocDraft(day.locationTag);
                setEditingMeta(false);
              }}
              aria-label="Cancel edit"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          </form>
        ) : (
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                {day.dateLabel}
              </span>
              {day.locationTag && !isIdeasBacklog && (
                <span className="inline-flex items-center gap-1 text-[11px] text-tertiary font-semibold">
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  {day.locationTag}
                </span>
              )}
              {!isIdeasBacklog && timezoneLabel && (
                <span className="text-[10px] text-on-surface-variant/80">· {timezoneLabel}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-sm sm:text-base font-bold text-on-surface truncate">
                {day.title}
              </h3>
              {allowMetaEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(day.title);
                    setLocDraft(day.locationTag);
                    setEditingMeta(true);
                  }}
                  aria-label={`Edit Day ${day.day} title`}
                  className="p-1 rounded text-on-surface-variant hover:text-primary"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-secondary hover:bg-surface-container-high transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            Day Route
          </a>
        )}
        <button
          type="button"
          onClick={onAddStop}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add Stop
        </button>
      </div>
    </header>
  );
}

function DayTimelineBody({
  day,
  renderActivity,
  onAddEmpty,
}: {
  day: ItineraryDay;
  renderActivity: (act: ItineraryActivity, canMoveUp: boolean, canMoveDown: boolean) => ReactNode;
  onAddEmpty: () => void;
}) {
  const ordered = sortActivitiesByLocalTime(day.activities);
  if (ordered.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-stone/75 px-4 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-on-surface-variant">
          No stops scheduled for Day {day.day} yet. Stops added with destination local time are
          grouped automatically into Morning, Afternoon, and Evening.
        </p>
        <button
          type="button"
          onClick={onAddEmpty}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-semibold shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add First Stop
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {PERIOD_SECTIONS.map((section) => {
        const items = ordered.filter((act) => deriveLocalTimePeriod(act.time) === section.slot);
        if (items.length === 0) return null;

        return (
          <div key={section.slot} className="flex flex-col gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
              {section.label}
            </span>
            <div className="flex flex-col gap-2">
              {items.map((act, idx) => {
                const curMins = parseLocalTimeMinutes(act.time);
                const prevSame =
                  idx > 0 && parseLocalTimeMinutes(items[idx - 1].time) === curMins;
                const nextSame =
                  idx < items.length - 1 && parseLocalTimeMinutes(items[idx + 1].time) === curMins;
                return renderActivity(act, prevSame, nextSame);
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ScheduleDayCard({
  day,
  allDays,
  anchors,
  currency,
  timezoneLabel,
  currentUserId,
  isOrganizer,
  onBackToAllDays,
  onAddStop,
  onEditStop,
  onRemoveStop,
  onMoveStop,
  onToggleVote,
  onToggleLock,
  onUpdateDayMeta,
}: ScheduleDayCardProps) {
  const isIdeasBacklog = day.day === 0;
  const allowMetaEdit = canEditDayMeta(isOrganizer) && !isIdeasBacklog;
  const mapsUrl = isIdeasBacklog ? null : buildDayGoogleMapsUrl(day);

  const renderActivity = (act: ItineraryActivity, canMoveUp: boolean, canMoveDown: boolean) => (
    <ScheduleActivityCard
      key={act.id}
      dayNumber={day.day}
      activity={act}
      days={allDays}
      currency={currency}
      currentUserId={currentUserId}
      isOrganizer={isOrganizer}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      onEdit={() => onEditStop(day.day, act)}
      onRemove={() => onRemoveStop(day.day, act.id)}
      onMoveDay={(toDay) => onMoveStop({ fromDay: day.day, toDay, activityId: act.id })}
      onReorder={(direction) =>
        onMoveStop({ fromDay: day.day, toDay: day.day, activityId: act.id, direction })
      }
      onToggleVote={() => onToggleVote(day.day, act.id)}
      onToggleLock={() => onToggleLock(day.day, act.id)}
    />
  );

  return (
    <section
      aria-label={isIdeasBacklog ? "Ideas Backlog" : `Day ${day.day} ${day.dateLabel}`}
      className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-2xs overflow-hidden"
    >
      <DayCardHeader
        day={day}
        isIdeasBacklog={isIdeasBacklog}
        allowMetaEdit={allowMetaEdit}
        timezoneLabel={timezoneLabel}
        mapsUrl={mapsUrl}
        onBackToAllDays={onBackToAllDays}
        onAddStop={() => onAddStop(day.day, isIdeasBacklog ? "" : "09:00")}
        onUpdateDayMeta={(patch) => onUpdateDayMeta(day.day, patch)}
      />

      <div className="p-4 sm:p-5 flex flex-col gap-4">
        {anchors.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {anchors.map((anchor) => (
              <div
                key={anchor.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-secondary-container/40 text-on-secondary-container text-xs font-medium"
              >
                {anchor.kind === "transport" ? (
                  <TrainFront className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <BedDouble className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="font-semibold">{anchor.label}</span>
                {anchor.detail && <span className="text-[11px] opacity-80">· {anchor.detail}</span>}
              </div>
            ))}
          </div>
        )}

        {isIdeasBacklog ? (
          day.activities.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-1">
              No unscheduled ideas yet. Drop restaurants, markets, or backup spots here before
              assigning them to a specific day.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {day.activities.map((act, idx) =>
                renderActivity(act, idx > 0, idx < day.activities.length - 1)
              )}
            </div>
          )
        ) : (
          <DayTimelineBody
            day={day}
            renderActivity={renderActivity}
            onAddEmpty={() => onAddStop(day.day, "09:00")}
          />
        )}
      </div>
    </section>
  );
}
