"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, Flag, MapPin, Route, Vote, Zap } from "lucide-react";
import { BookingCategoryIconTile } from "@/components/dashboard/booking-category-icon";
import { buildDestinationShortlist } from "@/lib/room-overview-guide";
import {
  buildPlannedRouteScheme,
  inferTransportRouteDirections,
  isConfirmedBooking,
  isTransportCategory,
  type ClassifiedTransportBooking,
  type TransportRouteDirection,
} from "@/lib/transport-helpers";
import type { TripBooking, TripRoom } from "@/lib/types";

const DIRECTION_BADGE_CLASS: Record<Exclude<TransportRouteDirection, "route">, string> = {
  outbound: "bg-primary text-on-primary",
  return: "bg-surface-container-high text-primary",
  local: "bg-secondary-container text-on-secondary-container",
};

function TransportRoutesCard({
  routes,
  basePath,
}: {
  routes: ClassifiedTransportBooking[];
  basePath: string;
}) {
  const t = useTranslations("overview");
  if (routes.length === 0) return null;

  const badgeLabel = (dir: TransportRouteDirection): string | null => {
    if (dir === "outbound") return t("routeOutbound");
    if (dir === "return") return t("routeReturn");
    if (dir === "local") return t("routeLocal");
    return null;
  };

  return (
    <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-on-surface">{t("transportCardTitle")}</h2>
        <Link
          href={`${basePath}/transport`}
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
        >
          <span>{t("allTransport")}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {routes.slice(0, 4).map(({ booking: bk, direction }) => {
          const label = badgeLabel(direction);
          const timeText = bk.metadata?.departureTimeLocal;
          const dateLine = timeText ? `${bk.checkInLabel} · ${timeText}` : bk.checkInLabel;
          return (
            <Link
              key={bk.id}
              href={`${basePath}/transport`}
              className="flex items-center gap-2.5 p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:border-primary/50 transition-colors"
            >
              <BookingCategoryIconTile category={bk.category} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-on-surface truncate">{bk.title}</span>
                  {label && direction !== "route" && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none shrink-0 ${DIRECTION_BADGE_CLASS[direction]}`}
                    >
                      {label}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-on-surface-variant truncate">{dateLine}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function ConfirmedBookingsCard({
  bookings,
  basePath,
}: {
  bookings: TripBooking[];
  basePath: string;
}) {
  const t = useTranslations("overview");
  if (bookings.length === 0) return null;

  return (
    <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-on-surface">{t("confirmedBookings")}</h2>
        <Link
          href={`${basePath}/bookings`}
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
        >
          <span>{t("allBookings")}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {bookings.slice(0, 4).map((bk) => (
          <Link
            key={bk.id}
            href={`${basePath}/bookings`}
            className="flex items-center gap-2.5 p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:border-primary/50 transition-colors"
          >
            <BookingCategoryIconTile category={bk.category} size="md" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-on-surface truncate">{bk.title}</div>
              <div className="text-[11px] text-on-surface-variant truncate">{bk.checkInLabel}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function PlannedRouteCard({
  trip,
  totalKm,
  basePath,
}: {
  trip: TripRoom;
  totalKm: number;
  basePath: string;
}) {
  const t = useTranslations("overview");
  const tCommon = useTranslations("common");
  const { nodes } = buildPlannedRouteScheme(trip);
  if (nodes.length === 0) return null;
  const scheduledDaysCount = trip.itinerary.filter((d) => d.day >= 1).length;

  return (
    <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Route className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-on-surface">{t("plannedRoute")}</h2>
          {(totalKm > 0 || scheduledDaysCount > 0) && (
            <span className="text-[11px] text-on-surface-variant truncate">
              {totalKm > 0 ? `~${totalKm} km` : ""}
              {totalKm > 0 && scheduledDaysCount > 0 ? " · " : ""}
              {scheduledDaysCount > 0 ? tCommon("daysCount", { count: scheduledDaysCount }) : ""}
            </span>
          )}
        </div>
        <Link
          href={`${basePath}/schedule`}
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
        >
          <span>{t("openSchedule")}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {nodes.map((node, idx) => {
          const isDest = node.kind === "destination";
          const isReturn = node.kind === "return";
          return (
            <div key={node.id} className="flex items-center gap-2 shrink-0">
              <div
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border ${
                  isDest
                    ? "bg-surface-container-low border-primary/35"
                    : "bg-surface-container-lowest border-outline-variant"
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isDest
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-high text-primary"
                  }`}
                >
                  {isDest ? (
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant leading-none">
                    {isDest
                      ? t("plannedActivitiesCount", { count: node.activityCount ?? 0 })
                      : isReturn
                        ? t("routeReturnLabel")
                        : t("routeStartLabel")}
                  </div>
                  <div className="text-xs font-bold text-on-surface mt-1 whitespace-nowrap">
                    {node.label}
                  </div>
                </div>
              </div>

              {idx < nodes.length - 1 && (
                <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary/60" />
                  <span className="w-5 h-px bg-outline-variant" />
                  <ArrowRight className="w-3.5 h-3.5 text-primary" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function RoomHighlightsSection({ trip, basePath }: { trip: TripRoom; basePath: string }) {
  const t = useTranslations("overview");
  const tDash = useTranslations("dashboard");
  const openPolls = trip.polls.filter((p) => p.status === "open");
  const shortlist = buildDestinationShortlist(trip);
  const totalKm = trip.transportLegs.reduce((s, l) => s + l.distanceKm, 0);
  const hasActionItems = trip.milestones.length > 0 || openPolls.length > 0;
  const confirmedNonTransport = trip.bookings.filter(
    (b) => isConfirmedBooking(b) && !isTransportCategory(b.category)
  );
  const classifiedTransport = inferTransportRouteDirections(trip.bookings, trip.locationSummary);
  const hasPlannedRoute = trip.itinerary.length > 0 || classifiedTransport.length > 0;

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

      <ConfirmedBookingsCard bookings={confirmedNonTransport} basePath={basePath} />

      <TransportRoutesCard routes={classifiedTransport} basePath={basePath} />

      {hasPlannedRoute ? (
        <PlannedRouteCard trip={trip} totalKm={totalKm} basePath={basePath} />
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
