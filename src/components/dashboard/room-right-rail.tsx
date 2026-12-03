"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Bot, Lock, Receipt, Send, Sparkles, Wallet } from "lucide-react";
import { RoomPollCard } from "@/components/dashboard/room-poll-card";
import { SettlementModal } from "@/components/dashboard/settlement-modal";
import { shouldTriggerCoOrganizer } from "@/lib/co-organizer";
import { useFacieStore } from "@/lib/store";
import {
  computeMemberBalances,
  simplifyDebts,
  type MemberBalance,
} from "@/lib/debt-simplification";
import type { TripRoom } from "@/lib/types";

interface RoomRightRailProps {
  trip: TripRoom;
  variant?: "overview" | "participants" | "transport" | "schedule" | "bookings";
}

function LedgerSummaryCard({
  variant,
  activeCount,
  expectedGroupSize,
  balances,
  totalCommitted,
  myBalance,
  onOpenSettle,
}: {
  variant: NonNullable<RoomRightRailProps["variant"]>;
  activeCount: number;
  expectedGroupSize: number;
  balances: MemberBalance[];
  totalCommitted: number;
  myBalance?: MemberBalance;
  onOpenSettle: () => void;
}) {
  return (
    <div className="bg-surface-container-lowest p-4 rounded-xl shadow-sm border border-border-stone/50 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-primary-container">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <span className="font-display text-sm font-semibold text-on-surface block leading-tight">
              {variant === "bookings"
                ? "Group Ledger Balances"
                : variant === "transport"
                ? "Transit & Group Ledger"
                : "Shared Group Ledger"}
            </span>
            <span className="text-[11px] text-on-surface-variant">
              {activeCount}/{expectedGroupSize} Participants Linked
            </span>
          </div>
        </div>
        <span className="text-[11px] text-tertiary font-semibold flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-tertiary" />
          Non-custodial
        </span>
      </div>

      {variant === "bookings" ? (
        <div className="flex flex-col gap-2">
          {balances.map((member) => (
            <div
              key={member.userId}
              className="flex items-center justify-between p-2.5 rounded-lg bg-surface-sandstone/40"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center">
                  {member.initials}
                </div>
                <div>
                  <div className="text-xs font-semibold text-on-surface">{member.name}</div>
                  <div className="text-[11px] text-on-surface-variant">
                    Paid €{member.totalPaid.toFixed(0)} · Share €{member.totalOwed.toFixed(0)}
                  </div>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div
                  className={`text-xs font-bold ${
                    member.netBalance >= 0 ? "text-secondary" : "text-primary"
                  }`}
                >
                  {member.netBalance >= 0 ? "+" : "-"}€{Math.abs(member.netBalance).toFixed(2)}
                </div>
                <div className="text-[10px] text-on-surface-variant">
                  {member.netBalance >= 0 ? "to receive" : "to settle"}
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={onOpenSettle}
            className="w-full py-2 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5"
          >
            <Receipt className="w-4 h-4 text-primary" />
            <span>Settle via Revolut / Venmo / Wise</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-surface-sandstone p-3 rounded-lg flex flex-col">
            <span className="text-[11px] text-on-surface-variant">Total Committed</span>
            <span className="font-display text-xl font-bold text-on-surface tabular-nums mt-0.5">
              €{totalCommitted.toLocaleString("en-US")}
            </span>
            <span className="text-[10px] text-on-surface-variant mt-0.5">
              €{activeCount > 0 ? Math.round(totalCommitted / activeCount) : 0}/pp equal share
            </span>
          </div>
          <div className="bg-surface-sandstone p-3 rounded-lg flex flex-col justify-between">
            <div>
              <span className="text-[11px] text-on-surface-variant">Your Net Balance</span>
              <div
                className={`font-display text-xl font-bold tabular-nums mt-0.5 ${
                  (myBalance?.netBalance ?? 0) >= 0 ? "text-secondary" : "text-primary"
                }`}
              >
                {(myBalance?.netBalance ?? 0) >= 0 ? "+" : "-"}€
                {Math.abs(myBalance?.netBalance ?? 0).toFixed(2)}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSettle}
              className="mt-2 w-full py-1.5 rounded-lg bg-primary-container text-white text-[11px] font-semibold hover:bg-primary transition-colors flex items-center justify-center gap-1"
            >
              <span>Settle &amp; Splits</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function RoomRightRail({ trip, variant = "overview" }: RoomRightRailProps) {
  const {
    currentUser,
    voteOnPoll,
    lockPollWinner,
    addRoomMessage,
    askCoOrganizer,
    updateSettlementStatus,
    flagExpenseDispute,
    resolveExpenseDispute,
  } = useFacieStore();

  const [chatInput, setChatInput] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [settleModalOpen, setSettleModalOpen] = useState(false);

  const balances = useMemo(
    () => computeMemberBalances(trip.participants, trip.expenses),
    [trip.participants, trip.expenses]
  );

  const existingStatusMap = useMemo(
    () => new Map(trip.settlements.map((s) => [s.id, s.status])),
    [trip.settlements]
  );

  const transfers = useMemo(
    () => simplifyDebts(balances, trip.currency, existingStatusMap),
    [balances, trip.currency, existingStatusMap]
  );

  const totalCommitted = useMemo(
    () =>
      trip.expenses.filter((e) => e.status !== "disputed").reduce((acc, e) => acc + e.amount, 0),
    [trip.expenses]
  );

  const activeCount = trip.participants.filter((p) => !p.leftAt).length;
  const myBalance = balances.find((b) => b.userId === currentUser.userId);
  const isOrganizer = trip.organizerId === currentUser.userId;

  const dispatchMessage = async (raw: string, forceAi = false) => {
    const clean = raw.trim();
    if (!clean) return;
    setAiError(null);
    addRoomMessage(trip.slug, clean);
    if (forceAi || shouldTriggerCoOrganizer(clean)) {
      setAiThinking(true);
      try {
        const res = await askCoOrganizer(trip.slug, clean);
        if (res.error) setAiError(res.error);
      } finally {
        setAiThinking(false);
      }
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || aiThinking) return;
    const msg = chatInput;
    setChatInput("");
    void dispatchMessage(msg);
  };

  return (
    <div className="flex flex-col gap-5 lg:sticky lg:top-32">
      <LedgerSummaryCard
        variant={variant}
        activeCount={activeCount}
        expectedGroupSize={trip.expectedGroupSize}
        balances={balances}
        totalCommitted={totalCommitted}
        myBalance={myBalance}
        onOpenSettle={() => setSettleModalOpen(true)}
      />

      <div className="bg-surface-container-lowest rounded-2xl shadow-sm border border-border-stone/50 flex flex-col h-[580px] overflow-hidden">
        <div className="px-4 py-3 bg-surface-sandstone/60 border-b border-border-stone/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-white flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-tertiary-container ring-2 ring-surface-sandstone" />
            </div>
            <div>
              <span className="font-display text-sm font-semibold text-on-surface block leading-tight">
                Facie Co-Organizer
              </span>
              <span className="text-[11px] text-tertiary font-medium">
                {trip.participants.length} members · Live Consensus Stream
              </span>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-semibold">
            Live
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3.5 text-[13px]">
          {trip.polls.map((poll) => (
            <RoomPollCard
              key={poll.id}
              poll={poll}
              participantCount={trip.participants.length}
              currentUserId={currentUser.userId}
              isOrganizer={isOrganizer}
              onVote={(optionId) => voteOnPoll(trip.slug, poll.id, optionId)}
              onLockWinner={() => lockPollWinner(trip.slug, poll.id)}
            />
          ))}

          {trip.messages.map((msg) => {
            const isAi = msg.senderId === "ai_agent";
            const isMe = msg.senderId === currentUser.userId;
            return (
              <div key={msg.id} className={`flex gap-2 items-start ${isMe ? "justify-end" : ""}`}>
                {!isMe && (
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 ${
                      isAi ? "bg-primary-container text-white" : "bg-tertiary text-white"
                    }`}
                  >
                    {isAi ? (
                      <Bot className="w-3.5 h-3.5" />
                    ) : (
                      msg.senderInitials || msg.senderName[0]
                    )}
                  </div>
                )}
                <div className={`flex flex-col gap-0.5 max-w-[85%] ${isMe ? "items-end" : ""}`}>
                  <div className="flex items-center gap-1.5 text-[10px] text-on-surface-variant">
                    <span className="font-semibold text-on-surface">{msg.senderName}</span>
                    <span>• {msg.timestampLabel}</span>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl text-xs leading-relaxed ${
                      isMe
                        ? "bg-primary text-white rounded-tr-none"
                        : msg.cardType === "ledger_update"
                        ? "bg-secondary-container/35 border-l-2 border-secondary text-on-surface rounded-tl-none"
                        : isAi
                        ? "bg-surface-sandstone/75 text-on-surface rounded-tl-none"
                        : "bg-surface-container-low text-on-surface rounded-tl-none"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 bg-surface-container-lowest border-t border-border-stone/50">
          {aiError && (
            <p role="alert" className="text-[11px] font-semibold text-error px-1 pb-1.5">
              {aiError}
            </p>
          )}
          {aiThinking && (
            <div className="flex items-center gap-1.5 text-[11px] text-secondary font-semibold px-1 pb-1.5">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>Facie Co-Organizer is thinking...</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 pb-2 overflow-x-auto">
            {["Suggest dinner under floor cap", "Summarize consensus"].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={aiThinking}
                onClick={() => void dispatchMessage(chip, true)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-surface-sandstone/80 hover:bg-secondary-container/60 text-[10px] font-semibold text-on-surface transition-colors disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder='Ask Facie or log e.g. "/paid 120 dinner"...'
              className="flex-1 px-3 py-2 rounded-lg bg-surface-container-low text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary-container"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-8 h-8 rounded-lg bg-primary-container text-white hover:bg-primary transition-colors flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <div className="flex items-center justify-between px-1 pt-1.5 text-[10px] text-on-surface-variant">
            <span>Command: /paid 90 gelato</span>
            <span className="text-tertiary font-semibold flex items-center gap-1">
              <Lock className="w-3 h-3" /> Private Budgets Guarded
            </span>
          </div>
        </div>
      </div>

      <SettlementModal
        open={settleModalOpen}
        onClose={() => setSettleModalOpen(false)}
        transfers={transfers}
        expenses={trip.expenses}
        currentUserId={currentUser.userId}
        organizerId={trip.organizerId}
        defaultPayHandle={currentUser.paymentHandle}
        onUpdateSettlement={(id, status) => updateSettlementStatus(trip.slug, id, status)}
        onFlagDispute={(id, note) => flagExpenseDispute(trip.slug, id, note)}
        onResolveDispute={(id) => resolveExpenseDispute(trip.slug, id)}
      />
    </div>
  );
}
