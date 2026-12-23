"use client";

import { CalendarDays, Check, Clock, Sparkles, Users } from "lucide-react";
import type { TravelWindow } from "@/lib/types";

interface CalendarWindowPickerProps {
  mode: "organizer" | "invitee";
  monthLabel?: string;
  showTimezone?: boolean;
  windows: TravelWindow[];
  selectedDays: number[];
  disabled?: boolean;
  onToggleDay: (day: number) => void;
  onToggleWindow?: (windowId: string) => void;
  overlapSummary?: string;
}

const WEEKDAYS = [
  { label: "Mon", weekend: false },
  { label: "Tue", weekend: false },
  { label: "Wed", weekend: false },
  { label: "Thu", weekend: false },
  { label: "Fri", weekend: false },
  { label: "Sat", weekend: true },
  { label: "Sun", weekend: true },
];

function parseMonthMeta(windows: TravelWindow[]) {
  const firstStart = windows[0]?.start;
  if (!firstStart) {
    return { year: 2026, monthIndex: 9, daysInMonth: 31, monthTitle: "October 2026", tz: "CET" };
  }
  const [y, m] = firstStart.split("-").map(Number);
  if (!y || !m) {
    return { year: 2026, monthIndex: 9, daysInMonth: 31, monthTitle: "October 2026", tz: "CET" };
  }
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthTitle = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
  const tz = windows[0]?.timezone || "CET";
  return { year: y, monthIndex: m - 1, daysInMonth, monthTitle, tz };
}

function getWindowDayRange(
  win: TravelWindow | undefined,
  year: number,
  monthIndex: number,
  daysInMonth: number
) {
  if (!win) return null;
  const [sy, sm, sd] = win.start.split("-").map(Number);
  const [ey, em, ed] = win.end.split("-").map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return null;

  const winStart = Date.UTC(sy, sm - 1, sd);
  const winEnd = Date.UTC(ey, em - 1, ed);
  const monthStart = Date.UTC(year, monthIndex, 1);
  const monthEnd = Date.UTC(year, monthIndex, daysInMonth);
  if (winEnd < monthStart || winStart > monthEnd) return null;

  const startDay = sy === year && sm - 1 === monthIndex ? sd : 1;
  const endDay = ey === year && em - 1 === monthIndex ? ed : daysInMonth;
  return { startDay, endDay };
}

function getDayCellClasses(args: {
  isSelected: boolean;
  isRangeStart: boolean;
  isRangeEnd: boolean;
  col: number;
  isWeekend: boolean;
  inW1: boolean;
  inW2: boolean;
}): string {
  const { isSelected, isRangeStart, isRangeEnd, col, isWeekend, inW1, inW2 } = args;
  if (isSelected) {
    if (isRangeStart && isRangeEnd) {
      return "rounded-xl bg-secondary text-white font-bold shadow-xs";
    }
    if (isRangeStart) {
      return `${col === 6 ? "rounded-xl" : "rounded-l-xl rounded-r-none"} bg-secondary text-white font-bold shadow-xs`;
    }
    if (isRangeEnd) {
      return `${col === 0 ? "rounded-xl" : "rounded-r-xl rounded-l-none"} bg-secondary text-white font-bold shadow-xs`;
    }
    const edgeRounding = col === 0 ? "rounded-l-xl" : col === 6 ? "rounded-r-xl" : "rounded-none";
    return `${edgeRounding} bg-secondary/15 text-on-secondary-fixed font-semibold hover:bg-secondary/25`;
  }

  if (inW1) {
    return "rounded-xl bg-secondary-container/45 text-on-secondary-container font-semibold hover:bg-secondary-container/75";
  }
  if (inW2) {
    return "rounded-xl bg-primary-fixed/55 text-on-primary-fixed font-medium hover:bg-primary-fixed";
  }
  return isWeekend
    ? "rounded-xl bg-surface-sandstone/40 text-on-surface-variant hover:bg-surface-sandstone/80"
    : "rounded-xl bg-transparent text-on-surface hover:bg-surface-container-low";
}

