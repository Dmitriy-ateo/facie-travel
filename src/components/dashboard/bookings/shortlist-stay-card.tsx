"use client";

import { useState, type FormEvent } from "react";
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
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
import { computeStayBudgetFit } from "@/lib/affiliate/deeplinks";
import { computeNetVotes } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking, TripBookingNote } from "@/lib/types";

interface ShortlistStayCardProps {
  stay: TripBooking;
  isTopVoted: boolean;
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

function fitBadgeStyle(fitStatus: "fits" | "close" | "above"): string {
  if (fitStatus === "fits") return "bg-secondary-container text-on-secondary-container";
  if (fitStatus === "close") return "bg-surface-sandstone text-on-surface";
  return "bg-warning-ochre/15 text-warning-ochre";
}

function ShortlistCardHeader({
  stay,
  isFavorite,
  fit,
}: {
  stay: TripBooking;
  isFavorite: boolean;
  fit: { fitStatus: "fits" | "close" | "above"; fitLabel: string };
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div className="min-w-0 flex-1 flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {isFavorite && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-white text-[10px] font-bold uppercase tracking-wide">
              <Sparkles className="w-2.5 h-2.5" />
              Group Favorite
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full bg-surface-sandstone text-on-surface text-[10px] font-semibold">
            {stay.provider}
          </span>
          {stay.propertyType && (
            <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-[10px] font-medium">
              {stay.propertyType}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${fitBadgeStyle(fit.fitStatus)}`}
          >
            {fit.fitLabel}
          </span>
          {typeof stay.rating === "number" && (
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-surface-container-low text-[10px] font-semibold text-on-surface">
              <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
              {stay.rating.toFixed(1)}
            </span>
          )}
        </div>

        <h3 className="font-display text-base sm:text-lg font-bold text-on-surface leading-snug">
          {stay.title}
        </h3>

        <div className="flex items-center gap-3 flex-wrap text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-primary/80" />
            {stay.locationLabel}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {stay.checkInLabel}
            {stay.checkOutLabel ? ` → ${stay.checkOutLabel}` : ""}
            {stay.nights ? ` (${stay.nights}n)` : ""}
          </span>
          {stay.guestCapacity && (
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              Up to {stay.guestCapacity}
            </span>
          )}
          {stay.freeCancellationUntil && (
            <span className="inline-flex items-center gap-1 text-secondary font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Free cancel until {stay.freeCancellationUntil}
            </span>
          )}
        </div>

        {stay.proposedByName && (
          <div className="text-[11px] text-on-surface-variant">
            Added by <span className="font-semibold text-on-surface">{stay.proposedByName}</span>
          </div>
        )}
      </div>

      <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-stone/40 tabular-nums">
        <div className="font-display text-xl font-bold text-primary">
          {formatCurrencyExact(stay.perPersonCost, stay.currency)}
          <span className="text-xs font-medium text-on-surface-variant"> /pp</span>
        </div>
        <div className="text-xs text-on-surface-variant">
          {formatCurrencyExact(stay.totalCost, stay.currency)} total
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
    <>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${title}`}
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setConfirmRemove(true)}
        aria-label={`Remove ${title}`}
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </>
  );
}

export function ShortlistStayCard({
  stay,
  isTopVoted,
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
  const hasUpvoted = upvoters.includes(currentUserId);
  const hasDownvoted = downvoters.includes(currentUserId);
  const isFavorite = isTopVoted && computeNetVotes(stay) > 0;
  const fit = computeStayBudgetFit(stay.perPersonCost, floorCapPerPerson);
  const bookingHref = stay.affiliateDealId
    ? `/api/go/${stay.affiliateDealId}?src=shortlist`
    : stay.externalUrl;

  return (
    <article
      className={`rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-xs flex flex-col gap-3.5 transition-shadow ${
        isFavorite
          ? "ring-2 ring-secondary/60"
          : "ring-1 ring-border-stone/60 hover:ring-border-stone"
      }`}
    >
      <ShortlistCardHeader stay={stay} isFavorite={isFavorite} fit={fit} />

      {stay.amenities && stay.amenities.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {stay.amenities.slice(0, 6).map((a) => (
            <span
              key={a}
              className="px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface-variant text-[11px] font-medium"
            >
              {a}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-border-stone/40">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onVote(hasUpvoted ? "clear" : "up")}
            aria-pressed={hasUpvoted}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              hasUpvoted
                ? "bg-secondary text-white"
                : "bg-surface-sandstone/75 text-on-surface hover:bg-secondary-container/70"
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span className="tabular-nums">{upvoters.length}</span>
          </button>
          <button
            type="button"
            onClick={() => onVote(hasDownvoted ? "clear" : "down")}
            aria-pressed={hasDownvoted}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              hasDownvoted
                ? "bg-error/15 text-error ring-1 ring-error/40"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
            }`}
          >
            <ThumbsDown className="w-3.5 h-3.5" />
            <span className="tabular-nums">{downvoters.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface text-xs font-semibold transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="tabular-nums">{stay.notes?.length ?? 0}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {bookingHref && (
            <a
              href={bookingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface hover:bg-surface-container-high text-xs font-semibold transition-colors"
            >
              <span>View on {stay.provider}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Mark as Booked</span>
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
