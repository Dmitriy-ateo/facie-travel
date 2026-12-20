"use client";

import { useLocale, useTranslations } from "next-intl";
import { BedDouble, Bus, CalendarDays, Clock, MapPin, Users } from "lucide-react";
import { resolveMemberDisplayName } from "@/lib/expenses-summary";
import { sortActivitiesByLocalTime, type DayAnchorItem } from "@/lib/schedule-planner";
import {
  isActiveTransportBooking,
  isNonTransportBooking,
  readTransportMetadata,
} from "@/lib/transport-helpers";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { ItineraryActivity, ItineraryDay, TripBooking, TripRoom } from "@/lib/types";

function formatShortTime(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "flexible") return "Anytime";
  return trimmed;
}

function getTransportTimeSummary(booking: TripBooking): string {
  const meta = readTransportMetadata(booking);
  const dep = meta.departureTimeLocal.trim();
  const arr = meta.arrivalTimeLocal.trim();
  if (dep && arr) return `${dep} → ${arr}`;
  if (dep) return dep;
  return "";
}

function PrintReservationsSummary({
  stays,
  transports,
}: {
  stays: TripBooking[];
  transports: TripBooking[];
}) {
  if (stays.length === 0 && transports.length === 0) return null;

  return (
    <section className="grid grid-cols-1 gap-3 break-inside-avoid">
      {stays.length > 0 && (
        <div className="rounded-lg border border-outline-variant/80 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5 mb-2">
            <BedDouble className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            <span>Confirmed Accommodation</span>
          </div>
          <div className="flex flex-col gap-2">
            {stays.map((stay) => (
              <div key={stay.id} className="text-[11px] flex flex-col gap-0.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-bold text-on-surface">{stay.title}</span>
                  {stay.bookingRef && (
                    <span className="font-mono text-[10px] text-on-surface-variant shrink-0">
                      Ref: {stay.bookingRef}
                    </span>
                  )}
                </div>
                <div className="text-on-surface-variant">
                  {[
                    stay.checkInLabel
                      ? stay.checkOutLabel
                        ? `${stay.checkInLabel} → ${stay.checkOutLabel}`
                        : stay.checkInLabel
                      : "",
                    stay.locationLabel,
                    stay.provider,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {transports.length > 0 && (
        <div className="rounded-lg border border-outline-variant/80 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5 mb-2">
            <Bus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>Confirmed Transport</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {transports.map((tr) => {
              const times = getTransportTimeSummary(tr);
              return (
                <div key={tr.id} className="text-[11px] flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-bold text-on-surface">{tr.title}</span>
                    <span className="text-on-surface-variant">
                      {" · "}
                      {[tr.checkInLabel, times, tr.provider].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  {(tr.bookingRef || tr.pnr) && (
                    <span className="font-mono text-[10px] text-on-surface-variant shrink-0">
                      Ref: {tr.bookingRef || tr.pnr}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function PrintActivityRow({
  activity,
  currency,
}: {
  activity: ItineraryActivity;
  currency: string;
}) {
  const timeLabel = formatShortTime(activity.time);
  const hasCost =
    typeof activity.estimatedCostPerPerson === "number" && activity.estimatedCostPerPerson > 0;

  return (
    <tr className="border-t border-outline-variant/40 align-top">
      <td className="py-1.5 pr-3 w-16 font-mono text-[11px] font-semibold text-primary whitespace-nowrap">
        {timeLabel}
      </td>
      <td className="py-1.5 pr-3">
        <div className="text-[11px] font-bold text-on-surface leading-snug">
          {activity.title}
          {activity.status === "locked" && (
            <span className="ml-1.5 text-[9px] font-semibold uppercase tracking-wide text-secondary">
              Confirmed
            </span>
          )}
        </div>
        {activity.description && (
          <p className="text-[10px] text-on-surface-variant leading-snug mt-0.5">
            {activity.description}
          </p>
        )}
        {activity.externalUrl && (
          <p className="text-[9px] text-on-surface-variant/80 break-all mt-0.5">
            {activity.externalUrl}
          </p>
        )}
      </td>
      <td className="py-1.5 pr-3 text-[10px] text-on-surface-variant max-w-[160px] break-words">
        {activity.location && (
          <span className="inline-flex items-start gap-0.5">
            <MapPin className="w-2.5 h-2.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{activity.location}</span>
          </span>
        )}
      </td>
      <td className="py-1.5 text-right font-mono text-[10px] text-on-surface-variant whitespace-nowrap">
        {hasCost
          ? `${formatCurrencyExact(activity.estimatedCostPerPerson!, currency)}/pp`
          : "—"}
      </td>
    </tr>
  );
}

export function SchedulePrintView({
  trip,
  days,
  ideasDay,
  anchorsByDay,
  timezoneLabel,
  totalScheduledStops,
  currentUserId,
  currentUserName,
}: {
  trip: TripRoom;
  days: ItineraryDay[];
  ideasDay: ItineraryDay;
  anchorsByDay: Map<number, DayAnchorItem[]>;
  timezoneLabel: string;
  totalScheduledStops: number;
  currentUserId?: string;
  currentUserName?: string;
}) {
  const locale = useLocale();
  const tCommon = useTranslations("common");
  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUserId ?? "";
  const activeParticipants = trip.participants.filter((p) => !p.leftAt);
  const travelerNames = activeParticipants
    .map((p) =>
      resolveMemberDisplayName(p.userId, p.name, effectiveUserId, currentUserName ?? "").name
    )
    .filter(Boolean);

  const stays = trip.bookings.filter(
    (b) =>
      (b.status === "confirmed" || b.status === "locked") &&
      isNonTransportBooking(b) &&
      b.category === "accommodation"
  );
  const transports = trip.bookings.filter(
    (b) => isActiveTransportBooking(b) && (b.status === "confirmed" || b.status === "locked")
  );
  const printedDate = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="hidden print:flex flex-col gap-4 w-full text-on-surface bg-white">
      {/* Crisp Printable Trip Header */}
      <header className="border-b-2 border-primary pb-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-widest text-primary">
            Facie Travel · Trip Itinerary
          </div>
          <h1 className="font-display text-2xl font-bold text-on-surface leading-tight mt-0.5">
            {trip.title}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="w-3 h-3 text-primary" aria-hidden="true" />
              <span>
                {trip.dateRangeLabel} · {tCommon("daysCount", { count: days.length })}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3 text-primary" aria-hidden="true" />
              <span>
                {tCommon("travelersCount", { count: activeParticipants.length })}
                {travelerNames.length > 0 ? ` (${travelerNames.join(", ")})` : ""}
              </span>
            </span>
            {timezoneLabel && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-primary" aria-hidden="true" />
                <span>{timezoneLabel}</span>
              </span>
            )}
          </div>
        </div>
        <div className="text-right shrink-0 text-[10px] text-on-surface-variant">
          <div className="font-bold text-on-surface">{totalScheduledStops} stops planned</div>
          <div className="mt-0.5">Printed {printedDate}</div>
        </div>
      </header>

      <PrintReservationsSummary stays={stays} transports={transports} />

      {/* Day-by-Day Chronological Itinerary */}
      <div className="flex flex-col gap-3">
        {days.map((day) => {
          const anchors = anchorsByDay.get(day.day) ?? [];
          const sortedActivities = sortActivitiesByLocalTime(day.activities);

          return (
            <section
              key={day.day}
              className="rounded-lg border border-outline-variant/80 overflow-hidden break-inside-avoid"
            >
              <div className="px-3 py-2 bg-surface-container-low border-b border-outline-variant/70 flex items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-primary text-white text-[10px] font-bold tracking-wide shrink-0">
                    DAY {day.day}
                  </span>
                  <span className="font-display text-sm font-bold text-on-surface truncate">
                    {day.title || `Day ${day.day}`}
                  </span>
                </div>
                <div className="text-[10px] text-on-surface-variant shrink-0 flex items-center gap-2">
                  <span>{day.dateLabel}</span>
                  {day.locationTag && (
                    <span className="font-semibold text-on-surface">· {day.locationTag}</span>
                  )}
                </div>
              </div>

              <div className="px-3 py-2 flex flex-col gap-2">
                {anchors.length > 0 && (
                  <div className="flex flex-col gap-1 pb-1.5 border-b border-outline-variant/40">
                    {anchors.map((anchor) => (
                      <div
                        key={anchor.id}
                        className="text-[10px] flex items-center gap-1.5 text-on-surface"
                      >
                        {anchor.kind === "transport" ? (
                          <Bus className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
                        ) : (
                          <BedDouble
                            className="w-3 h-3 text-secondary shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-bold">{anchor.label}</span>
                        {anchor.detail && (
                          <span className="text-on-surface-variant">· {anchor.detail}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {sortedActivities.length > 0 ? (
                  <table className="w-full border-collapse">
                    <tbody>
                      {sortedActivities.map((activity) => (
                        <PrintActivityRow
                          key={activity.id}
                          activity={activity}
                          currency={trip.currency}
                        />
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-[10px] italic text-on-surface-variant py-1">
                    No activities scheduled for this day.
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Only render Unscheduled Ideas when there are actual items */}
      {ideasDay.activities.length > 0 && (
        <section className="rounded-lg border border-outline-variant/80 p-3 break-inside-avoid">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mb-1.5">
            Backup Ideas ({ideasDay.activities.length})
          </h2>
          <table className="w-full border-collapse">
            <tbody>
              {ideasDay.activities.map((idea) => (
                <PrintActivityRow key={idea.id} activity={idea} currency={trip.currency} />
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="pt-2 border-t border-outline-variant/60 text-[9px] text-on-surface-variant flex items-center justify-between">
        <span>Generated by Facie Travel · Private member budgets are never printed.</span>
        <span>{trip.locationSummary || trip.regionLabel}</span>
      </footer>
    </div>
  );
}
