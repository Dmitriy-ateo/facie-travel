"use client";

import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Clock,
  Coffee,
  Compass,
  ExternalLink,
  Lock,
  MapPin,
  Pencil,
  ThumbsUp,
  Ticket,
  TrainFront,
  Trash2,
  Unlock,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { sanitizeExternalHttpUrl } from "@/lib/affiliate/deeplinks";
import {
  canLockScheduleItem,
  canRemoveScheduleItem,
  canUpdateScheduleItem,
} from "@/lib/schedule-planner";
import type { ItineraryActivity, ItineraryDay, ScheduleCategory } from "@/lib/types";

interface ScheduleActivityCardProps {
  dayNumber: number;
  activity: ItineraryActivity;
  days: ItineraryDay[];
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: () => void;
  onRemove: () => void;
  onMoveDay: (toDay: number) => void;
  onReorder: (direction: "up" | "down") => void;
  onToggleVote: () => void;
  onToggleLock: () => void;
}

const CATEGORY_ICONS: Record<ScheduleCategory, LucideIcon> = {
  food: Utensils,
  sightseeing: Compass,
  activity: Ticket,
  transport: TrainFront,
  stay: BedDouble,
  downtime: Coffee,
};

const CATEGORY_LABELS: Record<ScheduleCategory, string> = {
  food: "Food & Drink",
  sightseeing: "Sightseeing",
  activity: "Activity",
  transport: "Transit",
  stay: "Stay",
  downtime: "Free Time",
};

function ScheduleActivityActions({
  dayNumber,
  days,
  hasVoted,
  voteCount,
  isLocked,
  canEdit,
  canLock,
  canRemove,
  canMoveUp,
  canMoveDown,
  onToggleVote,
  onReorder,
  onMoveDay,
  onEdit,
  onToggleLock,
  onRemove,
}: {
  dayNumber: number;
  days: ItineraryDay[];
  hasVoted: boolean;
  voteCount: number;
  isLocked: boolean;
  canEdit: boolean;
  canLock: boolean;
  canRemove: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggleVote: () => void;
  onReorder: (direction: "up" | "down") => void;
  onMoveDay: (toDay: number) => void;
  onEdit: () => void;
  onToggleLock: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap shrink-0 sm:justify-end">
      <button
        type="button"
        onClick={onToggleVote}
        aria-pressed={hasVoted}
        title="Vote on this stop"
        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
          hasVoted
            ? "bg-primary text-white shadow-2xs"
            : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
        }`}
      >
        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="tabular-nums">{voteCount}</span>
      </button>

      {canEdit && (
        <>
          <div className="inline-flex items-center rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 overflow-hidden">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={() => onReorder("up")}
              aria-label="Move stop up"
              className="p-1.5 text-on-surface-variant hover:text-on-surface disabled:opacity-35"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={() => onReorder("down")}
              aria-label="Move stop down"
              className="p-1.5 text-on-surface-variant hover:text-on-surface disabled:opacity-35 border-l border-border-stone/60"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>

          <select
            aria-label="Move stop to day"
            value={dayNumber}
            onChange={(e) => {
              const target = Number(e.target.value);
              if (target !== dayNumber) onMoveDay(target);
            }}
            className="px-2 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-[11px] font-semibold text-on-surface-variant"
          >
            <option value={0}>Ideas</option>
            {days.map((d) => (
              <option key={d.day} value={d.day}>
                Day {d.day}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onEdit}
            aria-label="Edit stop"
            className="p-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-primary"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </>
      )}

      {canLock && (
        <button
          type="button"
          onClick={onToggleLock}
          aria-label={isLocked ? "Unlock stop" : "Lock stop"}
          title={isLocked ? "Unlock stop" : "Lock stop"}
          className="p-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-secondary"
        >
          {isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
        </button>
      )}

      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove stop"
          title="Remove stop (Organizer only)"
          className="p-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-error"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function ScheduleActivityCard({
  dayNumber,
  activity,
  days,
  currency,
  currentUserId,
  isOrganizer,
  canMoveUp,
  canMoveDown,
  onEdit,
  onRemove,
  onMoveDay,
  onReorder,
  onToggleVote,
  onToggleLock,
}: ScheduleActivityCardProps) {
  const category: ScheduleCategory = activity.category ?? "sightseeing";
  const CategoryIcon = CATEGORY_ICONS[category] ?? Compass;
  const upvoters = activity.upvoterIds ?? [];
  const isLocked = activity.status === "locked";

  const safeHref = activity.bookingDealId
    ? `/api/go/${encodeURIComponent(activity.bookingDealId)}?src=schedule`
    : sanitizeExternalHttpUrl(activity.externalUrl);

  return (
    <article
      className={`rounded-2xl p-3.5 transition-all ring-1 ${
        isLocked
          ? "bg-secondary-container/20 ring-secondary/35"
          : "bg-surface-container-low/65 ring-border-stone/65 hover:ring-primary/35"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 flex items-center justify-center shrink-0 mt-0.5 text-primary">
            <CategoryIcon className="w-4 h-4" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-lowest ring-1 ring-border-stone/60 text-[11px] font-semibold text-on-surface">
                <Clock className="w-3 h-3 text-primary" aria-hidden="true" />
                {activity.time}
              </span>
              <span className="text-[11px] font-medium text-on-surface-variant">
                {CATEGORY_LABELS[category]}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  isLocked
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-surface-sandstone text-on-surface-variant"
                }`}
              >
                {isLocked ? "Locked" : "Proposed"}
              </span>
              {activity.estimatedCostPerPerson !== undefined && (
                <span className="text-[11px] font-semibold text-on-surface tabular-nums">
                  ~{activity.estimatedCostPerPerson} {currency}/pp
                </span>
              )}
            </div>

            <h4 className="font-display text-sm font-bold text-on-surface mt-1.5 break-words">
              {activity.title}
            </h4>

            {activity.description && (
              <p className="text-xs text-on-surface-variant mt-1 leading-relaxed break-words">
                {activity.description}
              </p>
            )}

            <div className="flex items-center gap-3 flex-wrap mt-2 text-[11px] text-on-surface-variant">
              {activity.location && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin className="w-3 h-3 text-tertiary shrink-0" aria-hidden="true" />
                  <span className="truncate">{activity.location}</span>
                </span>
              )}
              {activity.createdByName && (
                <span className="text-[10px] text-on-surface-variant/85">
                  Added by {activity.createdByName}
                </span>
              )}
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                >
                  Tickets / Details
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>

        <ScheduleActivityActions
          dayNumber={dayNumber}
          days={days}
          hasVoted={upvoters.includes(currentUserId)}
          voteCount={upvoters.length}
          isLocked={isLocked}
          canEdit={canUpdateScheduleItem(activity, currentUserId, isOrganizer)}
          canLock={canLockScheduleItem(isOrganizer)}
          canRemove={canRemoveScheduleItem(isOrganizer)}
          canMoveUp={canMoveUp}
          canMoveDown={canMoveDown}
          onToggleVote={onToggleVote}
          onReorder={onReorder}
          onMoveDay={onMoveDay}
          onEdit={onEdit}
          onToggleLock={onToggleLock}
          onRemove={onRemove}
        />
      </div>
    </article>
  );
}
