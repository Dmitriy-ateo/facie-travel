"use client";

import {
  ArrowDown,
  ArrowUp,
  BedDouble,
  Check,
  ChevronDown,
  Clock,
  Coffee,
  Compass,
  ExternalLink,
  Lightbulb,
  Lock,
  MapPin,
  MoreHorizontal,
  Pencil,
  ThumbsUp,
  Ticket,
  TrainFront,
  Trash2,
  Unlock,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { useDismissibleMenu } from "@/components/dashboard/schedule/use-dismissible-menu";
import { useTranslations } from "next-intl";
import { sanitizeExternalHttpUrl } from "@/lib/affiliate/deeplinks";
import {
  canLockScheduleItem,
  canRemoveScheduleItem,
  canUpdateScheduleItem,
  resolveActivityCreatorName,
} from "@/lib/schedule-planner";
import type {
  ItineraryActivity,
  ItineraryDay,
  ScheduleCategory,
  TripParticipant,
} from "@/lib/types";

interface ScheduleActivityCardProps {
  dayNumber: number;
  activity: ItineraryActivity;
  days: ItineraryDay[];
  currency: string;
  participants?: TripParticipant[];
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

const CATEGORY_KEYS: Record<
  ScheduleCategory,
  "catFood" | "catSightseeing" | "catActivity" | "catTransport" | "catStay" | "catDowntime"
> = {
  food: "catFood",
  sightseeing: "catSightseeing",
  activity: "catActivity",
  transport: "catTransport",
  stay: "catStay",
  downtime: "catDowntime",
};

function ActivityOverflowMenu({
  isIdeasBacklog,
  isLocked,
  canEdit,
  canLock,
  canRemove,
  canMoveUp,
  canMoveDown,
  onEdit,
  onToggleLock,
  onReorder,
  onRemove,
}: {
  isIdeasBacklog: boolean;
  isLocked: boolean;
  canEdit: boolean;
  canLock: boolean;
  canRemove: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: () => void;
  onToggleLock: () => void;
  onReorder: (direction: "up" | "down") => void;
  onRemove: () => void;
}) {
  const t = useTranslations("schedule");
  const tCommon = useTranslations("common");
  const { open, setOpen, containerRef } = useDismissibleMenu();

  const showReorder = !isIdeasBacklog && canEdit && (canMoveUp || canMoveDown);
  const showLock = !isIdeasBacklog && canLock;
  if (!canEdit && !showLock && !canRemove) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="More stop actions"
        aria-expanded={open}
        className="p-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors"
      >
        <MoreHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-40 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-lg p-1 z-30 flex flex-col gap-0.5 text-xs">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 font-medium text-on-surface flex items-center gap-2"
            >
              <Pencil className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
              {t("editDetails")}
            </button>
          )}
          {showReorder && canMoveUp && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onReorder("up");
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 font-medium text-on-surface flex items-center gap-2"
            >
              <ArrowUp className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
              {t("moveUp")}
            </button>
          )}
          {showReorder && canMoveDown && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onReorder("down");
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 font-medium text-on-surface flex items-center gap-2"
            >
              <ArrowDown className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
              {t("moveDown")}
            </button>
          )}
          {showLock && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onToggleLock();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 font-medium text-on-surface flex items-center gap-2"
            >
              {isLocked ? (
                <Unlock className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              )}
              {isLocked ? t("unlockStop") : t("lockStop")}
            </button>
          )}
          {canRemove && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onRemove();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-error/10 font-medium text-error flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {tCommon("remove")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ScheduleDayPickerMenu({
  dayNumber,
  days,
  onMoveDay,
}: {
  dayNumber: number;
  days: ItineraryDay[];
  onMoveDay: (toDay: number) => void;
}) {
  const t = useTranslations("schedule");
  const { open, setOpen, containerRef } = useDismissibleMenu();
  const isIdeasBacklog = dayNumber === 0;
  const triggerLabel = isIdeasBacklog ? t("scheduleAction") : t("dayNumber", { day: dayNumber });

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={isIdeasBacklog ? "Schedule idea onto a day" : "Move stop to another day"}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          isIdeasBacklog
            ? "bg-primary/10 text-primary hover:bg-primary/15"
            : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70"
        }`}
      >
        <span>{triggerLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-48 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-lg p-1 z-30 flex flex-col gap-0.5 text-xs"
        >
          {days.map((d) => {
            const isCurrent = d.day === dayNumber;
            return (
              <button
                key={d.day}
                type="button"
                role="menuitemradio"
                aria-checked={isCurrent}
                onClick={() => {
                  setOpen(false);
                  if (!isCurrent) onMoveDay(d.day);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium flex items-center justify-between gap-2 transition-colors ${
                  isCurrent
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-on-surface hover:bg-surface-sandstone/70"
                }`}
              >
                <span className="truncate">
                  {t("dayNumber", { day: d.day })} · {d.dateLabel}
                </span>
                {isCurrent && <Check className="w-3.5 h-3.5 shrink-0 text-primary" aria-hidden="true" />}
              </button>
            );
          })}
          {!isIdeasBacklog && (
            <>
              <div className="my-0.5 h-px bg-border-stone/60" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onMoveDay(0);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 font-medium text-on-surface-variant hover:text-on-surface flex items-center gap-2 transition-colors"
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {t("moveToIdeas")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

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
  const isIdeasBacklog = dayNumber === 0;

  return (
    <div className="flex items-center gap-1.5 shrink-0 sm:justify-end">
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
        <ScheduleDayPickerMenu dayNumber={dayNumber} days={days} onMoveDay={onMoveDay} />
      )}

      <ActivityOverflowMenu
        isIdeasBacklog={isIdeasBacklog}
        isLocked={isLocked}
        canEdit={canEdit}
        canLock={canLock}
        canRemove={canRemove}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        onEdit={onEdit}
        onToggleLock={onToggleLock}
        onReorder={onReorder}
        onRemove={onRemove}
      />
    </div>
  );
}

