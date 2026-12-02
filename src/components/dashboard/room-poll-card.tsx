"use client";

import { CheckCircle2, Sparkles } from "lucide-react";
import type { TripPoll } from "@/lib/types";

interface RoomPollCardProps {
  poll: TripPoll;
  participantCount: number;
  currentUserId: string;
  isOrganizer: boolean;
  onVote: (optionId: string) => void;
  onLockWinner: () => void;
}

export function RoomPollCard({
  poll,
  participantCount,
  currentUserId,
  isOrganizer,
  onVote,
  onLockWinner,
}: RoomPollCardProps) {
  const totalVotes = poll.options.reduce((s, o) => s + o.voterUserIds.length, 0);

  return (
    <div
      id={`poll-${poll.id}`}
      className="p-3.5 rounded-xl bg-surface-sandstone border border-border-stone/70 flex flex-col gap-2.5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-warning-ochre flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" />
          {poll.status === "locked" ? "Poll Locked" : "Active Group Consensus"}
        </span>
        <span className="text-[11px] font-semibold text-tertiary">
          {totalVotes}/{participantCount} voted
        </span>
      </div>

      <div>
        <div className="font-display text-sm font-bold text-on-surface">{poll.title}</div>
        <p className="text-xs text-on-surface-variant mt-0.5">{poll.contextNote}</p>
      </div>

      <div className="flex flex-col gap-2">
        {poll.options.map((opt) => {
          const pct =
            participantCount > 0 ? Math.round((opt.voterUserIds.length / participantCount) * 100) : 0;
          const myVote = opt.voterUserIds.includes(currentUserId);
          const isWinner = poll.winningOptionId === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={poll.status === "locked"}
              onClick={() => onVote(opt.id)}
              className={`text-left flex flex-col gap-1 p-2.5 rounded-lg bg-surface-container-lowest transition-all border ${
                myVote || isWinner
                  ? "border-tertiary ring-1 ring-tertiary/30"
                  : "border-transparent hover:bg-surface-container-low"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
                  {myVote || isWinner ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-tertiary shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-outline shrink-0" />
                  )}
                  <span>{opt.label}</span>
                </span>
                <span className="text-[11px] font-bold text-tertiary shrink-0 tabular-nums">
                  {opt.voterUserIds.length} votes
                </span>
              </div>
              <div className="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-tertiary h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              {opt.voterNames.length > 0 && (
                <span className="text-[10px] text-on-surface-variant pl-5">
                  Voted: {opt.voterNames.join(", ")}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {poll.status === "open" && isOrganizer && (
        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-tertiary font-semibold flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            AI recommends leading option
          </span>
          <button
            type="button"
            onClick={onLockWinner}
            className="px-3 py-1 rounded-lg bg-tertiary text-white text-[11px] font-semibold hover:bg-tertiary-container transition-colors shadow-xs"
          >
            Lock Winner
          </button>
        </div>
      )}
    </div>
  );
}
