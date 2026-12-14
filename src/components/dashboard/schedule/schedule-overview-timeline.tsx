"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BedDouble,
  ChevronDown,
  Lightbulb,
  Lock,
  MapPin,
  Plus,
  TrainFront,
} from "lucide-react";
import {
  hasDistinctDayLocation,
  sortActivitiesByLocalTime,
  type DayAnchorItem,
} from "@/lib/schedule-planner";
import type { ItineraryActivity, ItineraryDay } from "@/lib/types";

interface ScheduleOverviewTimelineProps {
  days: ItineraryDay[];
  anchorsByDay: Map<number, DayAnchorItem[]>;
  ideas?: ItineraryActivity[];
  onSelectDay: (dayNumber: number) => void;
  onAddStop: (dayNumber: number) => void;
  onQuickAssignIdea?: (activityId: string, toDay: number) => void;
}

function InlineIdeaPicker({
  dayNumber,
  ideas,
  onPick,
}: {
  dayNumber: number;
  ideas: ItineraryActivity[];
  onPick: (activityId: string, toDay: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  if (ideas.length === 0) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors"
      >
        <Lightbulb className="w-3 h-3 text-primary" aria-hidden="true" />
        <span>Pick idea ({ideas.length})</span>
        <ChevronDown className="w-3 h-3 opacity-70" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-64 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-lg p-1.5 z-30 flex flex-col gap-0.5">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            Schedule onto Day {dayNumber}
          </div>
          {ideas.slice(0, 6).map((idea) => (
            <button
              key={idea.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPick(idea.id, dayNumber);
                setOpen(false);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 transition-colors flex flex-col"
            >
              <span className="text-xs font-semibold text-on-surface truncate">{idea.title}</span>
              {idea.location && (
                <span className="text-[10px] text-on-surface-variant truncate">{idea.location}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OverviewStopPreviewRow({
  activity,
  onClick,
}: {
  activity: ItineraryActivity;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-surface-sandstone/55 transition-colors group"
    >
      <span className="w-12 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-primary">
        {activity.time || "Flex"}
      </span>
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          activity.status === "locked" ? "bg-secondary" : "bg-primary/65"
        }`}
        aria-hidden="true"
      />
      <span className="text-xs font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
        {activity.title}
      </span>
      {activity.status === "locked" && (
        <Lock className="w-3 h-3 text-secondary shrink-0" aria-label="Confirmed stop" />
      )}
      {activity.location && (
        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-on-surface-variant truncate ml-auto max-w-[38%]">
          <MapPin className="w-3 h-3 shrink-0 opacity-65" aria-hidden="true" />
          <span className="truncate">{activity.location}</span>
        </span>
      )}
    </button>
  );
}

function OverviewTimelineRow({
  day,
  anchors,
  ideas,
  isLast,
  onSelectDay,
  onAddStop,
  onQuickAssignIdea,
}: {
  day: ItineraryDay;
  anchors: DayAnchorItem[];
  ideas: ItineraryActivity[];
  isLast: boolean;
  onSelectDay: (dayNumber: number) => void;
  onAddStop: (dayNumber: number) => void;
  onQuickAssignIdea?: (activityId: string, toDay: number) => void;
}) {
  const sorted = sortActivitiesByLocalTime(day.activities);
  const preview = sorted.slice(0, 5);
  const remainingCount = sorted.length - preview.length;
  const hasContent = sorted.length > 0 || anchors.length > 0;

  return (
    <div className="relative flex gap-3 sm:gap-4">
      {/* Left vertical milestone rail */}
      <div className="flex flex-col items-center shrink-0 w-9 sm:w-10 pt-2.5">
        <button
          type="button"
          onClick={() => onSelectDay(day.day)}
          aria-label={`Open Day ${day.day} hourly timeline`}
          className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center font-display text-xs font-bold transition-transform hover:scale-105 ${
            hasContent
              ? "bg-primary text-white ring-4 ring-primary/15 shadow-xs"
              : "bg-surface-container-lowest text-on-surface-variant ring-1 ring-border-stone hover:ring-primary/50 hover:text-primary"
          }`}
        >
          D{day.day}
        </button>
        {!isLast && (
          <div
            aria-hidden="true"
            className="w-px flex-1 min-h-4 bg-border-stone/75 mt-1.5"
          />
        )}
      </div>

      {/* Compact single-row card for open days vs. full editorial card for populated days */}
      {!hasContent ? (
        <article className="flex-1 min-w-0 mb-2.5 rounded-2xl bg-surface-container-lowest/80 ring-1 ring-border-stone/55 hover:ring-primary/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 transition-all">
          <button
            type="button"
            onClick={() => onSelectDay(day.day)}
            className="text-left min-w-0 flex-1 group"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Day {day.day} · {day.dateLabel}
              </span>
              <span className="text-[11px] text-on-surface-variant/75">· Open day</span>
            </div>
            <h3 className="font-display text-sm font-semibold text-on-surface/85 group-hover:text-primary transition-colors truncate mt-0.5">
              {day.title}
            </h3>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {onQuickAssignIdea && (
              <InlineIdeaPicker
                dayNumber={day.day}
                ideas={ideas}
                onPick={onQuickAssignIdea}
              />
            )}
            <button
              type="button"
              onClick={() => onAddStop(day.day)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-primary hover:bg-primary/10 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add stop
            </button>
          </div>
        </article>
      ) : (
        <article className="flex-1 min-w-0 mb-3.5 rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 hover:ring-primary/40 shadow-2xs transition-all">
          <div className="px-4 py-3 border-b border-border-stone/45 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectDay(day.day)}
              className="text-left min-w-0 flex-1 group"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Day {day.day}
                </span>
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  · {day.dateLabel}
                </span>
                {hasDistinctDayLocation(day) && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-tertiary">
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {day.locationTag}
                  </span>
                )}
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-on-surface group-hover:text-primary transition-colors truncate mt-0.5">
                {day.title}
              </h3>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onAddStop(day.day)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Stop
              </button>
              <button
                type="button"
                onClick={() => onSelectDay(day.day)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors"
              >
                <span>Hours</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="px-4 py-3 flex flex-col gap-2">
            {anchors.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {anchors.map((a) => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary-container/35 text-on-secondary-container text-[11px] font-medium"
                  >
                    {a.kind === "transport" ? (
                      <TrainFront className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <BedDouble className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-semibold">{a.label}</span>
                    {a.detail && <span className="opacity-80 truncate max-w-[220px]">· {a.detail}</span>}
                  </span>
                ))}
              </div>
            )}

            {preview.length > 0 && (
              <div className="flex flex-col gap-0.5">
                {preview.map((act) => (
                  <OverviewStopPreviewRow
                    key={act.id}
                    activity={act}
                    onClick={() => onSelectDay(day.day)}
                  />
                ))}
                {remainingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(day.day)}
                    className="text-left text-[11px] font-semibold text-primary hover:underline px-2.5 pt-1"
                  >
                    +{remainingCount} more {remainingCount === 1 ? "stop" : "stops"} in Day {day.day}{" "}
                    timeline →
                  </button>
                )}
              </div>
            )}
          </div>
        </article>
      )}
    </div>
  );
}

export function ScheduleOverviewTimeline({
  days,
  anchorsByDay,
  ideas = [],
  onSelectDay,
  onAddStop,
  onQuickAssignIdea,
}: ScheduleOverviewTimelineProps) {
  if (days.length === 0) return null;
  return (
    <section aria-label="Trip days vertical timeline" className="flex flex-col">
      {days.map((day, idx) => (
        <OverviewTimelineRow
          key={day.day}
          day={day}
          anchors={anchorsByDay.get(day.day) ?? []}
          ideas={ideas}
          isLast={idx === days.length - 1}
          onSelectDay={onSelectDay}
          onAddStop={onAddStop}
          onQuickAssignIdea={onQuickAssignIdea}
        />
      ))}
    </section>
  );
}
