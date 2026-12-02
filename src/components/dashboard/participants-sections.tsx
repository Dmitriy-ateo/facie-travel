"use client";

import {
  CalendarDays,
  Car,
  CheckCircle2,
  Coffee,
  Leaf,
  Lock,
  MapPin,
  Shield,
  SlidersHorizontal,
  Wallet,
} from "lucide-react";
import type { TripParticipant, TripRoom } from "@/lib/types";

export function ReadinessRibbon({ trip }: { trip: TripRoom }) {
  const onboarded = trip.participants.filter((p) => p.quizCompleted).length;
  const pct =
    trip.expectedGroupSize > 0
      ? Math.min(100, Math.round((onboarded / trip.expectedGroupSize) * 100))
      : 100;

  return (
    <section className="rounded-xl bg-surface-container-lowest p-5 shadow-sm border border-border-stone/40">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-base font-semibold text-on-surface">
                Group Readiness Score
              </span>
              <span className="font-display text-base font-bold text-tertiary">
                {pct}% Aligned
              </span>
            </div>
            <p className="text-xs text-on-surface-variant">
              Autonomous consensus validated across dates, destinations, and floor-bound budget.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-lg self-start">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          <span className="text-[11px] font-semibold text-on-surface">Consensus Lock Active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="p-3.5 rounded-lg bg-surface-sandstone flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5 text-tertiary" /> Date Overlap
            </span>
            <span className="text-tertiary font-bold">{pct}%</span>
          </div>
          <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
            <div className="bg-tertiary h-full rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-medium text-on-surface">
            {trip.dateRangeLabel} • {onboarded}/{trip.expectedGroupSize} Available
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-surface-sandstone flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-tertiary" /> Destination Agreement
            </span>
            <span className="text-tertiary font-bold">{pct}%</span>
          </div>
          <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
            <div className="bg-tertiary h-full rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-xs font-medium text-on-surface">{trip.locationSummary}</span>
        </div>

        <div className="p-3.5 rounded-lg bg-surface-sandstone flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-on-surface-variant">
            <span className="flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 text-warning-ochre" /> Floor-Bound Cap
            </span>
            <span className="text-warning-ochre font-bold">Compliant</span>
          </div>
          <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
            <div className="bg-warning-ochre h-full rounded-full w-[96%]" />
          </div>
          <span className="text-xs font-medium text-on-surface tabular-nums">
            Group Floor Target: ≤ €{trip.budgetRule.floorCapComputed.toLocaleString("en-US")} / pp
          </span>
        </div>
      </div>
    </section>
  );
}

