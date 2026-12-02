"use client";

import { useParams } from "next/navigation";
import { BadgeCheck, CalendarDays, CheckCircle2, MapPin, Users } from "lucide-react";
import {
  OverviewBentoGrid,
  OverviewMilestonesAndRoute,
} from "@/components/dashboard/room-overview-sections";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";

export default function RoomOverviewPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "sicily-2026";
  const { getTripBySlug } = useFacieStore();
  const trip = getTripBySlug(slug) ?? SEED_TRIPS[0];

  const basePath = `/dashboard/rooms/${trip.slug}`;
  const activeCount = trip.participants.filter((p) => !p.leftAt).length;
  const totalCommitted = trip.expenses
    .filter((e) => e.status !== "disputed")
    .reduce((acc, e) => acc + e.amount, 0);
  const perPersonCommitted = activeCount > 0 ? Math.round(totalCommitted / activeCount) : 0;
  const onboardedCount = trip.participants.filter((p) => p.quizCompleted).length;
  const consensusPct =
    trip.expectedGroupSize > 0
      ? Math.min(100, Math.round((onboardedCount / trip.expectedGroupSize) * 100))
      : 100;

  return (
    <div className="flex flex-col gap-6">
      <section className="w-full bg-surface-sandstone rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="px-2.5 py-0.5 rounded-full bg-tertiary text-white uppercase tracking-wider flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed" />
              {trip.status === "booked" ? "Confirmed & Booked" : "In Planning"}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-lowest text-on-surface-variant flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-tertiary" />
              {trip.bookings.length > 0 ? "Main Reservations Locked" : "Collecting Consensus"}
            </span>
            <span className="text-on-surface-variant flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              {trip.dateRangeLabel} ({trip.nightsCount} nights)
            </span>
            <span className="text-on-surface-variant flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {activeCount} Travelers • {trip.locationSummary.split(",")[0]}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            {trip.title}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="bg-surface-container-lowest px-3.5 py-2 rounded-lg flex flex-col min-w-[120px] shadow-xs">
            <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider">
              Target Floor
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-display text-lg font-bold text-on-surface tabular-nums">
                ≤ €{trip.budgetRule.floorCapComputed.toLocaleString("en-US")}
              </span>
              <span className="text-[11px] text-on-surface-variant">/pp</span>
            </div>
          </div>
          <div className="bg-surface-container-lowest px-3.5 py-2 rounded-lg flex flex-col min-w-[120px] shadow-xs">
            <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider">
              Committed/Paid
            </span>
            <div className="flex items-baseline gap-1">
              <span className="font-display text-lg font-bold text-primary tabular-nums">
                €{perPersonCommitted}
              </span>
              <span className="text-[11px] text-on-surface-variant">/pp</span>
            </div>
          </div>
          <div className="bg-secondary-container px-3.5 py-2 rounded-lg flex flex-col min-w-[105px]">
            <span className="text-[10px] font-semibold text-on-secondary-container uppercase tracking-wider">
              Consensus
            </span>
            <div className="flex items-center gap-1">
              <BadgeCheck className="w-4 h-4 text-on-secondary-container" />
              <span className="font-display text-lg font-bold text-on-secondary-container tabular-nums">
                {consensusPct}%
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm border border-border-stone/40 flex flex-col md:flex-row">
        <div
          className={`md:w-5/12 min-h-[180px] bg-gradient-to-br ${trip.coverGradient} p-4 flex flex-col justify-between`}
        >
          <span className="self-start px-2.5 py-0.5 rounded-full bg-surface-container-lowest/90 text-on-surface text-[11px] font-semibold flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-primary-container" />
            {trip.locationSummary}
          </span>
          <span className="text-white/90 text-xs font-medium">
            {trip.itinerary.length > 0
              ? `${trip.itinerary.length}-Day Offline Cached Corridor`
              : "Itinerary ready to generate"}
          </span>
        </div>

        <div className="md:w-7/12 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="uppercase tracking-wider text-tertiary font-bold">
                Executive Synopsis
              </span>
              <span className="text-on-surface-variant flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-tertiary" />
                {activeCount} Co-hosts synced
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold text-on-surface">
              {trip.regionLabel}
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">{trip.synopsis}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {trip.participants.map((p) => (
                <div
                  key={p.userId}
                  title={p.name}
                  className="w-7 h-7 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-surface-container-lowest"
                >
                  {p.initials}
                </div>
              ))}
            </div>
            <span className="text-xs text-on-surface-variant font-medium">
              Floor-bound budget rule active
            </span>
          </div>
        </div>
      </section>

      <OverviewBentoGrid trip={trip} basePath={basePath} />
      <OverviewMilestonesAndRoute trip={trip} basePath={basePath} />
    </div>
  );
}
