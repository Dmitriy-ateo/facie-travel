"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  BedDouble,
  Check,
  MapPin,
  Moon,
  Navigation,
  Pencil,
  Plus,
  Sun,
  Sunset,
  TrainFront,
  X,
} from "lucide-react";
import {
  buildDayGoogleMapsUrl,
  buildDayHourlyTimeline,
  canEditDayMeta,
  hasDistinctDayLocation,
  parseLocalTimeMinutes,
  type DayAnchorItem,
  type HourlyTimelineBucket,
} from "@/lib/schedule-planner";
import type { ItineraryActivity, ItineraryDay, TripParticipant } from "@/lib/types";
import { ScheduleActivityCard } from "./schedule-activity-card";

interface ScheduleDayCardProps {
  day: ItineraryDay;
  allDays: ItineraryDay[];
  anchors: DayAnchorItem[];
  currency: string;
  timezoneLabel?: string;
  participants?: TripParticipant[];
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

const PERIOD_META: Record<
  HourlyTimelineBucket["period"],
  { key: "periodMorning" | "periodAfternoon" | "periodEvening"; icon: typeof Sun }
> = {
  morning: { key: "periodMorning", icon: Sun },
  afternoon: { key: "periodAfternoon", icon: Sunset },
  evening: { key: "periodEvening", icon: Moon },
};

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
  const t = useTranslations("schedule");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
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
    <header className="px-4 sm:px-5 py-3.5 rounded-t-2xl bg-surface-container-lowest border-b border-border-stone/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {onBackToAllDays && (
          <button
            type="button"
            onClick={onBackToAllDays}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-on-surface-variant hover:text-on-surface shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            {tNav("overview")}
          </button>
        )}

        <span
          className={`px-2.5 py-1 rounded-lg font-display text-xs font-bold tracking-wide shrink-0 ${
            isIdeasBacklog ? "bg-surface-container-highest text-on-surface" : "bg-primary text-white"
          }`}
        >
          {isIdeasBacklog ? t("ideasBadge") : t("dayBadge", { day: day.day })}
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
              <Check className="w-3.5 h-3.5" /> {tCommon("save")}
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
              <X className="w-3.5 h-3.5" /> {tCommon("cancel")}
            </button>
          </form>
        ) : (
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                {isIdeasBacklog ? t("flexibleBacklog") : day.dateLabel}
              </span>
              {!isIdeasBacklog && hasDistinctDayLocation(day) && (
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
                {isIdeasBacklog ? t("unscheduledIdeas") : day.title}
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
            {t("dayRoute")}
          </a>
        )}
        <button
          type="button"
          onClick={onAddStop}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          {t("addStop")}
        </button>
      </div>
    </header>
  );
}

function PeriodDividerRow({
  period,
  showConnector,
}: {
  period: HourlyTimelineBucket["period"];
  showConnector: boolean;
}) {
  const t = useTranslations("schedule");
  const { key, icon: Icon } = PERIOD_META[period];
  return (
    <div className="flex items-stretch gap-2 sm:gap-3">
      <span className="w-12 sm:w-14 shrink-0" aria-hidden="true" />
      <div className="w-3.5 shrink-0 flex justify-center">
        {showConnector && <span aria-hidden="true" className="w-0.5 bg-border-stone/60" />}
      </div>
      <div className="flex-1 min-w-0 flex items-center gap-2 pt-2 pb-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-sandstone/75 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant shrink-0">
          <Icon className="w-3 h-3 text-primary" aria-hidden="true" />
          {t(key)}
        </span>
        <span className="h-px flex-1 bg-border-stone/45" aria-hidden="true" />
      </div>
    </div>
  );
}

