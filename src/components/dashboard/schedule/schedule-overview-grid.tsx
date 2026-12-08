"use client";

import { ArrowRight, BedDouble, Lock, MapPin, Plus, TrainFront } from "lucide-react";
import { sortActivitiesByLocalTime, type DayAnchorItem } from "@/lib/schedule-planner";
import type { ItineraryDay } from "@/lib/types";

interface ScheduleOverviewGridProps {
  days: ItineraryDay[];
  anchorsByDay: Map<number, DayAnchorItem[]>;
  onSelectDay: (dayNumber: number) => void;
  onAddStop: (dayNumber: number) => void;
}

export function ScheduleOverviewGrid({
  days,
  anchorsByDay,
  onSelectDay,
  onAddStop,
}: ScheduleOverviewGridProps) {
  return (
    <section aria-label="Trip Days Overview" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      {days.map((day) => {
        const anchors = anchorsByDay.get(day.day) ?? [];
        const sortedStops = sortActivitiesByLocalTime(day.activities);
        const previewStops = sortedStops.slice(0, 4);
        const remainingCount = sortedStops.length - previewStops.length;

        return (
          <article
            key={day.day}
            className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-2xs p-4 flex flex-col justify-between gap-3 hover:ring-primary/40 transition-all"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-primary text-white font-display text-[11px] font-bold tracking-wide shrink-0">
                    DAY {day.day}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-on-surface-variant block">
                      {day.dateLabel}
                    </span>
                    <h3 className="font-display text-sm font-bold text-on-surface truncate">
                      {day.title}
                    </h3>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-sandstone text-[11px] font-semibold text-on-surface shrink-0 tabular-nums">
                  {sortedStops.length} {sortedStops.length === 1 ? "stop" : "stops"}
                </span>
              </div>

              {day.locationTag && (
                <p className="inline-flex items-center gap-1 text-[11px] font-medium text-tertiary">
                  <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{day.locationTag}</span>
                </p>
              )}

              {anchors.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {anchors.slice(0, 2).map((anchor) => (
                    <span
                      key={anchor.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-secondary-container/40 text-on-secondary-container text-[10px] font-semibold max-w-full"
                    >
                      {anchor.kind === "transport" ? (
                        <TrainFront className="w-3 h-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <BedDouble className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{anchor.label}</span>
                    </span>
                  ))}
                </div>
              )}

              {previewStops.length === 0 ? (
                <p className="text-xs text-on-surface-variant/80 py-1">
                  Open day — no stops added yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {previewStops.map((stop) => (
                    <li
                      key={stop.id}
                      className="flex items-center justify-between gap-2 text-xs bg-surface-container-low/65 rounded-xl px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-semibold text-primary tabular-nums shrink-0">
                          {stop.time}
                        </span>
                        <span className="text-on-surface font-medium truncate">{stop.title}</span>
                      </div>
                      {stop.status === "locked" && (
                        <Lock
                          className="w-3 h-3 text-secondary shrink-0"
                          aria-label="Locked"
                        />
                      )}
                    </li>
                  ))}
                  {remainingCount > 0 && (
                    <li className="text-[11px] font-semibold text-primary pl-1">
                      +{remainingCount} more {remainingCount === 1 ? "stop" : "stops"}
                    </li>
                  )}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-stone/50">
              <button
                type="button"
                onClick={() => onAddStop(day.day)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Stop
              </button>
              <button
                type="button"
                onClick={() => onSelectDay(day.day)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-sandstone/75 hover:bg-surface-sandstone text-xs font-semibold text-on-surface transition-colors"
              >
                Open Day
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
