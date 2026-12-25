"use client";

import { useState, type FormEvent } from "react";
import { Lock, Plus } from "lucide-react";
import { CalendarWindowPicker } from "@/components/onboarding/widgets/calendar-window-picker";
import { getWindowDaysInMonth } from "@/lib/organizer-agent";
import type { DestinationCandidate, TripRoom } from "@/lib/types";

export type DestinationVoteChoice = "love" | "maybe" | "pass";

function formatCurrencySymbol(currency: string): string {
  if (currency === "USD") return "$";
  if (currency === "GBP") return "£";
  return "€";
}

function VoteOptionButton({
  label,
  active,
  tone,
  onClick,
}: {
  label: string;
  active: boolean;
  tone: "love" | "maybe" | "pass";
  onClick: () => void;
}) {
  const activeClass =
    tone === "love"
      ? "bg-secondary text-white shadow-xs"
      : tone === "maybe"
      ? "bg-on-secondary-container text-white shadow-xs"
      : "bg-surface-container-highest text-on-surface";

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
        active
          ? activeClass
          : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
      }`}
    >
      {label}
    </button>
  );
}

function DestinationVoteRow({
  dest,
  currencySymbol,
  choice,
  onSelect,
}: {
  dest: DestinationCandidate;
  currencySymbol: string;
  choice: DestinationVoteChoice | undefined;
  onSelect: (next: DestinationVoteChoice) => void;
}) {
  const isUpvoted = choice === "love" || choice === "maybe";
  const displayedVotes = dest.votes + (isUpvoted ? 1 : 0);

  return (
    <div
      className={`rounded-2xl border p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        choice === "love"
          ? "border-secondary/45 bg-secondary-container/15"
          : choice === "maybe"
          ? "border-secondary/30 bg-surface-container-low/50"
          : choice === "pass"
          ? "border-outline-variant/60 bg-surface-container-low/30 opacity-75"
          : "border-outline-variant/80 bg-surface-container-lowest"
      }`}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-base font-bold text-on-surface leading-snug">
            {dest.name}
          </span>
          {dest.subRegion && (
            <span className="text-xs text-on-surface-variant">{dest.subRegion}</span>
          )}
          <span className="px-2 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container text-[10px] font-bold tabular-nums">
            {displayedVotes} {displayedVotes === 1 ? "vote" : "votes"}
          </span>
        </div>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          ~{currencySymbol}
          {dest.estimatedCostPerPerson.toLocaleString("en-US")}/pp · {dest.summaryLine}
        </p>
      </div>

      <div className="inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center">
        <VoteOptionButton
          label="Love it"
          tone="love"
          active={choice === "love"}
          onClick={() => onSelect("love")}
        />
        <VoteOptionButton
          label="Maybe"
          tone="maybe"
          active={choice === "maybe"}
          onClick={() => onSelect("maybe")}
        />
        <VoteOptionButton
          label="Pass"
          tone="pass"
          active={choice === "pass"}
          onClick={() => onSelect("pass")}
        />
      </div>
    </div>
  );
}

export function InviteeDestinationsCard({
  destinations,
  allowWriteIns,
  currency,
  voteChoices,
  onSelectVote,
  onAddDestination,
}: {
  destinations: DestinationCandidate[];
  allowWriteIns: boolean;
  currency: string;
  voteChoices: Record<string, DestinationVoteChoice>;
  onSelectVote: (destId: string, choice: DestinationVoteChoice) => void;
  onAddDestination: (name: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const currencySymbol = formatCurrencySymbol(currency);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    onAddDestination(clean);
    setNewName("");
    setAdding(false);
  };

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/80 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            1. Vote on destinations
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Tap all spots you&apos;d happily fly to for this trip.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant text-[11px] font-semibold shrink-0 tabular-nums">
          {destinations.length} shortlisted
        </span>
      </div>

      <div className="space-y-2.5">
        {destinations.map((dest) => (
          <DestinationVoteRow
            key={dest.id}
            dest={dest}
            currencySymbol={currencySymbol}
            choice={voteChoices[dest.id]}
            onSelect={(choice) => onSelectVote(dest.id, choice)}
          />
        ))}
      </div>

      {allowWriteIns &&
        (adding ? (
          <form onSubmit={handleAdd} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Suggest another city or island..."
              aria-label="Add another destination"
              autoFocus
              className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container-low/50 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-secondary"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors cursor-pointer"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setNewName("");
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-surface-container cursor-pointer"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="w-full py-2.5 rounded-xl border border-dashed border-outline-variant text-xs font-semibold text-secondary hover:bg-surface-container-low/60 hover:border-secondary/50 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add another destination</span>
          </button>
        ))}
    </section>
  );
}

export function InviteeDatesCard({
  trip,
  selectedDays,
  dateSummary,
  onboardedCount,
  onToggleDay,
  onToggleWindow,
}: {
  trip: TripRoom;
  selectedDays: number[];
  dateSummary: string;
  onboardedCount: number;
  onToggleDay: (day: number) => void;
  onToggleWindow: (windowId: string) => void;
}) {
  const refStart = trip.candidateWindows[0]?.start;
  const syncedWindows = trip.candidateWindows.map((win) => {
    const winDays = getWindowDaysInMonth(win, refStart);
    return {
      ...win,
      locked: winDays.length > 0 && winDays.every((d) => selectedDays.includes(d)),
    };
  });

  const regions = new Set(
    trip.destinationCandidates.map((d) => d.subRegion.trim().toLowerCase()).filter(Boolean)
  );

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/80 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            2. Which dates work for you?
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Select all windows or individual days you can join.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-semibold shrink-0">
          {dateSummary}
        </span>
      </div>

      <CalendarWindowPicker
        mode="invitee"
        showTimezone={regions.size <= 1}
        windows={syncedWindows}
        selectedDays={selectedDays}
        onToggleDay={onToggleDay}
        onToggleWindow={onToggleWindow}
        overlapSummary={`${onboardedCount} of ${trip.expectedGroupSize} friends aligned`}
      />
    </section>
  );
}

export function InviteePrivateBudgetCard({
  budgetMaxPrivate,
  currency,
  onChange,
}: {
  budgetMaxPrivate: number;
  currency: string;
  onChange: (value: number) => void;
}) {
  const sym = formatCurrencySymbol(currency);

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/80 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            3. Your private max budget per person
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Nobody else sees this number. Facie only shows trips everyone can comfortably afford.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-semibold shrink-0">
          <Lock className="w-3 h-3" aria-hidden="true" />
          <span>Private · Self + AI only</span>
        </span>
      </div>

      <div className="rounded-xl bg-surface-container-low/80 border border-outline-variant/50 p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">
            Your max (flights + stays)
          </span>
          <span className="font-display text-2xl font-bold text-primary tabular-nums">
            {sym}
            {budgetMaxPrivate.toLocaleString("en-US")}{" "}
            <span className="text-xs font-normal text-on-surface-variant">/ pp</span>
          </span>
        </div>

        <input
          type="range"
          min={400}
          max={3000}
          step={50}
          value={budgetMaxPrivate}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Your private maximum budget per person"
          className="w-full accent-primary cursor-pointer"
        />

        <div className="flex justify-between text-[11px] text-on-surface-variant tabular-nums">
          <span>{sym}400</span>
          <span>{sym}1,500</span>
          <span>{sym}3,000</span>
        </div>
      </div>
    </section>
  );
}