function DayHourlyRow({
  bucket,
  isLast,
  renderActivity,
  onAddAtHour,
}: {
  bucket: HourlyTimelineBucket;
  isLast: boolean;
  renderActivity: (act: ItineraryActivity, canMoveUp: boolean, canMoveDown: boolean) => ReactNode;
  onAddAtHour: (hourLabel: string) => void;
}) {
  const t = useTranslations("schedule");
  const hasStops = bucket.activities.length > 0;
  return (
    <div className="flex items-stretch gap-2 sm:gap-3">
      {/* Left hourly clock column */}
      <div className="w-12 sm:w-14 shrink-0 pt-2 text-right">
        <span
          className={`font-mono text-xs tabular-nums ${
            hasStops ? "font-bold text-primary" : "font-medium text-on-surface-variant/75"
          }`}
        >
          {bucket.label}
        </span>
      </div>

      {/* Vertical timeline spine + node */}
      <div className="flex flex-col items-center shrink-0 w-3.5 pt-2.5">
        <span
          aria-hidden="true"
          className={`rounded-full transition-colors ${
            hasStops
              ? "w-2.5 h-2.5 bg-primary ring-4 ring-primary/15"
              : "w-1.5 h-1.5 bg-border-stone mt-0.5"
          }`}
        />
        {!isLast && <span aria-hidden="true" className="w-0.5 flex-1 min-h-4 bg-border-stone/60 mt-1" />}
      </div>

      {/* Hour content lane */}
      <div className={`flex-1 min-w-0 ${hasStops ? "pb-3" : "pb-1"}`}>
        {hasStops ? (
          <div className="flex flex-col gap-2">
            {bucket.activities.map((act, idx) => {
              const curMins = parseLocalTimeMinutes(act.time);
              const prevSame =
                idx > 0 && parseLocalTimeMinutes(bucket.activities[idx - 1].time) === curMins;
              const nextSame =
                idx < bucket.activities.length - 1 &&
                parseLocalTimeMinutes(bucket.activities[idx + 1].time) === curMins;
              return renderActivity(act, prevSame, nextSame);
            })}
            <button
              type="button"
              onClick={() => onAddAtHour(bucket.label)}
              className="self-start inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold text-on-surface-variant hover:text-primary hover:bg-primary/10 transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              {t("addAnotherAt", { time: bucket.label })}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAddAtHour(bucket.label)}
            aria-label={`Add stop at ${bucket.label}`}
            className="w-full flex items-center gap-3 px-2.5 py-1.5 rounded-xl border border-transparent hover:border-dashed hover:border-primary/45 hover:bg-primary/5 text-left transition-all group"
          >
            <span
              aria-hidden="true"
              className="h-px flex-1 bg-border-stone/35 group-hover:bg-primary/30 transition-colors"
            />
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-on-surface-variant/60 group-hover:text-primary shrink-0 transition-colors">
              <Plus className="w-3 h-3 opacity-70 group-hover:opacity-100" aria-hidden="true" />
              {bucket.label}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

function DayHourlyTimeline({
  day,
  renderActivity,
  onAddAtHour,
}: {
  day: ItineraryDay;
  renderActivity: (act: ItineraryActivity, canMoveUp: boolean, canMoveDown: boolean) => ReactNode;
  onAddAtHour: (hourLabel: string) => void;
}) {
  const t = useTranslations("schedule");
  const { hours, anytime } = buildDayHourlyTimeline(day);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        {hours.map((bucket, idx) => {
          const showPeriodHeader = idx === 0 || hours[idx - 1].period !== bucket.period;
          return (
            <div key={bucket.hour}>
              {showPeriodHeader && (
                <PeriodDividerRow period={bucket.period} showConnector={idx > 0} />
              )}
              <DayHourlyRow
                bucket={bucket}
                isLast={idx === hours.length - 1}
                renderActivity={renderActivity}
                onAddAtHour={onAddAtHour}
              />
            </div>
          );
        })}
      </div>

      {anytime.length > 0 ? (
        <div className="rounded-xl bg-surface-sandstone/35 p-3.5 ring-1 ring-border-stone/60 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
              {t("anytimeFlexible", { count: anytime.length })}
            </span>
            <button
              type="button"
              onClick={() => onAddAtHour("")}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              {t("addFlexible")}
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {anytime.map((act, idx) =>
              renderActivity(act, idx > 0, idx < anytime.length - 1)
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border-stone/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-surface-sandstone/20">
          <span className="text-xs text-on-surface-variant">
            {t("noFlexibleStops")}
          </span>
          <button
            type="button"
            onClick={() => onAddAtHour("")}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline shrink-0"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            {t("addFlexible")}
          </button>
        </div>
      )}
    </div>
  );
}

export function ScheduleDayCard({
  day,
  allDays,
  anchors,
  currency,
  timezoneLabel,
  participants = [],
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
  const t = useTranslations("schedule");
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
      participants={participants}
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
      className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-2xs"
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
              {t("noIdeasYet")}
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {day.activities.map((act, idx) =>
                renderActivity(act, idx > 0, idx < day.activities.length - 1)
              )}
            </div>
          )
        ) : (
          <DayHourlyTimeline
            day={day}
            renderActivity={renderActivity}
            onAddAtHour={(hourLabel) => onAddStop(day.day, hourLabel)}
          />
        )}
      </div>
    </section>
  );
}
