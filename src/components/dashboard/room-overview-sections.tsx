"use client";

import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  CalendarDays,
  ExternalLink,
  Home,
  PlaneTakeoff,
  Route,
  UserCheck,
  Vote,
  Zap,
} from "lucide-react";
import type { TripRoom } from "@/lib/types";

export function OverviewBentoGrid({ trip, basePath }: { trip: TripRoom; basePath: string }) {
  const stay = trip.bookings.find((b) => b.category === "accommodation");
  const vehicle = trip.bookings.find((b) => b.category === "vehicle");
  const onboarded = trip.participants.filter((p) => p.quizCompleted).length;
  const syncPct =
    trip.expectedGroupSize > 0
      ? Math.min(100, Math.round((onboarded / trip.expectedGroupSize) * 100))
      : 100;

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Link
        href={`${basePath}/participants`}
        className="bg-surface-container-lowest p-4 rounded-xl shadow-sm hover:shadow-md border border-border-stone/40 transition-all flex flex-col justify-between group"
      >
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary-container group-hover:bg-primary-container group-hover:text-white transition-colors">
            <UserCheck className="w-5 h-5" />
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
            {syncPct}% Synced
          </span>
        </div>
        <div className="mt-4">
          <div className="font-display text-[15px] font-semibold text-on-surface">Participants</div>
          <div className="text-xs text-on-surface-variant mt-0.5">
            {trip.participants.length} of {trip.expectedGroupSize} confirmed • {onboarded} quizzes
            complete
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-primary text-xs font-semibold">
          <span>View roster &amp; preferences</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </Link>

      <Link
        href={`${basePath}/bookings`}
        className="bg-surface-container-lowest p-4 rounded-xl shadow-sm hover:shadow-md border border-border-stone/40 transition-all flex flex-col justify-between group"
      >
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-tertiary group-hover:bg-tertiary group-hover:text-white transition-colors">
            <Home className="w-5 h-5" />
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface text-[11px] font-semibold">
            {stay ? "Locked" : "Pending"}
          </span>
        </div>
        <div className="mt-4">
          <div className="font-display text-[15px] font-semibold text-on-surface">
            Accommodation
          </div>
          <div className="text-xs text-on-surface-variant mt-0.5">
            {stay ? `${stay.title} • Check-in ready` : "Add or lock primary stay voucher"}
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-primary text-xs font-semibold">
          <span>Access booking voucher</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </Link>

      <Link
        href={`${basePath}/transport`}
        className="bg-surface-container-lowest p-4 rounded-xl shadow-sm hover:shadow-md border border-border-stone/40 transition-all flex flex-col justify-between group"
      >
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-warning-ochre group-hover:bg-warning-ochre group-hover:text-white transition-colors">
            <PlaneTakeoff className="w-5 h-5" />
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
            {trip.participants.length}/{trip.expectedGroupSize} Allocated
          </span>
        </div>
        <div className="mt-4">
          <div className="font-display text-[15px] font-semibold text-on-surface">Transport</div>
          <div className="text-xs text-on-surface-variant mt-0.5">
            {vehicle ? vehicle.title : "Group Transit"} ({trip.transportLegs.length} route legs)
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-primary text-xs font-semibold">
          <span>Check flights &amp; transit legs</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </Link>

      <Link
        href={`${basePath}/schedule`}
        className="bg-surface-container-lowest p-4 rounded-xl shadow-sm hover:shadow-md border border-border-stone/40 transition-all flex flex-col justify-between group"
      >
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-secondary group-hover:bg-secondary group-hover:text-white transition-colors">
            <CalendarDays className="w-5 h-5" />
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface text-[11px] font-semibold">
            PWA Cached
          </span>
        </div>
        <div className="mt-4">
          <div className="font-display text-[15px] font-semibold text-on-surface">Schedule</div>
          <div className="text-xs text-on-surface-variant mt-0.5">
            {trip.itinerary.length} days curated &amp; available offline
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between text-primary text-xs font-semibold">
          <span>Explore {trip.itinerary.length}-day timeline</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </Link>
    </section>
  );
}

export function OverviewMilestonesAndRoute({ trip, basePath }: { trip: TripRoom; basePath: string }) {
  const openPolls = trip.polls.filter((p) => p.status === "open");
  const totalKm = trip.transportLegs.reduce((s, l) => s + l.distanceKm, 0);

  const corridorStops =
    trip.itinerary.length > 0
      ? Array.from(new Set(trip.itinerary.map((d) => d.locationTag)))
      : trip.destinationCandidates.map((d) => d.name.split(",")[0]);

  return (
    <>
      <section className="bg-surface-container-lowest p-5 rounded-xl shadow-sm border border-border-stone/40 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary-container text-white flex items-center justify-center">
              <AlarmClock className="w-4 h-4" />
            </div>
            <div>
              <span className="font-display text-sm font-semibold text-on-surface block">
                Upcoming Milestones
              </span>
              <span className="text-[11px] text-on-surface-variant">
                Departure target: {trip.dateRangeLabel}
              </span>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface text-[11px] font-semibold">
            {openPolls.length} Open {openPolls.length === 1 ? "Vote" : "Votes"}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {trip.milestones.map((ms) => (
            <div
              key={ms.id}
              className={`p-3.5 rounded-lg flex items-center justify-between gap-3 ${
                ms.type === "open_vote" ? "bg-surface-sandstone" : "bg-surface-container-low"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    ms.type === "open_vote"
                      ? "bg-warning-ochre/15 text-warning-ochre"
                      : "bg-tertiary/10 text-tertiary"
                  }`}
                >
                  {ms.type === "open_vote" ? (
                    <Vote className="w-4 h-4" />
                  ) : (
                    <Zap className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-on-surface truncate">{ms.title}</div>
                  <div className="text-xs text-on-surface-variant">{ms.description}</div>
                </div>
              </div>

              {ms.type === "open_vote" && ms.linkedPollId ? (
                <a
                  href={`#poll-${ms.linkedPollId}`}
                  onClick={() => window.dispatchEvent(new Event("facie:open-coorganizer"))}
                  className="shrink-0 px-3 py-1.5 bg-primary-container text-white rounded-lg text-xs font-semibold hover:bg-primary transition-colors"
                >
                  Cast Vote
                </a>
              ) : (
                <span className="text-[11px] text-tertiary font-semibold shrink-0">Automated</span>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface-container-lowest p-5 rounded-xl shadow-sm border border-border-stone/40 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary">
              <Route className="w-4 h-4" />
            </div>
            <div>
              <span className="font-display text-sm font-semibold text-on-surface block">
                Corridor Route Preview
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {totalKm > 0 ? `~${totalKm} km` : "Route synced"} across {trip.nightsCount} nights
              </span>
            </div>
          </div>
          <Link
            href={`${basePath}/schedule`}
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
          >
            <span>Expand full map</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {corridorStops.map((stop, idx) => (
            <div key={stop} className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                  idx === 0
                    ? "bg-secondary-container text-on-secondary-container font-semibold"
                    : "bg-surface-sandstone text-on-surface"
                }`}
              >
                {stop}
              </span>
              {idx < corridorStops.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant" />
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