export function ScheduleActivityCard({
  dayNumber,
  activity,
  days,
  currency,
  participants = [],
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
  const t = useTranslations("schedule");
  const isIdeasBacklog = dayNumber === 0;
  const category: ScheduleCategory = activity.category ?? "sightseeing";
  const CategoryIcon = CATEGORY_ICONS[category] ?? Compass;
  const upvoters = activity.upvoterIds ?? [];
  const isLocked = activity.status === "locked";
  const creatorLabel = resolveActivityCreatorName(activity, participants, currentUserId);

  const safeHref = activity.bookingDealId
    ? `/api/go/${encodeURIComponent(activity.bookingDealId)}?src=schedule`
    : sanitizeExternalHttpUrl(activity.externalUrl);

  return (
    <article
      className={`rounded-2xl p-3.5 transition-all ring-1 ${
        isLocked
          ? "bg-secondary-container/20 ring-secondary/35"
          : "bg-surface-container-lowest ring-border-stone/60 hover:ring-primary/35"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-surface-sandstone/70 flex items-center justify-center shrink-0 mt-0.5 text-primary">
            <CategoryIcon className="w-4 h-4" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-display text-sm font-bold text-on-surface leading-snug break-words">
                {activity.title}
              </h4>
              {isLocked && !isIdeasBacklog && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-semibold shrink-0">
                  <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                  {t("locked")}
                </span>
              )}
            </div>

            {activity.description && (
              <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed break-words">
                {activity.description}
              </p>
            )}

            <div className="flex items-center gap-x-2.5 gap-y-1 flex-wrap mt-1.5 text-[11px] text-on-surface-variant">
              {!isIdeasBacklog && activity.time && (
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-on-surface tabular-nums">
                  <Clock className="w-3 h-3 text-primary" aria-hidden="true" />
                  {activity.time}
                </span>
              )}
              <span>{t(CATEGORY_KEYS[category])}</span>
              {activity.estimatedCostPerPerson !== undefined && (
                <span className="font-semibold text-on-surface tabular-nums">
                  ~{activity.estimatedCostPerPerson} {currency}/pp
                </span>
              )}
              {activity.location && (
                <span className="inline-flex items-center gap-1 min-w-0">
                  <MapPin className="w-3 h-3 text-tertiary shrink-0" aria-hidden="true" />
                  <span className="truncate">{activity.location}</span>
                </span>
              )}
              {creatorLabel && (
                <span className="text-on-surface-variant/80">
                  {creatorLabel === "You" ? t("byYou") : t("byAuthor", { name: creatorLabel })}
                </span>
              )}
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                >
                  {t("tickets")}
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
