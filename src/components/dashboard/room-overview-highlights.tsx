"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Bus,
  Car,
  Home,
  Navigation,
  PlaneTakeoff,
  Route,
  Ticket,
  TrainFront,
  Utensils,
  Vote,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { buildDestinationShortlist } from "@/lib/room-overview-guide";
import { isTransportCategory } from "@/lib/transport-helpers";
import type { TripBooking, TripRoom } from "@/lib/types";

const BOOKING_CATEGORY_ICON: Record<TripBooking["category"], LucideIcon> = {
  accommodation: Home,
  flight: PlaneTakeoff,
  train: TrainFront,
  bus: Bus,
  vehicle: Car,
  transfer: Navigation,
  activity: Ticket,
  dining: Utensils,
};

export function RoomHighlightsSection({ trip, basePath }: { trip: TripRoom; basePath: string }) {
  const t = useTranslations("overview");
  const tCommon = useTranslations("common");
  const tDash = useTranslations("dashboard");
  const openPolls = trip.polls.filter((p) => p.status === "open");
  const shortlist = buildDestinationShortlist(trip);
  const totalKm = trip.transportLegs.reduce((s, l) => s + l.distanceKm, 0);
  const routeStops = Array.from(new Set(trip.itinerary.map((d) => d.locationTag)));
  const hasActionItems = trip.milestones.length > 0 || openPolls.length > 0;
  const confirmedBookings = trip.bookings.filter(
    (b) => b.status === "confirmed" || b.status === "locked"
  );

  return (
    <div className="flex flex-col gap-4">
      {hasActionItems && (
        <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-on-surface">{t("needsGroupInput")}</h2>
            {openPolls.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-warning-ochre/15 text-warning-ochre text-[11px] font-semibold">
                {tDash("openVotesCount", { count: openPolls.length })}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {trip.milestones.length > 0
              ? trip.milestones.map((ms) => (
                  <div
                    key={ms.id}
                    className="p-3 rounded-xl bg-surface-sandstone/50 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-warning-ochre/15 text-warning-ochre flex items-center justify-center shrink-0">
                        {ms.type === "open_vote" ? (
                          <Vote className="w-3.5 h-3.5" />
                        ) : (
                          <Zap className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-on-surface truncate">
                          {ms.title}
                        </div>
                        <div className="text-[11px] text-on-surface-variant truncate">
                          {ms.description}
                        </div>
                      </div>
                    </div>
                    {ms.type === "open_vote" && ms.linkedPollId && (
                      <a
                        href={`#poll-${ms.linkedPollId}`}
                        onClick={() => window.dispatchEvent(new Event("facie:open-coorganizer"))}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors"
                      >
                        {t("voteAction")}
                      </a>
                    )}
                  </div>
                ))
              : openPolls.map((poll) => (
                  <div
                    key={poll.id}
                    className="p-3 rounded-xl bg-surface-sandstone/50 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-warning-ochre/15 text-warning-ochre flex items-center justify-center shrink-0">
                        <Vote className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-on-surface truncate">
                          {poll.title}
                        </div>
                        <div className="text-[11px] text-on-surface-variant truncate">
                          {poll.options.length} options · {poll.closingLabel}
                        </div>
                      </div>
                    </div>
                    <a
                      href={`#poll-${poll.id}`}
                      onClick={() => window.dispatchEvent(new Event("facie:open-coorganizer"))}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors"
                    >
                      {t("voteAction")}
                    </a>
                  </div>
                ))}
          </div>
        </section>
      )}

      {confirmedBookings.length > 0 && (
        <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-on-surface">{t("confirmedBookings")}</h2>
            <Link
              href={`${basePath}/bookings`}
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>{t("allBookings")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {confirmedBookings.slice(0, 4).map((bk) => {
              const Icon = BOOKING_CATEGORY_ICON[bk.category] ?? Home;
              const isTransport = isTransportCategory(bk.category);
              return (
                <Link
                  key={bk.id}
                  href={`${basePath}/${isTransport ? "transport" : "bookings"}`}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:border-primary/50 transition-colors"
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isTransport
                        ? "bg-surface-container-high text-primary"
                        : "bg-secondary-container text-on-secondary-container"
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-on-surface truncate">{bk.title}</div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {bk.checkInLabel}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {routeStops.length > 0 ? (
        <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Route className="w-4 h-4 text-primary" />
              <h2 className="font-display text-sm font-bold text-on-surface">{t("plannedRoute")}</h2>
              <span className="text-[11px] text-on-surface-variant">
                {totalKm > 0 ? `~${totalKm} km · ` : ""}
                {tCommon("daysCount", { count: trip.itinerary.length })}
              </span>
            </div>
            <Link
              href={`${basePath}/schedule`}
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>{t("openSchedule")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {routeStops.map((stop, idx) => (
              <div key={stop} className="flex items-center gap-1.5 shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-surface-sandstone text-on-surface text-xs font-medium">
                  {stop}
                </span>
                {idx < routeStops.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant" />
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        shortlist.length > 0 && (
          <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-on-surface">
                  {t("destinationShortlist")}
                </h2>
                <p className="text-[11px] text-on-surface-variant">
                  {t("destinationShortlistHint")}
                </p>
              </div>
              <Link
                href={`${basePath}/participants`}
                className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>{t("compareVotes")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {shortlist.slice(0, 6).map((dest) => (
                <div
                  key={dest.id}
                  className={`px-3.5 py-2.5 rounded-xl border transition-colors ${
                    dest.isTopPick
                      ? "bg-secondary-container/35 border-secondary/30"
                      : "bg-surface-container-low border-border-stone/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-on-surface truncate">
                      {dest.name.split(",")[0]}
                    </span>
                    {dest.votes > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-surface-container-lowest text-secondary text-[10px] font-bold shrink-0">
                        {tDash("votesCount", { count: dest.votes })}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                    {dest.subRegion || dest.estimateLabel}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}
