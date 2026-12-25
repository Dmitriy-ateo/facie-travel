"use client";

import { useConvex } from "convex/react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { AtSign, Lock, MessageCircle, Send, Sparkles } from "lucide-react";
import {
  VoiceRecorderControl,
  type RecordedVoiceDraft,
} from "@/components/dashboard/voice-recorder-button";
import { TravelLoadingGif } from "@/components/ui/travel-loading-gif";
import { uploadVoiceNoteToConvex } from "@/lib/convex-sync";
import { useTranslations } from "next-intl";
import {
  ChatMessageList,
  ExpenseConfirmationCard,
  type PendingExpensePrompt,
} from "@/components/dashboard/room-chat-parts";
import {
  extractNaturalExpenseIntent,
  shouldTriggerCoOrganizer,
  type NaturalExpenseDraft,
} from "@/lib/co-organizer";
import {
  formatCurrencyExact,
  resolveHostDisplay,
  type ViewerIdentity,
} from "@/lib/trip-card-display";
import { useFacieStore } from "@/lib/store";
import type { TripRoom } from "@/lib/types";

const QUICK_ASK_CHIPS = [
  { key: "chipFindStays", prompt: "@facie Find places to stay for our dates and group size" },
  { key: "chipDinnerIdeas", prompt: "@facie Suggest a great dinner spot within our group budget" },
  { key: "chipTripRecap", prompt: "@facie Summarize where our group stands right now" },
  { key: "chipSpendingCheck", prompt: "@facie Please calculate our shared spending so far" },
] as const;

