"use client";

import { useState, type ReactNode } from "react";
import {
  Check,
  Footprints,
  Landmark,
  MapPin,
  Plus,
  Sparkles,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Utensils,
  Waves,
  Wine,
} from "lucide-react";
import { redactCardPanStrings } from "@/lib/consensus-math";
import type { DestinationCandidate } from "@/lib/types";

interface DestinationCardGridProps {
  mode: "organizer" | "invitee";
  destinations: DestinationCandidate[];
  currencySymbol?: string;
  disabled?: boolean;
  // Organizer controls
  allowWriteIns?: boolean;
  onToggleWriteIns?: (allowed: boolean) => void;
  excludedIds?: string[];
  onSetDestinationApproved?: (id: string, approved: boolean) => void;
  onAddDestination?: (name: string) => void;
  // Invitee voting controls
  votedIds?: string[];
  onToggleVote?: (id: string) => void;
}

const ROW_ACCENTS = [
  "from-[#00355F] to-[#0F4C81]",
  "from-[#00584d] to-[#009688]",
  "from-[#3a4d5c] to-[#7c8c99]",
  "from-[#8f4c1c] to-[#d99543]",
];

const ICON_RULES: ReadonlyArray<{ pattern: RegExp; render: () => ReactNode }> = [
  { pattern: /bath|thermal|spa|coast|sea|beach|island|water/, render: () => <Waves className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /castle|palace|old town|historic|architecture|culture|museum|grandeur/, render: () => <Landmark className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /market|christmas|winter|new year|magic|festival/, render: () => <Sparkles className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /hike|trail|walk|mountain|alps|ski/, render: () => <Footprints className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /wine|vineyard/, render: () => <Wine className="w-3.5 h-3.5 shrink-0" /> },
];

const FALLBACK_ICON_MAP: Record<DestinationCandidate["highlightIcon"], () => ReactNode> = {
  restaurant: () => <Utensils className="w-3.5 h-3.5 shrink-0" />,
  hiking: () => <Footprints className="w-3.5 h-3.5 shrink-0" />,
  waves: () => <Waves className="w-3.5 h-3.5 shrink-0" />,
  wine: () => <Wine className="w-3.5 h-3.5 shrink-0" />,
  sunny: () => <Sun className="w-3.5 h-3.5 shrink-0" />,
};

function ContextualHighlightIcon({ dest }: { dest: DestinationCandidate }) {
  const hay = `${dest.highlightText} ${dest.summaryLine}`.toLowerCase();
  const matched = ICON_RULES.find((rule) => rule.pattern.test(hay));
  if (matched) return <>{matched.render()}</>;
  return <>{(FALLBACK_ICON_MAP[dest.highlightIcon] ?? FALLBACK_ICON_MAP.sunny)()}</>;
}

interface DestinationOptionRowProps {
  dest: DestinationCandidate;
  idx: number;
  mode: "organizer" | "invitee";
  currencySymbol: string;
  disabled: boolean;
  isApproved: boolean;
  isDisapproved: boolean;
  displayedVotes: number;
  onApprove: () => void;
  onDisapprove: () => void;
}

