"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { RoomChatPanel } from "@/components/dashboard/room-chat-panel";
import { SettlementModal } from "@/components/dashboard/settlement-modal";
import {
  computeMemberBalances,
  simplifyDebts,
  type MemberBalance,
} from "@/lib/debt-simplification";
import { useFacieStore } from "@/lib/store";
import { formatCurrencyAmount, formatCurrencyExact } from "@/lib/trip-card-display";
import type { SettlementTransfer, TripRoom } from "@/lib/types";

interface RoomRightRailProps {
  trip: TripRoom;
  variant?: "overview" | "participants" | "transport" | "schedule" | "bookings";
}

function toInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0]?.slice(0, 2) || "YF").toUpperCase();
}

function LedgerSummaryCard({
  currency,
  activeCount,
  expectedGroupSize,
  balances,
  totalCommitted,
  currentUserId,
  currentUserName,
  myBalance,
  onOpenSettle,
}: {
  currency: string;
  activeCount: number;
  expectedGroupSize: number;
  balances: MemberBalance[];
  totalCommitted: number;
  currentUserId: string;
  currentUserName: string;
  myBalance?: MemberBalance;
  onOpenSettle: () => void;
}) {
  const t = useTranslations("expenses");
  const myNet = myBalance?.netBalance ?? 0;
  const mySettled = Math.abs(myNet) < 0.005;
  const visibleBalances = balances.slice(0, 4);
  const hiddenCount = Math.max(0, balances.length - visibleBalances.length);

  return (
    <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-xs ring-1 ring-border-stone/50 flex flex-col gap-3 shrink-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-surface-sandstone flex items-center justify-center text-primary">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <span className="font-display text-sm font-bold text-on-surface block leading-tight">
              {t("title")}
            </span>
            <span className="text-[11px] text-on-surface-variant">
              {t("travelersOf", { active: activeCount, total: expectedGroupSize })}
            </span>
          </div>
        </div>
        <span className="text-[11px] text-secondary font-semibold flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-secondary" />
          {t("nonCustodial")}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-surface-sandstone/65 p-3 rounded-xl flex flex-col">
          <span className="text-[11px] text-on-surface-variant">{t("totalLogged")}</span>
          <span className="font-display text-xl font-bold text-on-surface tabular-nums mt-0.5">
            {formatCurrencyAmount(totalCommitted, currency)}
          </span>
          <span className="text-[10px] text-on-surface-variant mt-0.5 tabular-nums">
            {t("equalShare", {
              amount: formatCurrencyExact(
                activeCount > 0 ? totalCommitted / activeCount : 0,
                currency
              ),
            })}
          </span>
        </div>
        <div className="bg-surface-sandstone/65 p-3 rounded-xl flex flex-col justify-between">
          <div>
            <span className="text-[11px] text-on-surface-variant">{t("yourBalance")}</span>
            <div
              className={`font-display text-xl font-bold tabular-nums mt-0.5 ${
                mySettled || myNet > 0 ? "text-secondary" : "text-primary"
              }`}
            >
              {mySettled
                ? formatCurrencyExact(0, currency)
                : `${myNet > 0 ? "+" : "-"}${formatCurrencyExact(Math.abs(myNet), currency)}`}
            </div>
            <span className="text-[10px] text-on-surface-variant block">
              {mySettled ? t("settled") : myNet > 0 ? t("toReceive") : t("toSettle")}
            </span>
          </div>
        </div>
      </div>

      {visibleBalances.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {visibleBalances.map((member) => {
            const isSelf = member.userId === currentUserId;
            const resolvedName =
              isSelf &&
              member.name === "Your friend" &&
              currentUserName &&
              currentUserName !== "Your friend"
                ? currentUserName
                : member.name;
            const resolvedInitials =
              resolvedName === member.name ? member.initials : toInitials(resolvedName);
            const settled = Math.abs(member.netBalance) < 0.005;

            return (
              <div
                key={member.userId}
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-surface-sandstone/45"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {resolvedInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-on-surface truncate flex items-center gap-1.5">
                      <span className="truncate">{resolvedName}</span>
                      {isSelf && (
                        <span className="px-1.5 py-0.5 rounded-full bg-surface-container-lowest ring-1 ring-border-stone/70 text-[9px] font-bold text-on-surface-variant shrink-0">
                          {t("youBadge")}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      {t("paidAndShare", {
                        paid: formatCurrencyAmount(member.totalPaid, currency),
                        share: formatCurrencyAmount(member.totalOwed, currency),
                      })}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  {settled ? (
                    <span className="text-[11px] font-semibold text-secondary">{t("settled")}</span>
                  ) : (
                    <>
                      <div
                        className={`text-xs font-bold ${
                          member.netBalance > 0 ? "text-secondary" : "text-primary"
                        }`}
                      >
                        {member.netBalance > 0 ? "+" : "-"}
                        {formatCurrencyExact(Math.abs(member.netBalance), currency)}
                      </div>
                      <div className="text-[10px] text-on-surface-variant">
                        {member.netBalance > 0 ? t("toReceive") : t("toSettle")}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {hiddenCount > 0 && (
            <span className="text-[10px] text-on-surface-variant px-1">
              {t("moreInSettle", { count: hiddenCount })}
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={onOpenSettle}
        className="w-full py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
      >
        <span>{t("settleAndSplits")}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function RoomRightRail({ trip }: RoomRightRailProps) {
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
    updateExpense,
    deleteExpense,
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

  const existingSlugsMap = useMemo(
    () =>
      new Map(
        trip.settlements
          .filter(
            (s): s is SettlementTransfer & { payLinkSlug: string } => s.payLinkSlug !== undefined
          )
          .map((s) => [s.pairKey, s.payLinkSlug])
      ),
    [trip.settlements]
  );

  const transfers = useMemo(
    () => simplifyDebts(balances, trip.currency, existingStatusMap, existingSlugsMap),
    [balances, trip.currency, existingStatusMap, existingSlugsMap]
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
    <div className="flex flex-col gap-4 xl:max-h-[calc(100dvh-7.75rem)]">
      <LedgerSummaryCard
        currency={trip.currency}
        activeCount={activeParticipants.length}
        expectedGroupSize={trip.expectedGroupSize}
        balances={balances}
        totalCommitted={totalCommitted}
        currentUserId={effectiveUserId}
        currentUserName={currentUser.name}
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
        onUpdateSettlement={(id, status) => updateSettlementStatus(trip.slug, id, status)}
        onFlagDispute={(id, note) => flagExpenseDispute(trip.slug, id, note)}
        onResolveDispute={(id) => resolveExpenseDispute(trip.slug, id)}
        onUpdateExpense={(id, patch) => updateExpense(trip.slug, id, patch)}
        onDeleteExpense={(id) => deleteExpense(trip.slug, id)}
      />
    </div>
  );
}
