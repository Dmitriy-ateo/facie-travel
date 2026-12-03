"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  BadgeCheck,
  Bell,
  CheckCircle2,
  Home,
  Hourglass,
  MapPin,
  PlaneTakeoff,
  Receipt,
  Star,
  Trash2,
  Wallet,
} from "lucide-react";
import type { TripRoom } from "@/lib/types";

const DELETABLE_PLANNING_STATUSES = new Set([
  "draft_setup",
  "onboarding",
  "consensus_reached",
  "planning",
  "booked",
]);

export function ActiveTripCard({
  trip,
  onDelete,
  onArchive,
}: {
  trip: TripRoom;
  onDelete?: (slug: string) => void;
  onArchive?: (slug: string) => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const openVotes = trip.polls.filter((p) => p.status === "open").length;
  const onboardedCount = trip.participants.filter((p) => p.quizCompleted).length;
  const isBooked = trip.status === "booked" && openVotes === 0;
  const canDelete = Boolean(onDelete && DELETABLE_PLANNING_STATUSES.has(trip.status));

  return (
    <article className="flex flex-col rounded-xl bg-surface-container-lowest overflow-hidden shadow-sm hover:shadow-md transition-shadow border border-border-stone/40">
      <div
        className={`relative h-56 w-full bg-gradient-to-br ${trip.coverGradient} p-4 flex flex-col justify-between`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-semibold shadow-sm flex items-center gap-1.5 ${
              isBooked
                ? "bg-secondary-container text-on-secondary-container"
                : "bg-surface-sandstone/95 text-on-surface"
            }`}
          >
            {isBooked ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-warning-ochre" />
            )}
            {isBooked
              ? "Booked & Confirmed"
              : `In Planning · ${onboardedCount}/${trip.expectedGroupSize} Onboarded`}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 text-on-surface text-[11px] font-semibold">
            {trip.nightsCount} Nights
          </span>
        </div>

        <div className="text-white">
          <div className="flex items-center gap-1 text-secondary-fixed text-xs font-medium mb-0.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>{trip.locationSummary}</span>
          </div>
          <h3 className="font-display text-2xl font-bold tracking-tight">{trip.title}</h3>
          <p className="text-xs text-white/90 mt-0.5">{trip.dateRangeLabel}</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4 flex-1 justify-between">
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-sandstone">
            <div className="flex items-center gap-2.5">
              <div className="flex -space-x-2">
                {trip.participants.slice(0, 4).map((p) => (
                  <div
                    key={p.userId}
                    title={p.name}
                    className="w-8 h-8 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-surface-sandstone"
                  >
                    {p.initials}
                  </div>
                ))}
                {trip.participants.length < trip.expectedGroupSize && (
                  <div
                    title="Invite Pending"
                    className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center ring-2 ring-surface-sandstone"
                  >
                    <Hourglass className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
              <div className="flex flex-col">
                <span className="font-display text-sm font-semibold text-on-surface">
                  {trip.expectedGroupSize} Travelers
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  Host: {trip.organizerName}
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[11px] text-on-surface-variant block">Floor Cap Target</span>
              <span className="font-display text-sm font-bold text-primary tabular-nums">
                ≤ €{trip.budgetRule.floorCapComputed.toLocaleString("en-US")}{" "}
                <span className="text-[11px] font-normal text-on-surface-variant">/pp</span>
              </span>
            </div>
          </div>

          {openVotes > 0 ? (
            <div className="p-3 rounded-lg bg-surface-container-low flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-warning-ochre shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-on-surface">Next Milestone</span>
                  <span className="text-[11px] font-semibold text-warning-ochre">
                    {openVotes} Open Vote
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {trip.milestones[0]?.title || "Complete group activity consensus"}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {trip.bookings.slice(0, 2).map((bk) => (
                <div
                  key={bk.id}
                  className="flex items-center gap-2.5 p-2 rounded-lg bg-surface-container-low"
                >
                  <div className="w-8 h-8 rounded-md bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                    {bk.category === "flight" ? (
                      <PlaneTakeoff className="w-4 h-4" />
                    ) : (
                      <Home className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-on-surface truncate">{bk.title}</div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {bk.checkInLabel}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-tertiary shrink-0">Locked</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span className="flex items-center gap-1">
              <BadgeCheck className="w-4 h-4 text-tertiary-container" />
              Floor-Bound Rule: Active
            </span>
            <span className="text-tertiary font-semibold">
              {trip.itinerary.length} Days Cached Offline
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Link
              href={`/dashboard/rooms/${trip.slug}`}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-primary-container text-white hover:bg-primary transition-colors font-display text-sm font-semibold shadow-sm"
            >
              <span>Open Trip Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {onArchive && (
              <button
                type="button"
                title="Archive trip"
                aria-label={`Archive ${trip.title}`}
                onClick={() => onArchive(trip.slug)}
                className="p-2.5 rounded-lg bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
              >
                <Archive className="w-4 h-4" />
              </button>
            )}

            {canDelete && !confirmingDelete && (
              <button
                type="button"
                title="Remove planning trip"
                aria-label={`Remove ${trip.title}`}
                onClick={() => setConfirmingDelete(true)}
                className="p-2.5 rounded-lg bg-surface-container text-on-surface-variant hover:text-error hover:bg-error-container/30 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {confirmingDelete && canDelete && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-error-container/25 border border-error/30 text-xs">
              <span className="font-semibold text-error">Remove this planning trip?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-2.5 py-1 rounded-md bg-surface-container-lowest text-on-surface font-medium hover:bg-surface-container"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDelete?.(trip.slug);
                  }}
                  className="px-2.5 py-1 rounded-md bg-error text-white font-semibold hover:opacity-90"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function PastTripCard({
  trip,
  onArchive,
  onRestore,
}: {
  trip: TripRoom;
  onArchive?: (slug: string) => void;
  onRestore?: (slug: string) => void;
}) {
  const isArchived = trip.status === "archived";

  return (
    <article className="flex flex-col sm:flex-row rounded-xl bg-surface-container-lowest overflow-hidden shadow-sm border border-border-stone/40">
      <div
        className={`sm:w-2/5 min-h-[160px] bg-gradient-to-br ${trip.coverGradient} p-3 flex flex-col justify-between`}
      >
        <span className="self-start px-2.5 py-0.5 rounded-full bg-surface-container-lowest/90 text-on-surface text-[11px] font-semibold">
          {trip.regionLabel}
        </span>
        <h3 className="sm:hidden font-display text-lg font-bold text-white">{trip.title}</h3>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold flex items-center gap-1">
              {isArchived ? <Archive className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {isArchived ? "Archived" : "Settled & Completed"}
            </span>
            {trip.rating && (
              <div className="flex items-center gap-1 text-warning-ochre text-sm font-bold">
                <Star className="w-4 h-4 fill-warning-ochre" />
                <span>{trip.rating}</span>
                <span className="text-[11px] text-on-surface-variant font-normal">/ 5</span>
              </div>
            )}
          </div>

          <div className="hidden sm:block">
            <h3 className="font-display text-xl font-bold text-on-surface">{trip.title}</h3>
            <p className="text-xs text-on-surface-variant">
              {trip.locationSummary} · {trip.nightsCount} Days
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-surface-sandstone text-xs">
            <div>
              <span className="text-[10px] text-on-surface-variant block">Spent Total</span>
              <span className="font-display font-bold text-on-surface tabular-nums">
                €{trip.budgetRule.floorCapComputed} / pp
              </span>
            </div>
            <div>
              <span className="text-[10px] text-on-surface-variant block">Group</span>
              <span className="font-display font-bold text-on-surface">
                {trip.expectedGroupSize} Adventurers
              </span>
            </div>
          </div>

          {trip.settledSummary && (
            <p className="text-xs text-tertiary flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>{trip.settledSummary}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/rooms/${trip.slug}`}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-sandstone transition-colors font-display text-sm font-semibold"
          >
            <span>View Trip Recap &amp; Expenses</span>
            <Receipt className="w-4 h-4" />
          </Link>

          {!isArchived && onArchive && (
            <button
              type="button"
              onClick={() => onArchive(trip.slug)}
              className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors text-xs font-semibold"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Archive</span>
            </button>
          )}

          {isArchived && onRestore && (
            <button
              type="button"
              onClick={() => onRestore(trip.slug)}
              className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg bg-secondary-container text-on-secondary-container hover:opacity-90 transition-opacity text-xs font-semibold"
            >
              <ArchiveRestore className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
