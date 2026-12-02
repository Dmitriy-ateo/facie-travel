"use client";

import { CalendarDays, Check, Users } from "lucide-react";
import type { TravelWindow } from "@/lib/types";

interface CalendarWindowPickerProps {
  mode: "organizer" | "invitee";
  monthLabel?: string;
  windows: TravelWindow[];
  selectedDays: number[];
  disabled?: boolean;
  onToggleDay: (day: number) => void;
  onToggleWindow?: (windowId: string) => void;
  overlapSummary?: string;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function parseMonthMeta(windows: TravelWindow[]) {
  const firstStart = windows[0]?.start;
  if (!firstStart) {
    return { year: 2026, monthIndex: 9, daysInMonth: 31, label: "October 2026 (CET)" };
  }
  const [y, m] = firstStart.split("-").map(Number);
  if (!y || !m) {
    return { year: 2026, monthIndex: 9, daysInMonth: 31, label: "October 2026 (CET)" };
  }
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const monthName = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
  const tz = windows[0]?.timezone || "CET";
  return { year: y, monthIndex: m - 1, daysInMonth, label: `${monthName} (${tz})` };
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

export function CalendarWindowPicker({
  mode,
  monthLabel,
  windows,
  selectedDays,
  disabled,
  onToggleDay,
  onToggleWindow,
  overlapSummary,
}: CalendarWindowPickerProps) {
  const meta = parseMonthMeta(windows);
  const days = Array.from({ length: meta.daysInMonth }, (_, i) => i + 1);
  const firstWeekdayOffset =
    (new Date(Date.UTC(meta.year, meta.monthIndex, 1)).getUTCDay() + 6) % 7;
  const range1 = getWindowDayRange(windows[0], meta.year, meta.monthIndex, meta.daysInMonth);
  const range2 = getWindowDayRange(windows[1], meta.year, meta.monthIndex, meta.daysInMonth);

  const isInRange = (day: number, range: { startDay: number; endDay: number } | null) =>
    Boolean(range && day >= range.startDay && day <= range.endDay);

  return (
    <div className="bg-surface-container-lowest rounded-xl p-3.5 border border-border-stone/80">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-surface-container flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-[18px] h-[18px] text-secondary" />
          <span className="text-[13px] font-semibold text-on-surface">
            {monthLabel || meta.label}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-secondary">
          {selectedDays.length > 0
            ? `${selectedDays.length} ${selectedDays.length === 1 ? "day" : "days"} selected`
            : "Tap dates or windows to select"}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold mb-2 text-on-surface-variant">
        {WEEKDAYS.map((d, idx) => (
          <span key={idx}>{d}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
        {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
          <span key={`pad-${idx}`} aria-hidden="true" />
        ))}
        {days.map((day) => {
          const isSelected = selectedDays.includes(day);
          const inW1 = isInRange(day, range1);
          const inW2 = isInRange(day, range2);

          let cellStyle = "bg-transparent text-on-surface hover:bg-surface-container-low";
          if (isSelected) {
            cellStyle =
              "bg-secondary text-white font-bold ring-2 ring-secondary/40 shadow-xs";
          } else if (inW1) {
            cellStyle =
              mode === "organizer"
                ? "bg-secondary-container/60 text-on-secondary-container font-semibold hover:bg-secondary-container"
                : "bg-secondary/20 text-on-surface font-medium hover:bg-secondary/35";
          } else if (inW2) {
            cellStyle =
              "bg-primary-fixed/70 text-on-primary-fixed font-medium hover:bg-primary-fixed";
          }

          return (
            <button
              key={day}
              type="button"
              disabled={disabled}
              onClick={() => onToggleDay(day)}
              aria-pressed={isSelected}
              className={`p-1.5 rounded-lg transition-all tabular-nums disabled:cursor-default ${cellStyle}`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-2.5 border-t border-surface-container flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {windows.map((win) => (
            <button
              key={win.id}
              type="button"
              disabled={disabled}
              onClick={() => onToggleWindow?.(win.id)}
              aria-pressed={win.locked}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors disabled:cursor-default ${
                win.locked
                  ? "bg-secondary text-white"
                  : "bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed-dim/60"
              }`}
            >
              {win.locked ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-primary-container" />
              )}
              <span>{win.label}</span>
            </button>
          ))}
        </div>

        <span className="text-[11px] text-secondary font-semibold flex items-center gap-1">
          {mode === "invitee" ? (
            <>
              <Users className="w-3.5 h-3.5" />
              <span>{overlapSummary || "Group overlap synced"}</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>{windows.filter((w) => w.locked).length} locked</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}
