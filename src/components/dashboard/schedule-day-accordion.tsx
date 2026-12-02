"use client";

import { ChevronDown, Clock, ExternalLink, Lock, MapPin, Ticket, Vote } from "lucide-react";
import type { ItineraryDay } from "@/lib/types";

export function ScheduleDayAccordion({ day }: { day: ItineraryDay }) {
  const isVoting = day.status === "voting";

  return (
    <details
      open
      className={`facie-accordion rounded-xl shadow-sm transition-shadow hover:shadow-md overflow-hidden ${
        isVoting
          ? "bg-surface-sandstone/75 border-l-4 border-warning-ochre"
          : "bg-surface-container-lowest border border-border-stone/40"
      }`}
    >
      {/* No heading elements inside <summary> per accordion accessibility guidance */}
      <summary className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 select-none">
        <div className="flex items-center gap-3">
          <ChevronDown className="w-4 h-4 text-on-surface-variant shrink-0" />
          <span
            className={`px-2.5 py-1 rounded-md font-display text-xs font-bold tracking-wide shrink-0 ${
              isVoting
                ? "bg-warning-ochre text-white"
                : day.day % 2 === 0
                ? "bg-secondary text-white"
                : "bg-primary-container text-white"
            }`}
          >
            DAY {day.day}
          </span>
          <div className="min-w-0">
            <span className="text-[11px] text-on-surface-variant block">{day.dateLabel}</span>
            <span className="font-display text-sm font-semibold text-on-surface block">
              {day.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 ${
              isVoting
                ? "bg-warning-ochre/20 text-warning-ochre"
                : "bg-secondary-container/50 text-on-secondary-container"
            }`}
          >
            {isVoting ? (
              <Vote className="w-3.5 h-3.5" />
            ) : day.status === "tickets_held" ? (
              <Ticket className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            {day.statusBadge}
          </span>
        </div>
      </summary>

      <div className="px-4 pb-4 pt-2 border-t border-surface-container flex flex-col gap-3">
        {day.activities.map((act) => (
          <div
            key={act.id}
            className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-surface-container-low/60"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-on-surface">
                    {act.time} – {act.title}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      act.freshnessStatus === "verified"
                        ? "bg-secondary-container/60 text-on-secondary-container"
                        : "bg-warning-ochre/20 text-warning-ochre"
                    }`}
                  >
                    {act.freshnessStatus === "verified"
                      ? "Verified ≤72h"
                      : "Unverified — confirming"}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  {act.description}
                </p>
                <div className="flex items-center gap-3 mt-1 text-[11px] text-on-surface-variant">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-tertiary" /> {act.location}
                  </span>
                  {act.bookingDealId && (
                    <a
                      href={`/api/go/${act.bookingDealId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary font-semibold hover:underline inline-flex items-center gap-0.5"
                    >
                      View Partner Deal <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