function DestinationOptionRow({
  dest,
  idx,
  mode,
  currencySymbol,
  disabled,
  isApproved,
  isDisapproved,
  displayedVotes,
  onApprove,
  onDisapprove,
}: DestinationOptionRowProps) {
  const accent = ROW_ACCENTS[idx % ROW_ACCENTS.length];
  const isTopMatch = dest.fitLabel.toLowerCase().includes("top match") || idx === 0;

  return (
    <article
      className={`relative rounded-2xl overflow-hidden transition-all duration-200 flex items-stretch ${
        isDisapproved
          ? "bg-surface-container-low/60 ring-1 ring-border-stone/50 opacity-65"
          : isApproved
            ? "bg-surface-container-lowest ring-1 ring-secondary/40 shadow-xs hover:shadow-md"
            : "bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-xs hover:shadow-sm"
      }`}
    >
      {/* Left mood accent bar */}
      <div
        className={`w-1.5 shrink-0 bg-gradient-to-b ${
          isDisapproved ? "from-border-stone to-border-stone" : accent
        }`}
        aria-hidden="true"
      />

      <div className="flex-1 min-w-0 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Main destination details (full width, zero truncation) */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3
              className={`font-display text-base font-bold tracking-tight ${
                isDisapproved ? "line-through text-on-surface-variant" : "text-on-surface"
              }`}
            >
              {dest.name}
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant">
              <MapPin className="w-3 h-3 text-primary/80 shrink-0" />
              <span>{dest.subRegion}</span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                isDisapproved
                  ? "bg-surface-container text-on-surface-variant"
                  : isTopMatch
                    ? "bg-primary-fixed/80 text-on-primary-fixed"
                    : "bg-surface-sandstone text-on-surface-variant"
              }`}
            >
              {dest.fitLabel}
            </span>
            {mode === "invitee" && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  displayedVotes >= 3
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-surface-container text-on-surface-variant"
                }`}
              >
                <ThumbsUp className="w-2.5 h-2.5" /> {displayedVotes}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-[13px] text-on-surface-variant leading-relaxed">
            {dest.summaryLine}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-low text-secondary text-[11px] font-semibold">
              <ContextualHighlightIcon dest={dest} />
              <span>{dest.highlightText}</span>
            </span>
            <span className="text-xs font-bold text-on-surface tabular-nums">
              ~{currencySymbol}
              {dest.estimatedCostPerPerson.toLocaleString("en-US")}
              <span className="text-[11px] font-normal text-on-surface-variant"> /pp</span>
            </span>
          </div>
        </div>

        {/* Right include / remove controls */}
        <div className="flex sm:flex-col items-center sm:items-end justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-surface-container">
          <div className="inline-flex items-center gap-1.5" role="group" aria-label={`Include or remove ${dest.name}`}>
            {mode === "organizer" ? (
              isDisapproved ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={onApprove}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface-container-low text-on-surface ring-1 ring-border-stone/70 hover:bg-secondary/10 hover:text-secondary hover:ring-secondary/40 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-secondary-container/70 text-on-secondary-container">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Included</span>
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={onDisapprove}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-error/10 hover:text-error transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <span>Remove</span>
                  </button>
                </>
              )
            ) : (
              <>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isApproved}
                  onClick={onApprove}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50 ${
                    isApproved
                      ? "bg-secondary text-white shadow-xs"
                      : "bg-surface-container-low text-on-surface ring-1 ring-border-stone/70 hover:bg-secondary/10 hover:text-secondary hover:ring-secondary/40"
                  }`}
                >
                  {isApproved ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <ThumbsUp className="w-3.5 h-3.5" />}
                  <span>{isApproved ? "Approved" : "Approve"}</span>
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={isDisapproved}
                  onClick={onDisapprove}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50 ${
                    isDisapproved
                      ? "bg-error/15 text-error ring-1 ring-error/40"
                      : "bg-surface-container-low text-on-surface-variant ring-1 ring-border-stone/70 hover:bg-error/10 hover:text-error hover:ring-error/30"
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                  <span>{isDisapproved ? "Skipped" : "Pass"}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function DestinationCardGrid({
  mode,
  destinations,
  currencySymbol = "€",
  disabled = false,
  allowWriteIns = true,
  onToggleWriteIns,
  excludedIds = [],
  onSetDestinationApproved,
  onAddDestination,
  votedIds = [],
  onToggleVote,
}: DestinationCardGridProps) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [inviteeDisapprovedIds, setInviteeDisapprovedIds] = useState<string[]>([]);

  const handleAdd = () => {
    const clean = redactCardPanStrings(newName.trim());
    if (!clean) return;
    const existing = destinations.find(
      (d) => d.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      if (mode === "organizer") {
        onSetDestinationApproved?.(existing.id, true);
      } else {
        setInviteeDisapprovedIds((prev) => prev.filter((x) => x !== existing.id));
        if (!votedIds.includes(existing.id)) onToggleVote?.(existing.id);
      }
    } else {
      onAddDestination?.(clean);
    }
    setNewName("");
    setAdding(false);
  };

  const approvedCount =
    mode === "organizer"
      ? destinations.filter((d) => !excludedIds.includes(d.id)).length
      : votedIds.length;

  const leader = [...destinations].sort((a, b) => b.votes - a.votes)[0];

  return (
    <div className="space-y-3.5">
      {/* Clear status & instructions bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <span className="font-semibold text-on-surface-variant">
          {mode === "organizer"
            ? "Approve the destinations you want friends to vote on:"
            : "Approve your favorites or disapprove places you want to skip:"}
        </span>
        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container font-bold tabular-nums text-[11px]">
          {mode === "organizer"
            ? `${approvedCount} of ${destinations.length} approved`
            : `${approvedCount} approved`}
        </span>
      </div>

      {/* Single-column vertical list — scales cleanly to any number of options */}
      <div className="flex flex-col gap-3">
        {destinations.map((dest, idx) => {
          const isVoted = votedIds.includes(dest.id);
          const isOrganizerExcluded = excludedIds.includes(dest.id);
          const isInviteeDisapproved = inviteeDisapprovedIds.includes(dest.id);
          const isApproved = mode === "organizer" ? !isOrganizerExcluded : isVoted;
          const isDisapproved = mode === "organizer" ? isOrganizerExcluded : isInviteeDisapproved;
          const displayedVotes = dest.votes + (mode === "invitee" && isVoted ? 1 : 0);

          return (
            <DestinationOptionRow
              key={dest.id}
              dest={dest}
              idx={idx}
              mode={mode}
              currencySymbol={currencySymbol}
              disabled={disabled}
              isApproved={isApproved}
              isDisapproved={isDisapproved}
              displayedVotes={displayedVotes}
              onApprove={() => {
                if (mode === "organizer") {
                  onSetDestinationApproved?.(dest.id, true);
                } else {
                  setInviteeDisapprovedIds((prev) => prev.filter((x) => x !== dest.id));
                  onToggleVote?.(dest.id);
                }
              }}
              onDisapprove={() => {
                if (mode === "organizer") {
                  onSetDestinationApproved?.(dest.id, false);
                } else {
                  if (isVoted) onToggleVote?.(dest.id);
                  setInviteeDisapprovedIds((prev) =>
                    prev.includes(dest.id) ? prev.filter((x) => x !== dest.id) : [...prev, dest.id]
                  );
                }
              }}
            />
          );
        })}

        {/* Inline add-another-destination row */}
        {!disabled && (mode === "organizer" || allowWriteIns) && (
          <div>
            {adding ? (
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-surface-container-low/80 ring-1 ring-secondary/40">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                  placeholder={mode === "organizer" ? "e.g. Porto, Portugal" : "e.g. Puglia, Italy"}
                  className="flex-1 min-w-[180px] px-3 py-2 text-xs sm:text-sm rounded-xl border border-border-stone bg-surface-container-lowest focus:outline-none focus:border-secondary"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAdd}
                  className="px-4 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors"
                >
                  Add &amp; Approve
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="text-xs text-on-surface-variant hover:text-on-surface px-2 py-1.5"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="w-full py-2.5 px-4 rounded-2xl border border-dashed border-border-stone text-xs font-semibold text-secondary hover:bg-surface-container-low/80 hover:border-secondary/50 transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {mode === "organizer"
                    ? "Add another destination option"
                    : "Suggest another destination"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer toggle / leader line */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 px-1">
        {mode === "organizer" ? (
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-on-surface-variant hover:text-on-surface transition-colors">
            <input
              type="checkbox"
              disabled={disabled}
              checked={allowWriteIns}
              onChange={(e) => onToggleWriteIns?.(e.target.checked)}
              className="w-4 h-4 rounded accent-secondary border-border-stone"
            />
            <span className="font-medium">Allow friends to write in destinations during voting</span>
          </label>
        ) : (
          leader && (
            <span className="text-xs font-medium text-on-surface-variant">
              {leader.name.split(",")[0]} leads with{" "}
              {leader.votes + (votedIds.includes(leader.id) ? 1 : 0)} votes
            </span>
          )
        )}
      </div>
    </div>
  );
}
