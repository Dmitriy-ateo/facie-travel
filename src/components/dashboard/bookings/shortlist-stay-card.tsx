"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  MapPin,
  MessageSquare,
  Pencil,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  formatCleanProviderLabel,
  formatCompactCurrency,
  getProviderCoverGradient,
  getStayFitBadgeClass,
} from "@/components/dashboard/bookings/booking-ui-tokens";
import { computeStayBudgetFit } from "@/lib/affiliate/deeplinks";
import type { TripBooking, TripBookingNote } from "@/lib/types";

interface ShortlistStayCardProps {
  stay: TripBooking;
  leaderState: "sole" | "tied_pair" | "none";
  isBestValue: boolean;
  floorCapPerPerson: number;
  currentUserId: string;
  isOrganizer: boolean;
  canEdit: boolean;
  onVote: (vote: "up" | "down" | "clear") => void;
  onAddNote: (text: string) => void;
  onDeleteNote: (noteId: string) => void;
  onEdit: () => void;
  onRemove: () => void;
  onConfirm: () => void;
}

function StayVisualTile({
  stay,
  providerLabel,
}: {
  stay: TripBooking;
  providerLabel: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [stay.imageUrl]);

  if (stay.imageUrl && !imgFailed) {
    return (
      <div className="relative w-full sm:w-36 h-36 sm:h-auto sm:min-h-[118px] rounded-xl overflow-hidden shrink-0 bg-surface-sandstone">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={stay.imageUrl}
          alt={stay.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        {typeof stay.rating === "number" && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-surface-container-lowest/95 text-on-surface text-[11px] font-bold shadow-xs backdrop-blur-xs tabular-nums">
            <Star className="w-3 h-3 text-warning-ochre fill-warning-ochre" />
            {stay.rating.toFixed(1)}
          </span>
        )}
      </div>
    );
  }
  return (
    <div
      className={`w-full sm:w-32 h-24 sm:h-auto sm:min-h-[110px] rounded-xl bg-gradient-to-br ${getProviderCoverGradient(providerLabel)} text-white p-3 flex sm:flex-col items-center sm:items-start justify-between shrink-0`}
    >
      <div className="w-8 h-8 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center">
        <Building2 className="w-4 h-4" />
      </div>
      <div className="text-right sm:text-left">
        <div className="text-xs font-bold leading-tight">{providerLabel}</div>
        {stay.propertyType && (
          <div className="text-[10px] text-white/80 leading-tight truncate max-w-[110px]">
            {stay.propertyType}
          </div>
        )}
      </div>
    </div>
  );
}

function ShortlistCardBadges({
  stay,
  leaderState,
  isBestValue,
}: {
  stay: TripBooking;
  leaderState: "sole" | "tied_pair" | "none";
  isBestValue: boolean;
}) {
  const showInlineRating = !stay.imageUrl && typeof stay.rating === "number";
  const hasAny =
    leaderState !== "none" ||
    isBestValue ||
    Boolean(stay.freeCancellationUntil) ||
    showInlineRating;
  if (!hasAny) return null;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {leaderState === "sole" && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-white text-[10px] font-bold uppercase tracking-wide">
          <Sparkles className="w-2.5 h-2.5" />
          Crew Favorite
        </span>
      )}
      {leaderState === "tied_pair" && (
        <span className="px-2 py-0.5 rounded-full bg-secondary-container/75 text-on-secondary-container text-[10px] font-bold">
          Tied #1
        </span>
      )}
      {isBestValue && (
        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
          Best Value
        </span>
      )}
      {stay.freeCancellationUntil && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container/50 text-secondary text-[10px] font-semibold">
          <ShieldCheck className="w-3 h-3" />
          Free cancel until {stay.freeCancellationUntil}
        </span>
      )}
      {showInlineRating && (
        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-surface-sandstone/80 text-[10px] font-semibold text-on-surface tabular-nums">
          <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
          {stay.rating?.toFixed(1)}
        </span>
      )}
    </div>
  );
}

