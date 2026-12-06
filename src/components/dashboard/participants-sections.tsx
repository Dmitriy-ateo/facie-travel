"use client";

import {
  CalendarDays,
  Car,
  Check,
  Leaf,
  Link2,
  Lock,
  MapPin,
  PlaneTakeoff,
  Sparkles,
  UserPlus,
  Wallet,
} from "lucide-react";
import type { ParticipantsPageSummary } from "@/lib/participants-summary";
import { formatCurrencyAmount } from "@/lib/trip-card-display";
import type { TripParticipant } from "@/lib/types";

export function ParticipantRow({
  member,
  isSelf,
  currency,
  destinationNamesById,
}: {
  member: TripParticipant;
  isSelf: boolean;
  currency: string;
  destinationNamesById: Map<string, string>;
}) {
  const votedNames = member.votedDestinationIds
    .map((id) => destinationNamesById.get(id))
    .filter((name): name is string => Boolean(name));
  const isDeparted = member.leftAt !== undefined;

  return (
    <div
      className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:bg-surface-sandstone/25 transition-colors ${
        isDeparted ? "opacity-65" : ""
      }`}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`w-10 h-10 rounded-full text-white font-display text-xs font-bold flex items-center justify-center shrink-0 shadow-xs ${
            isDeparted ? "bg-on-surface-variant" : "bg-primary"
          }`}
        >
          {member.initials}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-display text-sm font-bold text-on-surface truncate">
              {member.name}
            </span>
            {isSelf && (
              <span className="px-2 py-0.5 rounded-full bg-surface-sandstone text-on-surface-variant text-[10px] font-semibold">
                You
              </span>
            )}
            {member.role === "organizer" && (
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed/80 text-primary text-[10px] font-bold">
                Host
              </span>
            )}
            {isDeparted && (
              <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[10px] font-semibold">
                Departed
              </span>
            )}
            {member.departureCity && (
              <span className="text-[11px] text-on-surface-variant truncate">
                · from {member.departureCity}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px] text-on-surface-variant">
            {votedNames.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface font-medium">
                <MapPin className="w-3 h-3 text-secondary shrink-0" />
                {votedNames.slice(0, 2).join(", ")}
              </span>
            )}
            {member.travelVibe.slice(0, 2).map((vibe) => (
              <span
                key={vibe}
                className="px-2 py-0.5 rounded-md bg-surface-sandstone/65 text-on-surface-variant font-medium"
              >
                {vibe}
              </span>
            ))}
            {member.dietaryTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-ochre/12 text-on-surface font-medium"
              >
                <Leaf className="w-3 h-3 text-warning-ochre shrink-0" />
                {tag}
              </span>
            ))}
            {member.flightSummary && (
              <span className="inline-flex items-center gap-1 text-on-surface-variant">
                <PlaneTakeoff className="w-3 h-3 text-secondary shrink-0" />
                {member.flightSummary}
              </span>
            )}
            {member.isDriver && (
              <span className="inline-flex items-center gap-1 text-on-surface font-medium">
                <Car className="w-3 h-3 text-primary shrink-0" />
                Driver
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 pl-[54px] sm:pl-0 shrink-0">
        {member.depositPaid > 0 && (
          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-semibold tabular-nums whitespace-nowrap">
            Paid {formatCurrencyAmount(member.depositPaid, currency)}
          </span>
        )}

        {member.budgetVisibility === "self" && typeof member.budgetMaxPrivate === "number" ? (
          <span
            title="Only visible to you and Facie AI"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-sandstone/75 text-[11px] text-on-surface font-semibold tabular-nums whitespace-nowrap"
          >
            <Lock className="w-3 h-3 text-secondary shrink-0" />
            <span>Your cap: {formatCurrencyAmount(member.budgetMaxPrivate, currency)}</span>
          </span>
        ) : (
          <span
            title={
              member.quizCompleted
                ? "Individual budget ceilings stay strictly private (Self + AI only)"
                : "Traveler has not submitted preferences yet"
            }
            className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant font-medium whitespace-nowrap"
          >
            <Lock className="w-3 h-3 text-secondary shrink-0" />
            <span>{member.quizCompleted ? "Private budget set" : "Onboarding pending"}</span>
          </span>
        )}
      </div>
    </div>
  );
}

export function PendingInviteRow({
  missingCount,
  inviteUrl,
  copiedInvite,
  onCopyInvite,
}: {
  missingCount: number;
  inviteUrl: string;
  copiedInvite: boolean;
  onCopyInvite: () => void;
}) {
  const shortDisplay = inviteUrl.replace(/^https?:\/\//, "");
  return (
    <div className="p-4 sm:px-5 bg-surface-sandstone/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 rounded-full border border-dashed border-border-stone bg-surface-container-lowest text-on-surface-variant flex items-center justify-center shrink-0">
          <UserPlus className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-on-surface">
            Waiting on {missingCount} more {missingCount === 1 ? "friend" : "friends"}
          </div>
          <p className="text-[11px] text-on-surface-variant truncate">
            Share your 60-second link so they can add dates, picks, and a private budget.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 pl-[54px] sm:pl-0 shrink-0">
        <span className="hidden md:inline-block px-2.5 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/60 font-mono text-[11px] text-on-surface-variant">
          {shortDisplay}
        </span>
        <button
          type="button"
          onClick={onCopyInvite}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
            copiedInvite
              ? "bg-secondary text-white"
              : "bg-surface-container-lowest text-primary ring-1 ring-border-stone/70 hover:bg-primary-fixed/40"
          }`}
        >
          {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
          <span>{copiedInvite ? "Copied!" : "Copy invite"}</span>
        </button>
      </div>
    </div>
  );
}

