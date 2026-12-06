"use client";

import { useState, type FormEvent } from "react";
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
import { computeStayBudgetFit } from "@/lib/affiliate/deeplinks";
import { computeNetVotes } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking, TripBookingNote } from "@/lib/types";

interface ShortlistStayCardProps {
  stay: TripBooking;
  isTopVoted: boolean;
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

function fitBadgeStyle(fitStatus: "fits" | "close" | "above"): string {
  if (fitStatus === "fits") return "bg-secondary-container/80 text-on-secondary-container";
  if (fitStatus === "close") return "bg-surface-sandstone text-on-surface";
  return "bg-warning-ochre/15 text-warning-ochre";
}

function providerAccent(provider: string): string {
  const p = provider.toLowerCase();
  if (p.includes("booking")) return "from-[#003B95]/90 to-[#0A53C2]/80";
  if (p.includes("vrbo")) return "from-[#153E5C]/90 to-[#27668F]/80";
  if (p.includes("airbnb")) return "from-[#E04F5F]/90 to-[#C83E52]/80";
  if (p.includes("expedia")) return "from-[#1F2A56]/90 to-[#36488A]/80";
  if (p.includes("agoda")) return "from-[#C9443A]/90 to-[#E06458]/80";
  return "from-primary/85 to-on-primary-fixed-variant/85";
}

function StayVisualTile({ stay }: { stay: TripBooking }) {
  if (stay.imageUrl) {
    return (
      <div className="relative w-full sm:w-28 h-28 sm:h-auto sm:min-h-[112px] rounded-xl overflow-hidden shrink-0 bg-surface-sandstone">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={stay.imageUrl} alt={stay.title} className="w-full h-full object-cover" />
        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-semibold backdrop-blur-xs">
          {stay.provider}
        </span>
      </div>
    );
  }
  return (
    <div
      className={`w-full sm:w-24 h-20 sm:h-auto sm:min-h-[104px] rounded-xl bg-gradient-to-br ${providerAccent(stay.provider)} text-white p-3 flex sm:flex-col items-center sm:items-start justify-between shrink-0`}
    >
      <div className="w-8 h-8 rounded-lg bg-white/15 backdrop-blur-xs flex items-center justify-center">
        <Building2 className="w-4 h-4" />
      </div>
      <div className="text-right sm:text-left">
        <div className="text-[11px] font-bold leading-tight">{stay.provider}</div>
        {stay.propertyType && (
          <div className="text-[10px] text-white/80 leading-tight truncate max-w-[110px]">
            {stay.propertyType}
          </div>
        )}
      </div>
    </div>
  );
}

function ShortlistCardBody({
  stay,
  isFavorite,
  isBestValue,
  fit,
}: {
  stay: TripBooking;
  isFavorite: boolean;
  isBestValue: boolean;
  fit: { fitStatus: "fits" | "close" | "above"; fitLabel: string };
}) {
  return (
    <div className="flex flex-col sm:flex-row gap-3.5">
      <StayVisualTile stay={stay} />

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isFavorite && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-white text-[10px] font-bold uppercase tracking-wide">
                <Sparkles className="w-2.5 h-2.5" />
                Top Voted
              </span>
            )}
            {isBestValue && !isFavorite && (
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                Best Value
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${fitBadgeStyle(fit.fitStatus)}`}
            >
              {fit.fitLabel}
            </span>
            {typeof stay.rating === "number" && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-surface-sandstone/80 text-[10px] font-semibold text-on-surface">
                <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
                {stay.rating.toFixed(1)}
              </span>
            )}
          </div>

          <h3 className="font-display text-base font-bold text-on-surface leading-snug">
            {stay.title}
          </h3>

          <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-primary/75 shrink-0" />
              <span className="truncate max-w-[200px]">{stay.locationLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              {stay.checkInLabel}
              {stay.checkOutLabel ? ` → ${stay.checkOutLabel}` : ""}
              {stay.nights ? ` (${stay.nights}n)` : ""}
            </span>
            {stay.guestCapacity && (
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 shrink-0" />
                {stay.guestCapacity}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap text-[11px] text-on-surface-variant">
            {stay.freeCancellationUntil && (
              <span className="inline-flex items-center gap-1 text-secondary font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Free cancel until {stay.freeCancellationUntil}
              </span>
            )}
            {stay.proposedByName && <span>Saved by {stay.proposedByName}</span>}
          </div>
        </div>

        <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-0.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-stone/40 tabular-nums">
          <div className="font-display text-xl font-bold text-on-surface">
            {formatCurrencyExact(stay.perPersonCost, stay.currency)}
            <span className="text-[11px] font-medium text-on-surface-variant"> /pp</span>
          </div>
          <div className="text-[11px] text-on-surface-variant">
            {formatCurrencyExact(stay.totalCost, stay.currency)} total
          </div>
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
  const hasUpvoted = upvoters.includes(currentUserId);
  const hasDownvoted = downvoters.includes(currentUserId);
  const isFavorite = isTopVoted && computeNetVotes(stay) > 0;
  const fit = computeStayBudgetFit(stay.perPersonCost, floorCapPerPerson);
  const bookingHref = stay.affiliateDealId
    ? `/api/go/${stay.affiliateDealId}?src=shortlist`
    : stay.externalUrl;

  return (
    <article
      className={`rounded-2xl bg-surface-container-lowest p-4 shadow-xs flex flex-col gap-3 transition-shadow ${
        isFavorite
          ? "ring-2 ring-secondary/55"
          : "ring-1 ring-border-stone/60 hover:ring-border-stone"
      }`}
    >
      <ShortlistCardBody stay={stay} isFavorite={isFavorite} isBestValue={isBestValue} fit={fit} />

      <div className="flex items-center justify-between gap-2 flex-wrap pt-2.5 border-t border-border-stone/40">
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
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface hover:bg-surface-container-high text-xs font-semibold transition-colors"
            >
              <span>Book on {stay.provider}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold transition-colors"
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