function ShortlistCardBody({
  stay,
  providerLabel,
  leaderState,
  isBestValue,
  fit,
}: {
  stay: TripBooking;
  providerLabel: string;
  leaderState: "sole" | "tied_pair" | "none";
  isBestValue: boolean;
  fit: { fitStatus: "fits" | "close" | "above"; fitLabel: string };
}) {
  const perNight = stay.nights && stay.nights > 0 ? stay.totalCost / stay.nights : null;

  return (
    <div className="flex flex-col sm:flex-row gap-3.5">
      <StayVisualTile stay={stay} providerLabel={providerLabel} />

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <ShortlistCardBadges stay={stay} leaderState={leaderState} isBestValue={isBestValue} />

          <h3 className="font-display text-base font-bold text-on-surface leading-snug">
            {stay.title}
          </h3>

          <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-on-surface-variant">
            <span className="inline-flex items-center gap-1 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-primary/75 shrink-0" />
              <span className="truncate max-w-[230px]">{stay.locationLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              {stay.checkInLabel}
              {stay.checkOutLabel ? ` → ${stay.checkOutLabel}` : ""}
              {stay.nights ? ` (${stay.nights}n)` : ""}
            </span>
            {stay.guestCapacity && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Users className="w-3.5 h-3.5 shrink-0" />
                {stay.guestCapacity}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap text-[11px] text-on-surface-variant/85">
            <span className="font-medium text-on-surface-variant">{providerLabel}</span>
            {stay.proposedByName && (
              <>
                <span aria-hidden="true">·</span>
                <span>Added by {stay.proposedByName}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-stone/40 tabular-nums">
          <div className="flex flex-col sm:items-end">
            <div className="font-display text-xl font-bold text-on-surface leading-tight">
              {formatCompactCurrency(stay.perPersonCost, stay.currency)}
              <span className="text-[11px] font-medium text-on-surface-variant"> /pp</span>
            </div>
            <div className="text-[11px] text-on-surface-variant">
              {formatCompactCurrency(stay.totalCost, stay.currency)} total
              {perNight ? ` · ${formatCompactCurrency(perNight, stay.currency)}/nt` : ""}
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStayFitBadgeClass(fit.fitStatus)}`}
          >
            {fit.fitLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

function ShortlistNotesPanel({
  notes,
  currentUserId,
  isOrganizer,
  onAddNote,
  onDeleteNote,
}: {
  notes: TripBookingNote[];
  currentUserId: string;
  isOrganizer: boolean;
  onAddNote: (text: string) => void;
  onDeleteNote: (noteId: string) => void;
}) {
  const [noteDraft, setNoteDraft] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = noteDraft.trim();
    if (!clean) return;
    onAddNote(clean);
    setNoteDraft("");
  };

  return (
    <div className="rounded-xl bg-surface-container-low/70 p-3 flex flex-col gap-2 border border-border-stone/40">
      {notes.length === 0 ? (
        <p className="text-[11px] text-on-surface-variant">
          No crew notes yet. Share pros, cons, or location tips below.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {notes.map((note) => {
            const canDeleteNote = isOrganizer || note.userId === currentUserId;
            return (
              <div
                key={note.id}
                className="flex items-start justify-between gap-2 text-xs bg-surface-container-lowest rounded-lg px-2.5 py-1.5 border border-border-stone/40"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-on-surface">{note.userName}: </span>
                  <span className="text-on-surface-variant break-words">{note.text}</span>
                </div>
                {canDeleteNote && (
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label="Delete note"
                    className="p-0.5 text-on-surface-variant hover:text-error shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-1.5 pt-0.5">
        <input
          type="text"
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Add a note (e.g. '5 min to market, great terrace')..."
          className="flex-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-border-stone/60 text-xs text-on-surface focus:outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={!noteDraft.trim()}
          aria-label="Post note"
          className="p-1.5 rounded-lg bg-primary text-white hover:bg-on-primary-fixed-variant disabled:opacity-40"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}

function ShortlistEditControls({
  title,
  onEdit,
  onRemove,
}: {
  title: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [confirmRemove, setConfirmRemove] = useState(false);

  if (confirmRemove) {
    return (
      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-error/10 ring-1 ring-error/30">
        <button
          type="button"
          onClick={() => {
            setConfirmRemove(false);
            onRemove();
          }}
          className="text-[11px] font-bold text-error hover:underline px-1"
        >
          Remove?
        </button>
        <button
          type="button"
          onClick={() => setConfirmRemove(false)}
          aria-label="Cancel removal"
          className="p-0.5 text-on-surface-variant hover:text-on-surface"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-0.5 pl-1 border-l border-border-stone/45">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${title}`}
        title="Edit details"
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setConfirmRemove(true)}
        aria-label={`Remove ${title}`}
        title="Remove from shortlist"
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function ShortlistVoteControls({
  title,
  upCount,
  downCount,
  hasUpvoted,
  hasDownvoted,
  notesCount,
  notesOpen,
  onVote,
  onToggleNotes,
}: {
  title: string;
  upCount: number;
  downCount: number;
  hasUpvoted: boolean;
  hasDownvoted: boolean;
  notesCount: number;
  notesOpen: boolean;
  onVote: (vote: "up" | "down" | "clear") => void;
  onToggleNotes: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        role="group"
        aria-label={`Vote on ${title}`}
        className="inline-flex items-center rounded-xl ring-1 ring-border-stone/65 overflow-hidden bg-surface-container-lowest"
      >
        <button
          type="button"
          onClick={() => onVote(hasUpvoted ? "clear" : "up")}
          aria-pressed={hasUpvoted}
          title={hasUpvoted ? "Remove your upvote" : "Upvote this stay"}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            hasUpvoted
              ? "bg-secondary text-white"
              : "text-on-surface hover:bg-secondary-container/60"
          }`}
        >
          <ThumbsUp className="w-3.5 h-3.5" />
          <span className="tabular-nums">{upCount}</span>
        </button>
        <button
          type="button"
          onClick={() => onVote(hasDownvoted ? "clear" : "down")}
          aria-pressed={hasDownvoted}
          title={hasDownvoted ? "Remove your downvote" : "Downvote this stay"}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border-l border-border-stone/50 transition-colors ${
            hasDownvoted
              ? "bg-error/15 text-error"
              : "text-on-surface-variant hover:bg-surface-container-high"
          }`}
        >
          <ThumbsDown className="w-3.5 h-3.5" />
          <span className="tabular-nums">{downCount}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleNotes}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
          notesOpen
            ? "bg-surface-sandstone text-on-surface"
            : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
        }`}
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span className="tabular-nums">
          {notesCount === 0 ? "Note" : `${notesCount} ${notesCount === 1 ? "note" : "notes"}`}
        </span>
      </button>
    </div>
  );
}

export function ShortlistStayCard({
  stay,
  leaderState,
  isBestValue,
  floorCapPerPerson,
  currentUserId,
  isOrganizer,
  canEdit,
  onVote,
  onAddNote,
  onDeleteNote,
  onEdit,
  onRemove,
  onConfirm,
}: ShortlistStayCardProps) {
  const [notesOpen, setNotesOpen] = useState((stay.notes?.length ?? 0) > 0);
  const upvoters = stay.upvoterIds ?? [];
  const downvoters = stay.downvoterIds ?? [];
  const isSoleLeader = leaderState === "sole";
  const fit = computeStayBudgetFit(stay.perPersonCost, floorCapPerPerson);
  const providerLabel = formatCleanProviderLabel(stay.provider);
  const bookingHref = stay.affiliateDealId
    ? `/api/go/${stay.affiliateDealId}?src=shortlist`
    : stay.externalUrl;

  return (
    <article
      className={`rounded-2xl bg-surface-container-lowest p-4 shadow-xs flex flex-col gap-3 transition-all ${
        isSoleLeader
          ? "ring-2 ring-secondary/55 shadow-sm"
          : "ring-1 ring-border-stone/60 hover:ring-border-stone"
      }`}
    >
      <ShortlistCardBody
        stay={stay}
        providerLabel={providerLabel}
        leaderState={leaderState}
        isBestValue={isBestValue}
        fit={fit}
      />

      <div className="flex items-center justify-between gap-2 flex-wrap pt-2.5 border-t border-border-stone/40">
        <ShortlistVoteControls
          title={stay.title}
          upCount={upvoters.length}
          downCount={downvoters.length}
          hasUpvoted={upvoters.includes(currentUserId)}
          hasDownvoted={downvoters.includes(currentUserId)}
          notesCount={stay.notes?.length ?? 0}
          notesOpen={notesOpen}
          onVote={onVote}
          onToggleNotes={() => setNotesOpen((v) => !v)}
        />

        <div className="flex items-center gap-1.5 flex-wrap">
          {bookingHref && (
            <a
              href={bookingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-sandstone/85 text-on-surface hover:bg-surface-container-high text-xs font-semibold transition-colors"
            >
              <span>Check on {providerLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              isSoleLeader
                ? "bg-primary text-white hover:bg-on-primary-fixed-variant shadow-2xs"
                : "ring-1 ring-primary/35 text-primary hover:bg-primary hover:text-white"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Mark Booked</span>
          </button>
          {canEdit && (
            <ShortlistEditControls title={stay.title} onEdit={onEdit} onRemove={onRemove} />
          )}
        </div>
      </div>

      {notesOpen && (
        <ShortlistNotesPanel
          notes={stay.notes ?? []}
          currentUserId={currentUserId}
          isOrganizer={isOrganizer}
          onAddNote={(text) => {
            onAddNote(text);
            setNotesOpen(true);
          }}
          onDeleteNote={onDeleteNote}
        />
      )}
    </article>
  );
}