export function CalendarWindowPicker({
  mode,
  monthLabel,
  showTimezone,
  windows,
  selectedDays,
  disabled,
  onToggleDay,
  onToggleWindow,
  overlapSummary,
}: CalendarWindowPickerProps) {
  const meta = parseMonthMeta(windows);
  const days = Array.from({ length: meta.daysInMonth }, (_, i) => i + 1);
  const selectedSet = new Set(selectedDays);
  const firstWeekdayOffset =
    (new Date(Date.UTC(meta.year, meta.monthIndex, 1)).getUTCDay() + 6) % 7;
  const range1 = getWindowDayRange(windows[0], meta.year, meta.monthIndex, meta.daysInMonth);
  const range2 = getWindowDayRange(windows[1], meta.year, meta.monthIndex, meta.daysInMonth);

  const isInRange = (day: number, range: { startDay: number; endDay: number } | null) =>
    Boolean(range && day >= range.startDay && day <= range.endDay);

  const lockedCount = windows.filter((w) => w.locked).length;
  const distinctTimezones = new Set(windows.map((w) => w.timezone).filter(Boolean));
  const showSingleTimezone =
    showTimezone ?? (mode === "invitee" || distinctTimezones.size === 1);
  const nightsCount = Math.max(0, selectedDays.length - 1);
  const shortMonth = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(meta.year, meta.monthIndex, 1)));
  const sortedDays = [...selectedDays].sort((a, b) => a - b);
  const isContiguous =
    sortedDays.length >= 2 &&
    sortedDays.every((d, i) => i === 0 || d === sortedDays[i - 1] + 1);
  const selectionBadgeLabel =
    sortedDays.length === 0
      ? "No dates selected"
      : isContiguous
        ? `${shortMonth} ${sortedDays[0]}–${sortedDays[sortedDays.length - 1]} · ${nightsCount} ${nightsCount === 1 ? "night" : "nights"}`
        : `${sortedDays.length} ${sortedDays.length === 1 ? "day" : "days"} selected`;

  return (
    <div className="space-y-4">
      {/* Calendar Card */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 ring-1 ring-border-stone/70 shadow-xs">
        <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-surface-container flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center shrink-0">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-on-surface leading-tight">
                {monthLabel || meta.monthTitle}
              </h3>
              <p className="text-[11px] text-on-surface-variant flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>
                  {showSingleTimezone && meta.tz && !(monthLabel && monthLabel.includes(meta.tz))
                    ? `${meta.tz} · Tap any dates to customize`
                    : "Tap any dates to customize"}
                </span>
              </p>
            </div>
          </div>

          <span className="px-3 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-xs font-bold tabular-nums">
            {selectionBadgeLabel}
          </span>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold mb-2">
          {WEEKDAYS.map((d) => (
            <span
              key={d.label}
              className={d.weekend ? "text-primary/80" : "text-on-surface-variant/80"}
            >
              {d.label}
            </span>
          ))}
        </div>

        {/* Connected date grid */}
        <div className="grid grid-cols-7 gap-y-1.5 text-center text-xs sm:text-[13px]">
          {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
            <span key={`pad-${idx}`} aria-hidden="true" />
          ))}
          {days.map((day) => {
            const col = (firstWeekdayOffset + day - 1) % 7;
            const isWeekend = col >= 5;
            const isSelected = selectedSet.has(day);
            const isRangeStart = isSelected && !selectedSet.has(day - 1);
            const isRangeEnd = isSelected && !selectedSet.has(day + 1);
            const cellClasses = getDayCellClasses({
              isSelected,
              isRangeStart,
              isRangeEnd,
              col,
              isWeekend,
              inW1: isInRange(day, range1),
              inW2: isInRange(day, range2),
            });

            return (
              <button
                key={day}
                type="button"
                disabled={disabled}
                onClick={() => onToggleDay(day)}
                aria-label={`${meta.monthTitle} ${day}`}
                aria-pressed={isSelected}
                className={`h-9 sm:h-10 transition-all tabular-nums disabled:cursor-default ${cellClasses}`}
              >
                {day}
              </button>
            );
          })}
        </div>

        {/* Quiet legend */}
        <div className="mt-3.5 pt-3 border-t border-surface-container flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
              Selected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-surface-sandstone border border-border-stone" />
              Weekend
            </span>
          </div>
          <span className="font-semibold text-secondary flex items-center gap-1">
            {mode === "invitee" ? (
              <>
                <Users className="w-3.5 h-3.5" />
                <span>{overlapSummary || "Group overlap synced"}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {lockedCount} {lockedCount === 1 ? "window" : "windows"} locked
                </span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Quick-toggle candidate travel windows */}
      {windows.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-on-surface-variant">
              Suggested travel windows (tap to toggle):
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {windows.map((win) => (
              <button
                key={win.id}
                type="button"
                disabled={disabled}
                onClick={() => onToggleWindow?.(win.id)}
                aria-pressed={win.locked}
                className={`group flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left transition-all disabled:cursor-default ${
                  win.locked
                    ? "bg-secondary text-white shadow-sm ring-1 ring-secondary"
                    : "bg-surface-container-lowest text-on-surface ring-1 ring-border-stone/70 hover:ring-secondary/50 hover:bg-surface-container-low/60"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-[13px] font-bold truncate">{win.label}</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      win.locked ? "text-white/85" : "text-on-surface-variant"
                    }`}
                  >
                    {mode === "invitee"
                      ? win.locked
                        ? "Works for you"
                        : "Tap if these dates work"
                      : win.locked
                        ? "Included in group date poll"
                        : "Tap to include this window"}
                  </div>
                </div>
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    win.locked
                      ? "bg-white text-secondary"
                      : "bg-surface-container text-on-surface-variant group-hover:bg-secondary/15 group-hover:text-secondary"
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
