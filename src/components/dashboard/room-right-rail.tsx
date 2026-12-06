"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Receipt, Wallet } from "lucide-react";
import { RoomChatPanel } from "@/components/dashboard/room-chat-panel";
import { SettlementModal } from "@/components/dashboard/settlement-modal";
import {
  computeMemberBalances,
  simplifyDebts,
  type MemberBalance,
} from "@/lib/debt-simplification";
import { useFacieStore } from "@/lib/store";
import { formatCurrencyAmount, formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripRoom } from "@/lib/types";

interface RoomRightRailProps {
  trip: TripRoom;
  variant?: "overview" | "participants" | "transport" | "schedule" | "bookings";
}

function LedgerSummaryCard({
  variant,
  currency,
  activeCount,
  expectedGroupSize,
  balances,
  totalCommitted,
  myBalance,
  onOpenSettle,
}: {
  variant: NonNullable<RoomRightRailProps["variant"]>;
  currency: string;
  activeCount: number;
  expectedGroupSize: number;
  balances: MemberBalance[];
  totalCommitted: number;
  myBalance?: MemberBalance;
  onOpenSettle: () => void;
}) {
  const myNet = myBalance?.netBalance ?? 0;

  return (
    <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-xs ring-1 ring-border-stone/50 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-surface-sandstone flex items-center justify-center text-primary">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <span className="font-display text-sm font-bold text-on-surface block leading-tight">
              {variant === "bookings"
                ? "Group Ledger Balances"
                : variant === "transport"
                  ? "Transit & Group Ledger"
                  : "Shared Expenses"}
            </span>
            <span className="text-[11px] text-on-surface-variant">
              {activeCount} of {expectedGroupSize}{" "}
              {expectedGroupSize === 1 ? "traveler" : "travelers"}
            </span>
          </div>
        </div>
        <span className="text-[11px] text-secondary font-semibold flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-secondary" />
          Non-custodial
        </span>
      </div>

      {variant === "bookings" ? (
        <div className="flex flex-col gap-2">
          {balances.map((member) => (
            <div
              key={member.userId}
              className="flex items-center justify-between p-2.5 rounded-xl bg-surface-sandstone/45"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center">
                  {member.initials}
                </div>
                <div>
                  <div className="text-xs font-semibold text-on-surface">{member.name}</div>
                  <div className="text-[11px] text-on-surface-variant">
                    Paid {formatCurrencyAmount(member.totalPaid, currency)} · Share{" "}
                    {formatCurrencyAmount(member.totalOwed, currency)}
                  </div>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <div
                  className={`text-xs font-bold ${
                    member.netBalance >= 0 ? "text-secondary" : "text-primary"
                  }`}
                >
                  {member.netBalance >= 0 ? "+" : "-"}
                  {formatCurrencyExact(Math.abs(member.netBalance), currency)}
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
            className="w-full py-2 rounded-xl bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors flex items-center justify-center gap-1.5"
          >
            <Receipt className="w-4 h-4 text-primary" />
            <span>Settle via Revolut / Venmo / Wise</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-surface-sandstone/65 p-3 rounded-xl flex flex-col">
            <span className="text-[11px] text-on-surface-variant">Total logged</span>
            <span className="font-display text-xl font-bold text-on-surface tabular-nums mt-0.5">
              {formatCurrencyAmount(totalCommitted, currency)}
            </span>
            <span className="text-[10px] text-on-surface-variant mt-0.5">
              {formatCurrencyAmount(activeCount > 0 ? totalCommitted / activeCount : 0, currency)}
              /pp equal share
            </span>
          </div>
          <div className="bg-surface-sandstone/65 p-3 rounded-xl flex flex-col justify-between">
            <div>
              <span className="text-[11px] text-on-surface-variant">Your balance</span>
              <div
                className={`font-display text-xl font-bold tabular-nums mt-0.5 ${
                  myNet >= 0 ? "text-secondary" : "text-primary"
                }`}
              >
                {myNet >= 0 ? "+" : "-"}
                {formatCurrencyExact(Math.abs(myNet), currency)}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSettle}
              className="mt-2 w-full py-1.5 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-on-primary-fixed-variant transition-colors flex items-center justify-center gap-1"
            >
              <span>Settle &amp; splits</span>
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
    logExpense,
    updateSettlementStatus,
    flagExpenseDispute,
    resolveExpenseDispute,
  } = useFacieStore();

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

  const activeParticipants = useMemo(
    () => trip.participants.filter((p) => !p.leftAt),
    [trip.participants]
  );
  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUser.userId;
  const myBalance = balances.find((b) => b.userId === effectiveUserId);
  const isOrganizer = trip.organizerId === effectiveUserId;

  return (
    <div className="flex flex-col gap-5 lg:sticky lg:top-32">
      <LedgerSummaryCard
        variant={variant}
        currency={trip.currency}
        activeCount={activeParticipants.length}
        expectedGroupSize={trip.expectedGroupSize}
        balances={balances}
        totalCommitted={totalCommitted}
        myBalance={myBalance}
        onOpenSettle={() => setSettleModalOpen(true)}
      />

      <RoomChatPanel
        key={trip.slug}
        trip={trip}
        currentUser={currentUser}
        effectiveUserId={effectiveUserId}
        isOrganizer={isOrganizer}
        onVote={(pollId, optionId) => voteOnPoll(trip.slug, pollId, optionId)}
        onLockWinner={(pollId) => lockPollWinner(trip.slug, pollId)}
        onSendMessage={(content, asAi) => addRoomMessage(trip.slug, content, asAi)}
        onAskCoOrganizer={(prompt) => askCoOrganizer(trip.slug, prompt)}
        onConfirmExpense={(draft) => {
          const activeIds = activeParticipants.map((p) => p.userId);
          logExpense(trip.slug, {
            payerId: effectiveUserId,
            payerName: currentUser.name,
            amount: draft.amount,
            currency: draft.currency,
            description: draft.description,
            splitType: "equal",
            taggedParticipantIds: activeIds.length > 0 ? activeIds : [effectiveUserId],
          });
        }}
      />

      <SettlementModal
        open={settleModalOpen}
        onClose={() => setSettleModalOpen(false)}
        transfers={transfers}
        expenses={trip.expenses}
        currentUserId={effectiveUserId}
        organizerId={trip.organizerId}
        defaultPayHandle={currentUser.paymentHandle}
        onUpdateSettlement={(id, status) => updateSettlementStatus(trip.slug, id, status)}
        onFlagDispute={(id, note) => flagExpenseDispute(trip.slug, id, note)}
        onResolveDispute={(id) => resolveExpenseDispute(trip.slug, id)}
      />
    </div>
  );
}