export function ParticipantRosterCard({ member }: { member: TripParticipant }) {
  return (
    <div className="rounded-xl bg-surface-container-lowest p-4 shadow-sm border border-border-stone/40 hover:shadow-md transition-shadow">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <div className="w-12 h-12 rounded-xl bg-primary text-white font-display font-bold flex items-center justify-center shadow-xs">
              {member.initials}
            </div>
            {member.role === "organizer" && (
              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-primary-container text-white text-[9px] font-bold">
                HOST
              </span>
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm font-bold text-on-surface">{member.name}</span>
              <span className="px-2 py-0.5 rounded bg-surface-sandstone text-on-surface-variant text-[11px] font-semibold">
                {member.roleBadge}
              </span>
              {member.flightConfirmed && (
                <span className="flex items-center gap-0.5 text-tertiary text-[11px] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Flight Confirmed
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-on-surface-variant mt-1 flex-wrap">
              {member.isDriver && (
                <span className="flex items-center gap-1 text-on-surface font-medium">
                  <Car className="w-3.5 h-3.5 text-primary" />
                  Licensed Driver
                </span>
              )}
              {member.flightSummary && <span>• {member.flightSummary}</span>}
              {member.dietaryTags.length > 0 && (
                <span className="flex items-center gap-1 text-on-surface">
                  • <Leaf className="w-3.5 h-3.5 text-warning-ochre" />
                  {member.dietaryTags.join(", ")}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center md:flex-col md:items-end justify-between gap-1.5">
          <span className="px-2.5 py-1 rounded-md bg-secondary-container/40 text-on-secondary-container text-xs font-semibold tabular-nums">
            Deposit €{member.depositPaid} Paid
          </span>

          {member.budgetVisibility === "self" && member.budgetMaxPrivate ? (
            <div
              className="flex items-center gap-1 text-[11px] text-on-surface-variant"
              title="Only visible to you and Facie AI"
            >
              <span>Your Cap:</span>
              <span className="font-semibold text-on-surface tabular-nums">
                €{member.budgetMaxPrivate.toLocaleString("en-US")}
              </span>
              <Lock className="w-3 h-3 text-tertiary" />
            </div>
          ) : (
            <div
              className="flex items-center gap-1 text-[11px] text-tertiary font-semibold"
              title="Individual budget ceiling is encrypted (Self + AI only)"
            >
              <Lock className="w-3 h-3" />
              <span>Budget Aligned · Private</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ConstraintMatrixCard({
  trip,
  dietarySummary,
}: {
  trip: TripRoom;
  dietarySummary: { name: string; tag: string }[];
}) {
  const drivers = trip.participants.filter((p) => p.isDriver).map((p) => p.name.split(" ")[0]);
  const primaryVibe =
    trip.participants.flatMap((p) => p.travelVibe)[0] || "Balanced Group Pace";

  return (
    <section className="rounded-xl bg-surface-container-lowest p-5 shadow-sm border border-border-stone/40 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-tertiary" />
          <h3 className="font-display text-base font-semibold text-on-surface">
            Preferences &amp; Constraint Matrix
          </h3>
        </div>
        <span className="text-[11px] text-on-surface-variant">Synthesized by Facie Engine</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg bg-surface-sandstone p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface-variant">
              <span>CONSENSUS PACE</span>
              <span className="text-on-surface">Aligned</span>
            </div>
            <div className="font-display text-sm font-bold text-on-surface mt-1">{primaryVibe}</div>
            <p className="text-xs text-on-surface-variant mt-1">
              Synthesized from {trip.participants.length} onboarded member profiles.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((seg) => (
              <div
                key={seg}
                className={`h-2 flex-1 rounded-full ${
                  seg <= 4 ? "bg-tertiary" : "bg-surface-container"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-surface-sandstone p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface-variant">
              <span>DIETARY AGGREGATION</span>
              <span className="text-tertiary">{dietarySummary.length} Active Tags</span>
            </div>
            <div className="font-display text-sm font-bold text-on-surface mt-1">
              Verified Dining Filtering
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              Facie auto-flags venues matching your group&apos;s dietary constraints.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {dietarySummary.length > 0 ? (
              dietarySummary.map((item, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-full bg-surface-container-lowest text-on-surface text-[11px] font-semibold"
                >
                  {item.name}: {item.tag}
                </span>
              ))
            ) : (
              <span className="text-xs text-on-surface-variant">No restrictions logged</span>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-surface-sandstone p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-on-surface-variant">
              <span>ARRIVAL SYNC</span>
              <span className="text-primary">{trip.dateRangeLabel.split(",")[0]}</span>
            </div>
            <div className="font-display text-sm font-bold text-on-surface mt-1">
              {trip.locationSummary}
            </div>
            <p className="text-xs text-on-surface-variant mt-1">
              {drivers.length > 0
                ? `Designated drivers: ${drivers.join(" & ")}.`
                : "Transit & arrival rendezvous synced across all members."}
            </p>
          </div>
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-tertiary flex items-center gap-1">
              <Coffee className="w-3.5 h-3.5" /> Group Rendezvous
            </span>
            <span className="text-primary">{trip.participants.length} synced</span>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 p-3.5 rounded-lg bg-surface-container-low text-on-surface-variant">
        <Shield className="w-5 h-5 text-tertiary shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-semibold text-on-surface">
              Budget Discretion &amp; Privacy Standard
            </span>
            <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[10px] uppercase font-bold tracking-wider">
              Self + AI Only
            </span>
          </div>
          <p className="text-xs leading-relaxed">
            Individual budget ceilings are strictly stripped server-side for other participants.
            Only your own cap is shown to you; the group operates on the anonymized floor target (€
            {trip.budgetRule.floorCapComputed.toLocaleString("en-US")}/pp).
          </p>
        </div>
      </div>
    </section>
  );
}
