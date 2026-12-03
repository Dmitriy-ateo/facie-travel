"use client";

import { useState } from "react";
import {
  Footprints,
  Landmark,
  MapPin,
  Plus,
  Sparkles,
  Sun,
  ThumbsUp,
  Utensils,
  Waves,
  Wine,
  X,
} from "lucide-react";
import type { DestinationCandidate } from "@/lib/types";

interface DestinationCardGridProps {
  mode: "organizer" | "invitee";
  destinations: DestinationCandidate[];
  currencySymbol?: string;
  allowWriteIns?: boolean;
  onToggleWriteIns?: (allowed: boolean) => void;
  onRemoveDestination?: (id: string) => void;
  onAddDestination?: (name: string) => void;
  votedIds?: string[];
  onToggleVote?: (id: string) => void;
}

const CARD_ACCENTS = [
  "from-[#a13e27] via-[#c85a3a] to-[#e48854]",
  "from-[#00584d] via-[#006b5d] to-[#009688]",
  "from-[#3a4d5c] via-[#536878] to-[#7c8c99]",
  "from-[#8f4c1c] via-[#b86d28] to-[#d99543]",
];

const ICON_RULES: ReadonlyArray<{
  pattern: RegExp;
  render: () => React.ReactNode;
}> = [
  { pattern: /bath|thermal|spa|coast|sea|beach|island|water/, render: () => <Waves className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /castle|palace|old town|historic|architecture|culture|museum|grandeur/, render: () => <Landmark className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /market|christmas|winter|new year|magic|festival/, render: () => <Sparkles className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /hike|trail|walk|mountain|alps|ski/, render: () => <Footprints className="w-3.5 h-3.5 shrink-0" /> },
  { pattern: /wine|vineyard/, render: () => <Wine className="w-3.5 h-3.5 shrink-0" /> },
];

const FALLBACK_ICON_MAP: Record<DestinationCandidate["highlightIcon"], () => React.ReactNode> = {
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

export function DestinationCardGrid({
  mode,
  destinations,
  currencySymbol = "€",
  allowWriteIns = true,
  onToggleWriteIns,
  onRemoveDestination,
  onAddDestination,
  votedIds = [],
  onToggleVote,
}: DestinationCardGridProps) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");

  const handleAdd = () => {
    if (!newName.trim()) return;
    onAddDestination?.(newName.trim());
    setNewName("");
    setAdding(false);
  };

  const leader = [...destinations].sort((a, b) => b.votes - a.votes)[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {destinations.map((dest, idx) => {
          const isVoted = votedIds.includes(dest.id);
          const displayedVotes = dest.votes + (mode === "invitee" && isVoted ? 1 : 0);
          const isTopMatch = dest.fitLabel === "Top Match" || idx === 0;
          const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];

          return (
            <article
              key={dest.id}
              className={`group relative bg-surface-container-lowest rounded-2xl overflow-hidden transition-all duration-200 flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md ${
                mode === "invitee" && isVoted
                  ? "ring-2 ring-secondary shadow-sm"
                  : isTopMatch
                    ? "ring-1 ring-primary/30 shadow-sm"
                    : "ring-1 ring-border-stone/70 shadow-xs"
              }`}
            >
              {/* Curated editorial mood banner */}
              <div
                className={`relative bg-gradient-to-br ${accent} px-4 pt-3.5 pb-4 text-white`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  {mode === "organizer" ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide backdrop-blur-sm ${
                        isTopMatch
                          ? "bg-white text-on-surface shadow-xs"
                          : "bg-black/20 text-white/95"
                      }`}
                    >
                      {dest.fitLabel}
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm ${
                        displayedVotes >= 3
                          ? "bg-white text-secondary"
                          : "bg-black/20 text-white"
                      }`}
                    >
                      <ThumbsUp className="w-3 h-3" /> {displayedVotes}
                    </span>
                  )}

                  {mode === "organizer" && (
                    <button
                      type="button"
                      aria-label={`Remove ${dest.name}`}
                      onClick={() => onRemoveDestination?.(dest.id)}
                      className="w-6 h-6 rounded-full bg-black/20 text-white/85 hover:bg-black/40 hover:text-white flex items-center justify-center transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <h3 className="font-display text-lg font-bold tracking-tight leading-tight">
                  {dest.name}
                </h3>
                <p className="text-[11px] font-medium text-white/85 mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3 opacity-80 shrink-0" />
                  <span className="truncate">{dest.subRegion}</span>
                </p>
              </div>

              {/* Card body */}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-low text-secondary text-[11px] font-semibold max-w-full">
                    <ContextualHighlightIcon dest={dest} />
                    <span className="truncate">{dest.highlightText}</span>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-3">
                    {dest.summaryLine}
                  </p>
                </div>

                <div className="pt-3 border-t border-surface-container flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-on-surface-variant/75 block font-semibold">
                      Est. budget
                    </span>
                    <span className="font-display text-sm font-bold text-on-surface tabular-nums">
                      ~{currencySymbol}
                      {dest.estimatedCostPerPerson.toLocaleString("en-US")}
                      <span className="text-[11px] font-normal text-on-surface-variant"> /pp</span>
                    </span>
                  </div>

                  {mode === "invitee" && (
                    <button
                      type="button"
                      onClick={() => onToggleVote?.(dest.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        isVoted
                          ? "bg-secondary text-white shadow-xs"
                          : "bg-surface-sandstone text-on-surface hover:bg-secondary hover:text-white"
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{isVoted ? "Upvoted" : "Vote"}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Controls bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        {(mode === "organizer" || allowWriteIns) && (
          <div className="flex items-center gap-2">
            {adding ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                  placeholder={mode === "organizer" ? "e.g. Porto, Portugal" : "e.g. Puglia, Italy"}
                  className="px-3 py-1.5 text-xs rounded-xl border border-border-stone bg-surface-container-lowest focus:outline-none focus:border-secondary"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAdd}
                  className="px-3 py-1.5 rounded-xl bg-secondary text-white text-xs font-semibold"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="text-xs text-on-surface-variant hover:text-on-surface px-1.5"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low/90 ring-1 ring-border-stone/60 text-xs text-secondary font-semibold hover:bg-surface-sandstone transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {mode === "organizer" ? "Add destination" : "Suggest alternative"}
                </span>
              </button>
            )}
          </div>
        )}

        {mode === "organizer" ? (
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-on-surface-variant hover:text-on-surface transition-colors">
            <input
              type="checkbox"
              checked={allowWriteIns}
              onChange={(e) => onToggleWriteIns?.(e.target.checked)}
              className="w-4 h-4 rounded accent-secondary border-border-stone"
            />
            <span className="font-medium">Allow friends to write in destinations</span>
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