export function GroupAlignmentCard({ summary }: { summary: ParticipantsPageSummary }) {
  return (
    <section
      aria-label="Group alignment summary"
      className="rounded-2xl bg-surface-container-lowest p-5 shadow-xs ring-1 ring-border-stone/50 flex flex-col gap-5"
    >
      <div>
        <h2 className="font-display text-base font-bold text-on-surface">Group alignment</h2>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Where everyone overlaps on dates, destinations, budget, and trip style.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Left: Dates + Destinations */}
        <div className="flex flex-col gap-4">
          {summary.windows.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface">
                <CalendarDays className="w-3.5 h-3.5 text-secondary" />
                <span>Candidate dates</span>
              </div>
              <div className="flex flex-col gap-2">
                {summary.windows.map((win) => (
                  <div
                    key={win.id}
                    className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-border-stone/40 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-on-surface">{win.label}</span>
                      <span className="text-[11px] font-semibold text-secondary tabular-nums whitespace-nowrap">
                        {win.availableCount} of {win.targetSize} available
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-sandstone overflow-hidden">
                      <div
                        className="h-full rounded-full bg-secondary transition-all"
                        style={{ width: `${win.pct > 0 ? Math.max(win.pct, 6) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {summary.destinations.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface">
                <MapPin className="w-3.5 h-3.5 text-primary" />
                <span>Destination votes</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {summary.destinations.map((dest) => (
                  <div
                    key={dest.id}
                    className={`px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                      dest.isLeading
                        ? "bg-secondary-container/30 border-secondary/30"
                        : "bg-surface-container-low border-border-stone/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-on-surface">{dest.name}</span>
                      <span className="text-[11px] text-on-surface-variant ml-2">
                        {dest.estimateLabel}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-secondary tabular-nums whitespace-nowrap shrink-0">
                      {dest.votes} {dest.votes === 1 ? "vote" : "votes"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Group Budget + Travel Vibe + Dietary */}
        <div className="flex flex-col gap-4">
          <div className="p-3.5 rounded-xl bg-surface-sandstone/65 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
                <Wallet className="w-3.5 h-3.5 text-primary" />
                <span>Group budget target</span>
              </span>
              <span className="font-display text-sm font-bold text-on-surface tabular-nums whitespace-nowrap">
                ≤ {summary.budgetLabel}
                <span className="text-[11px] font-normal text-on-surface-variant">/pp</span>
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Anchored to keep the trip comfortable for everyone. Individual ceilings stay private.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface">
              <Sparkles className="w-3.5 h-3.5 text-secondary" />
              <span>Travel vibe</span>
            </div>
            {summary.vibes.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {summary.vibes.map((vibe) => (
                  <span
                    key={vibe}
                    className="px-2.5 py-1 rounded-full bg-surface-sandstone/75 text-on-surface text-xs font-medium"
                  >
                    {vibe}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                Vibe preferences will appear as friends join.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-on-surface">
              <Leaf className="w-3.5 h-3.5 text-warning-ochre" />
              <span>Dietary notes</span>
            </div>
            {summary.dietaryNotes.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {summary.dietaryNotes.map((item, idx) => (
                  <span
                    key={`${item.memberName}_${item.tag}_${idx}`}
                    className="px-2.5 py-1 rounded-full bg-warning-ochre/12 text-on-surface text-xs font-medium"
                  >
                    {item.memberName}: {item.tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">No dietary restrictions noted yet.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
