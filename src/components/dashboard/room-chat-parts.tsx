"use client";

import { Check, Receipt, Sparkles, X } from "lucide-react";
import { ChatStayResultsCard } from "@/components/dashboard/bookings/chat-stay-results-card";
import {
  BookingActionCard,
  ExpenseActionCard,
} from "@/components/dashboard/room-item-action-cards";
import { TripDatesActionCard } from "@/components/dashboard/room-trip-dates-card";
import { RoomPollCard } from "@/components/dashboard/room-poll-card";
import { VoiceMessageBubble } from "@/components/dashboard/voice-message-bubble";
import type { NaturalExpenseDraft } from "@/lib/co-organizer";
import type { StayOptionInput } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripRoom } from "@/lib/types";

export interface PendingExpensePrompt {
  draft: NaturalExpenseDraft;
  originalMessage: string;
}

function renderMessageWithMentions(content: string, isMe: boolean) {
  const parts = content.split(/(@facie\b)/gi);
  return parts.map((part, idx) =>
    /^@facie$/i.test(part) ? (
      <span
        key={idx}
        className={`inline-block px-1.5 py-0.5 rounded-md font-semibold ${
          isMe
            ? "bg-white/20 text-white"
            : "bg-secondary-container text-on-secondary-container"
        }`}
      >
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function ExpenseConfirmationCard({
  pending,
  payerName,
  activeCount,
  onConfirm,
  onAskInstead,
  onDismiss,
}: {
  pending: PendingExpensePrompt;
  payerName: string;
  activeCount: number;
  onConfirm: () => void;
  onAskInstead: () => void;
  onDismiss: () => void;
}) {
  const { amount, currency, description } = pending.draft;
  const divisor = Math.max(1, activeCount);
  const perPerson = amount / divisor;

  return (
    <div className="rounded-xl bg-surface-sandstone/85 ring-1 ring-primary/25 p-3.5 flex flex-col gap-2.5 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center shrink-0">
            <Receipt className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-xs font-bold text-on-surface">Log shared expense?</div>
            <div className="text-[11px] text-on-surface-variant">
              Paid by {payerName} · split across {divisor}{" "}
              {divisor === 1 ? "traveler" : "travelers"}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label="Dismiss expense confirmation"
          onClick={onDismiss}
          className="p-1 rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container-lowest/70"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface-container-lowest border border-border-stone/50">
        <span className="text-xs font-semibold text-on-surface truncate">{description}</span>
        <div className="text-right shrink-0 tabular-nums">
          <div className="text-sm font-bold text-primary">
            {formatCurrencyExact(amount, currency)}
          </div>
          <div className="text-[10px] text-on-surface-variant">
            {formatCurrencyExact(perPerson, currency)}/pp
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold transition-colors"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Confirm &amp; add</span>
        </button>
        <button
          type="button"
          onClick={onAskInstead}
          className="py-1.5 px-3 rounded-lg bg-surface-container-lowest text-on-surface-variant hover:text-on-surface ring-1 ring-border-stone/60 text-xs font-semibold transition-colors"
        >
          Just ask Facie
        </button>
      </div>
    </div>
  );
}

export function ChatMessageList({
  trip,
  effectiveUserId,
  fallbackUserId,
  isOrganizer,
  hasPendingExpense,
  onVote,
  onLockWinner,
  onInsertMention,
  onSaveStayOption,
}: {
  trip: TripRoom;
  effectiveUserId: string;
  fallbackUserId: string;
  isOrganizer: boolean;
  hasPendingExpense: boolean;
  onVote: (pollId: string, optionId: string) => void;
  onLockWinner: (pollId: string) => void;
  onInsertMention: () => void;
  onSaveStayOption?: (input: StayOptionInput) => void;
}) {
  return (
    <>
      {trip.polls.map((poll) => (
        <RoomPollCard
          key={poll.id}
          poll={poll}
          participantCount={trip.participants.length}
          currentUserId={effectiveUserId}
          isOrganizer={isOrganizer}
          onVote={(optionId) => onVote(poll.id, optionId)}
          onLockWinner={() => onLockWinner(poll.id)}
        />
      ))}

      {trip.messages.map((msg) => {
        const isAi = msg.senderId === "ai_agent";
        const isMe = msg.senderId === effectiveUserId || msg.senderId === fallbackUserId;
        return (
          <div key={msg.id} className={`flex gap-2 items-end ${isMe ? "justify-end" : ""}`}>
            {!isMe && (
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  isAi
                    ? "bg-secondary-container text-on-secondary-container"
                    : "bg-primary/90 text-white"
                }`}
              >
                {isAi ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  msg.senderInitials || msg.senderName[0]
                )}
              </div>
            )}
            <div className={`flex flex-col gap-0.5 max-w-[84%] ${isMe ? "items-end" : ""}`}>
              <div className="flex items-center gap-1.5 px-1 text-[10px] text-on-surface-variant">
                <span className="font-semibold text-on-surface">
                  {isMe ? "You" : msg.senderName}
                </span>
                <span>· {msg.timestampLabel}</span>
              </div>
              <div
                className={`px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                  isMe
                    ? "bg-primary text-white rounded-br-xs"
                    : msg.cardType === "ledger_update"
                      ? "bg-secondary-container/40 ring-1 ring-secondary/30 text-on-surface rounded-bl-xs"
                      : isAi
                        ? "bg-surface-sandstone/70 ring-1 ring-border-stone/50 text-on-surface rounded-bl-xs"
                        : "bg-surface-container-low text-on-surface rounded-bl-xs"
                }`}
              >
                {msg.audioFileId ? (
                  <VoiceMessageBubble
                    tripConvexId={trip.convexId}
                    audioFileId={msg.audioFileId}
                    durationSec={msg.audioDurationSec}
                    transcript={msg.transcript}
                    isMe={isMe}
                  />
                ) : (
                  renderMessageWithMentions(msg.content, isMe)
                )}
              </div>
              {msg.cardType === "stay_search_results" && onSaveStayOption && (
                <ChatStayResultsCard
                  tripSlug={trip.slug}
                  rawPayload={msg.cardPayload}
                  existingBookings={trip.bookings}
                  onSaveCandidate={onSaveStayOption}
                />
              )}
              {msg.cardType === "booking_action" && (
                <BookingActionCard trip={trip} rawPayload={msg.cardPayload} />
              )}
              {msg.cardType === "expense_action" && (
                <ExpenseActionCard trip={trip} rawPayload={msg.cardPayload} />
              )}
              {msg.cardType === "trip_dates_action" && (
                <TripDatesActionCard
                  trip={trip}
                  isOrganizer={isOrganizer}
                  rawPayload={msg.cardPayload}
                />
              )}
            </div>
          </div>
        );
      })}

      {trip.messages.length <= 1 && !hasPendingExpense && (
        <div className="mx-auto my-2 px-3.5 py-2.5 rounded-xl bg-surface-container-low/80 border border-dashed border-border-stone/70 text-center max-w-[92%]">
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            Chat freely with your crew — Facie stays quiet unless you mention{" "}
            <button
              type="button"
              onClick={onInsertMention}
              className="font-semibold text-secondary hover:underline"
            >
              @facie
            </button>{" "}
            to ask for ideas, calculate spending, or log a shared cost.
          </p>
        </div>
      )}
    </>
  );
}
