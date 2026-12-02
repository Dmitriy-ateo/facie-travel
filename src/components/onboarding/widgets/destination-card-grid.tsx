"use client";

import { useState } from "react";
import {
  Footprints,
  PlusCircle,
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
  // Organizer controls
  allowWriteIns?: boolean;
  onToggleWriteIns?: (allowed: boolean) => void;
  onRemoveDestination?: (id: string) => void;
  onAddDestination?: (name: string) => void;
  // Invitee voting controls
  votedIds?: string[];
  onToggleVote?: (id: string) => void;
}

function HighlightIcon({ icon }: { icon: DestinationCandidate["highlightIcon"] }) {
  switch (icon) {
    case "restaurant":
      return <Utensils className="w-3.5 h-3.5 shrink-0" />;
    case "hiking":
      return <Footprints className="w-3.5 h-3.5 shrink-0" />;
    case "waves":
      return <Waves className="w-3.5 h-3.5 shrink-0" />;
    case "wine":
      return <Wine className="w-3.5 h-3.5 shrink-0" />;
    default:
      return <Sun className="w-3.5 h-3.5 shrink-0" />;
  }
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
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        {destinations.map((dest) => {
          const isVoted = votedIds.includes(dest.id);
          const displayedVotes = dest.votes + (mode === "invitee" && isVoted ? 1 : 0);

          return (
            <div
              key={dest.id}
              className={`group relative bg-surface-container-lowest rounded-xl p-3 transition-all flex flex-col justify-between shadow-xs ${
                mode === "invitee" && isVoted
                  ? "border-2 border-secondary"
                  : "border border-border-stone/90 hover:border-primary/50"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-on-surface">
                    {dest.name}
                  </span>
                  {mode === "organizer" ? (
                    <button
                      type="button"
                      aria-label={`Remove ${dest.name}`}
                      onClick={() => onRemoveDestination?.(dest.id)}
                      className="text-on-surface-variant hover:text-error transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                        displayedVotes >= 3
                          ? "bg-secondary-container text-on-secondary-container"
                          : "bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      <ThumbsUp className="w-2.5 h-2.5" /> {displayedVotes}
                    </span>
                  )}
                </div>

                <p className="text-[11px] font-medium text-on-surface-variant mt-0.5">
                  {dest.subRegion}
                </p>

                <div className="mt-2 text-[11px] text-on-surface leading-tight space-y-1">
                  <div className="flex items-center gap-1 text-secondary font-medium">
                    <HighlightIcon icon={dest.highlightIcon} />
                    <span>{dest.highlightText}</span>
                  </div>
                  <div className="text-on-surface-variant">{dest.summaryLine}</div>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-surface-container flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-primary tabular-nums">
                  ~{currencySymbol}
                  {dest.estimatedCostPerPerson.toLocaleString()} / pp
                </span>
                {mode === "organizer" ? (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                      dest.fitLabel === "Top Match"
                        ? "bg-secondary-container text-on-secondary-container"
                        : "bg-surface-sandstone text-on-surface"
                    }`}
                  >
                    {dest.fitLabel}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleVote?.(dest.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                      isVoted
                        ? "bg-secondary text-white"
                        : "bg-surface-sandstone text-on-surface-variant hover:bg-secondary hover:text-white"
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>{isVoted ? "Upvoted" : "Vote"}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-surface-container">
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
                  className="px-2.5 py-1 text-xs rounded-lg border border-border-stone bg-surface-container-lowest focus:outline-none focus:border-secondary"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAdd}
                  className="px-2.5 py-1 rounded-lg bg-secondary text-white text-xs font-semibold"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="text-xs text-on-surface-variant hover:text-on-surface px-1"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-1.5 text-[11px] text-secondary font-semibold hover:underline"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {mode === "organizer"
                    ? "Add another candidate destination"
                    : "Suggest alternative (e.g. Puglia)"}
                </span>
              </button>
            )}
          </div>
        )}

        {mode === "organizer" ? (
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allowWriteIns}
              onChange={(e) => onToggleWriteIns?.(e.target.checked)}
              className="w-4 h-4 rounded accent-secondary border-border-stone"
            />
            <span className="text-[11px] font-medium text-on-surface">
              Allow friends to write in destinations during quiz
            </span>
          </label>
        ) : (
          leader && (
            <span className="text-[11px] font-medium text-on-surface-variant">
              {leader.name.split(",")[0]} leads with {leader.votes + (votedIds.includes(leader.id) ? 1 : 0)}{" "}
              total votes
            </span>
          )
        )}
      </div>
    </div>
  );
}