function RoomChatComposer({
  inputRef,
  chatInput,
  aiThinking,
  aiError,
  mentionsFacie,
  showMentionHint,
  onInputChange,
  onKeyDown,
  onSubmit,
  onInsertMention,
  onQuickAsk,
  onSendVoice,
  onVoiceError,
  voiceSending,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  chatInput: string;
  aiThinking: boolean;
  aiError: string | null;
  mentionsFacie: boolean;
  showMentionHint: boolean;
  onInputChange: (value: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  onSubmit: (e: FormEvent) => void;
  onInsertMention: () => void;
  onQuickAsk: (prompt: string) => void;
  onSendVoice: (draft: RecordedVoiceDraft) => Promise<boolean>;
  onVoiceError: (msg: string | null) => void;
  voiceSending: boolean;
}) {
  const tChat = useTranslations("chat");
  return (
    <div className="relative p-3 bg-surface-container-lowest border-t border-border-stone/50 flex flex-col gap-2">
      {showMentionHint && (
        <div className="absolute bottom-full left-3 right-3 mb-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-lg p-1 z-20">
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onInsertMention();
            }}
            className="w-full px-2.5 py-2 rounded-lg hover:bg-surface-sandstone/70 flex items-center justify-between gap-2 text-left transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <div>
                <div className="text-xs font-bold text-on-surface">@facie</div>
                <div className="text-[10px] text-on-surface-variant">
                  {tChat("mentionHintDesc")}
                </div>
              </div>
            </div>
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-sandstone text-on-surface-variant">
              Tab
            </kbd>
          </button>
        </div>
      )}

      {aiError && (
        <p role="alert" className="text-[11px] font-semibold text-error px-1">
          {aiError}
        </p>
      )}

      {mentionsFacie && (
        <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-secondary">
          <Sparkles className="w-3 h-3" />
          <span>{tChat("aiWillReply")}</span>
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {QUICK_ASK_CHIPS.map((chip) => (
          <button
            key={chip.key}
            type="button"
            disabled={aiThinking}
            onClick={() => onQuickAsk(chip.prompt)}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-sandstone/75 hover:bg-secondary-container/60 text-[11px] font-medium text-on-surface transition-colors disabled:opacity-50"
          >
            <AtSign className="w-3 h-3 text-secondary" />
            <span>{tChat(chip.key)}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <VoiceRecorderControl
          disabled={aiThinking}
          sending={voiceSending}
          onSendVoice={onSendVoice}
          onError={onVoiceError}
        />
        <form onSubmit={onSubmit} className="flex-1 min-w-0 flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={chatInput}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={tChat("placeholder")}
            aria-label={tChat("title")}
            className={`flex-1 min-w-0 px-3 py-2 rounded-xl bg-surface-container-low text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none transition-all ${
              mentionsFacie
                ? "ring-2 ring-secondary/50 bg-surface-container-lowest"
                : "ring-1 ring-border-stone/50 focus:ring-2 focus:ring-primary/30"
            }`}
          />
          <button
            type="submit"
            disabled={!chatInput.trim() || aiThinking}
            aria-label="Send message"
            className={`w-9 h-9 rounded-xl text-white transition-colors flex items-center justify-center shrink-0 disabled:opacity-45 ${
              mentionsFacie
                ? "bg-secondary hover:bg-on-secondary-container"
                : "bg-primary hover:bg-on-primary-fixed-variant"
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      <div className="flex items-center justify-between px-1 text-[10px] text-on-surface-variant">
        <span>{tChat("footerAskAi")}</span>
        <span className="text-secondary font-medium inline-flex items-center gap-1">
          <Lock className="w-3 h-3" /> {tChat("footerPrivateBudgets")}
        </span>
      </div>
    </div>
  );
}

async function persistAndRouteVoiceMessage(params: {
  convex: ReturnType<typeof useConvex>;
  trip: TripRoom;
  voiceDraft: RecordedVoiceDraft;
  addRoomMessage: ReturnType<typeof useFacieStore>["addRoomMessage"];
  setPendingExpense: (p: PendingExpensePrompt) => void;
  invokeAi: (prompt: string) => Promise<void>;
}) {
  const { convex, trip, voiceDraft, addRoomMessage, setPendingExpense, invokeAi } = params;
  const storageId = await uploadVoiceNoteToConvex(convex, trip, voiceDraft.blob, voiceDraft.mimeType);
  const text = voiceDraft.transcript.trim();
  addRoomMessage(trip.slug, text || "Voice message", false, {
    audioFileId: storageId ?? undefined,
    audioMimeType: voiceDraft.mimeType,
    audioDurationSec: voiceDraft.durationSec,
    transcript: text || undefined,
  });
  if (!text) return;
  const expenseIntent = extractNaturalExpenseIntent(text, trip.currency);
  if (expenseIntent) setPendingExpense({ draft: expenseIntent, originalMessage: text });
  else if (shouldTriggerCoOrganizer(text)) void invokeAi(text);
}

function RoomChatHeader({
  isInbox,
  headerLeading,
  headerTitle,
  headerSubtitle,
  headerActions,
  participants,
  activeCount,
  onInsertMention,
}: {
  isInbox: boolean;
  headerLeading?: ReactNode;
  headerTitle?: string;
  headerSubtitle?: string;
  headerActions?: ReactNode;
  participants: TripRoom["participants"];
  activeCount: number;
  onInsertMention: () => void;
}) {
  const tChat = useTranslations("chat");
  const tCommon = useTranslations("common");
  return (
    <div className="px-4 py-3.5 bg-surface-container-lowest border-b border-outline-variant/70 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {headerLeading}
        {!isInbox && (
          <div className="w-8 h-8 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 text-primary flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0">
          <div className="font-display text-sm font-bold text-on-surface leading-tight truncate">
            {headerTitle || tChat("title")}
          </div>
          {headerSubtitle ? (
            <div className="text-[11px] text-on-surface-variant truncate mt-0.5">{headerSubtitle}</div>
          ) : (
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="flex -space-x-1.5">
                {participants.slice(0, 3).map((p) => (
                  <span key={p.userId} title={p.name} className="w-4 h-4 rounded-full bg-primary text-white text-[8px] font-bold flex items-center justify-center ring-1 ring-surface-container-lowest">
                    {p.initials}
                  </span>
                ))}
              </div>
              <span className="text-[11px] text-on-surface-variant truncate">
                {tCommon("travelersCount", { count: activeCount })}
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button type="button" onClick={onInsertMention} title={tChat("mentionTooltip")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success-container hover:bg-secondary-container text-on-success-container text-[11px] font-bold transition-colors shrink-0 cursor-pointer">
          <Sparkles className="w-3 h-3" />
          <span>@facie</span>
        </button>
        {headerActions}
      </div>
    </div>
  );
}

interface RoomChatPanelProps {
  trip: TripRoom;
  currentUser: ViewerIdentity;
  effectiveUserId: string;
  isOrganizer: boolean;
  layout?: "rail" | "inbox";
  headerTitle?: string;
  headerSubtitle?: string;
  headerLeading?: ReactNode;
  headerActions?: ReactNode;
  onVote: (pollId: string, optionId: string) => void;
  onLockWinner: (pollId: string) => void;
  onSendMessage: (content: string, asAi?: boolean) => void;
  onAskCoOrganizer: (prompt: string) => Promise<{ error?: string }>;
  onConfirmExpense: (draft: NaturalExpenseDraft) => void;
}

export function RoomChatPanel({
  trip,
  currentUser,
  effectiveUserId,
  isOrganizer,
  layout = "rail",
  headerTitle,
  headerSubtitle,
  headerLeading,
  headerActions,
  onVote,
  onLockWinner,
  onSendMessage,
  onAskCoOrganizer,
  onConfirmExpense,
}: RoomChatPanelProps) {
  const { addRoomMessage, saveStayOption } = useFacieStore();
  const convex = useConvex();
  const [voiceSending, setVoiceSending] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingExpense, setPendingExpense] = useState<PendingExpensePrompt | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const hasMountedRef = useRef(false);

  const { participants } = resolveHostDisplay(trip, currentUser);
  const activeCount = trip.participants.filter((p) => !p.leftAt).length;
  const mentionsFacie = shouldTriggerCoOrganizer(chatInput);
  const showMentionHint =
    /(?:^|\s)@(?:f(?:a(?:c(?:i(?:e)?)?)?)?)?$/i.test(chatInput) && !mentionsFacie;

  useEffect(() => {
    const el = feedRef.current;
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
      return;
    }
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [layout, trip.messages.length, pendingExpense, aiThinking]);

  const invokeAi = async (prompt: string) => {
    setAiThinking(true);
    setAiError(null);
    try {
      const res = await onAskCoOrganizer(prompt);
      if (res.error) setAiError(res.error);
    } finally {
      setAiThinking(false);
    }
  };

  const dispatchMessage = async (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setAiError(null);
    onSendMessage(clean);
    if (!shouldTriggerCoOrganizer(clean)) return;

    const expenseDraft = extractNaturalExpenseIntent(clean, trip.currency);
    if (expenseDraft) {
      setPendingExpense({ draft: expenseDraft, originalMessage: clean });
      return;
    }
    await invokeAi(clean);
  };

  const insertFacieMention = () => {
    setChatInput((prev) => {
      if (shouldTriggerCoOrganizer(prev)) return prev;
      const stripped = prev.replace(/(?:^|\s)@[a-z]*$/i, (m) => (m.startsWith(" ") ? " " : ""));
      const prefix = stripped.trimEnd();
      return prefix ? `${prefix} @facie ` : "@facie ";
    });
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (showMentionHint && (e.key === "Tab" || e.key === "Enter")) {
      e.preventDefault();
      insertFacieMention();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || aiThinking) return;
    const msg = chatInput;
    setChatInput("");
    void dispatchMessage(msg);
  };

  const handleConfirmPendingExpense = () => {
    if (!pendingExpense) return;
    const { draft } = pendingExpense;
    setPendingExpense(null);
    onConfirmExpense(draft);
    const divisor = Math.max(1, activeCount);
    const perPerson = draft.amount / divisor;
    onSendMessage(
      `Added ${formatCurrencyExact(draft.amount, draft.currency)} for "${draft.description}" (${formatCurrencyExact(perPerson, draft.currency)}/pp across ${divisor} ${divisor === 1 ? "traveler" : "travelers"}).`,
      true
    );
  };

  const tChat = useTranslations("chat");
  const isInbox = layout === "inbox";

  const handleSendVoice = async (voiceDraft: RecordedVoiceDraft): Promise<boolean> => {
    setVoiceSending(true);
    setAiError(null);
    try {
      await persistAndRouteVoiceMessage({
        convex,
        trip,
        voiceDraft,
        addRoomMessage,
        setPendingExpense,
        invokeAi,
      });
      return true;
    } catch (err) {
      setAiError(err instanceof Error ? err.message : tChat("voiceUploadFailed"));
      return false;
    } finally {
      setVoiceSending(false);
    }
  };

  return (
    <div
      className={`bg-surface-container-lowest flex flex-col overflow-hidden ${
        isInbox
          ? "h-full"
          : "rounded-2xl border border-outline-variant h-[460px] xl:h-[calc(100dvh-8.25rem)]"
      }`}
    >
      <RoomChatHeader
        isInbox={isInbox}
        headerLeading={headerLeading}
        headerTitle={headerTitle}
        headerSubtitle={headerSubtitle}
        headerActions={headerActions}
        participants={participants}
        activeCount={activeCount}
        onInsertMention={insertFacieMention}
      />

      <div ref={feedRef} className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3 text-[13px]">
        <ChatMessageList
          trip={trip}
          effectiveUserId={effectiveUserId}
          fallbackUserId={currentUser.userId}
          isOrganizer={isOrganizer}
          hasPendingExpense={Boolean(pendingExpense)}
          onVote={onVote}
          onLockWinner={onLockWinner}
          onInsertMention={insertFacieMention}
          onSaveStayOption={(input) => saveStayOption(trip.slug, input)}
        />

        {pendingExpense && (
          <ExpenseConfirmationCard
            pending={pendingExpense}
            payerName={currentUser.name}
            activeCount={activeCount}
            onConfirm={handleConfirmPendingExpense}
            onAskInstead={() => {
              const original = pendingExpense.originalMessage;
              setPendingExpense(null);
              void invokeAi(original);
            }}
            onDismiss={() => setPendingExpense(null)}
          />
        )}

        {aiThinking && (
          <div className="px-1">
            <TravelLoadingGif label={tChat("replying")} size="sm" />
          </div>
        )}
      </div>

      <RoomChatComposer
        inputRef={inputRef}
        chatInput={chatInput}
        aiThinking={aiThinking}
        aiError={aiError}
        mentionsFacie={mentionsFacie}
        showMentionHint={showMentionHint}
        onInputChange={setChatInput}
        onKeyDown={handleKeyDown}
        onSubmit={handleSubmit}
        onInsertMention={insertFacieMention}
        onQuickAsk={(prompt) => void dispatchMessage(prompt)}
        onSendVoice={handleSendVoice}
        onVoiceError={setAiError}
        voiceSending={voiceSending}
      />
    </div>
  );
}
