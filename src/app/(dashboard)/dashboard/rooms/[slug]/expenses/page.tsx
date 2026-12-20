"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus, Wallet } from "lucide-react";
import { AddExpenseModal } from "@/components/dashboard/expenses/add-expense-modal";
import { ExpenseLogCard } from "@/components/dashboard/expenses/expense-log-card";
import { SettlementTransferRow } from "@/components/dashboard/expenses/settlement-transfer-row";
import { computeTripLedgerSummary, type TripLedgerSummary } from "@/lib/expenses-summary";
import { useFacieStore } from "@/lib/store";
import { formatCurrencyAmount, formatCurrencyExact } from "@/lib/trip-card-display";

function ExpensesKpiStrip({
  currency,
  summary,
}: {
  currency: string;
  summary: TripLedgerSummary;
}) {
  const t = useTranslations("expenses");
  const myNet = summary.myBalance?.netBalance ?? 0;
  const mySettled = Math.abs(myNet) < 0.005;

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0">
      <div className="sm:pr-5">
        <span className="text-xs text-on-surface-variant block">{t("totalLogged")}</span>
        <span className="font-display text-2xl font-bold text-on-surface tabular-nums block mt-0.5">
          {formatCurrencyAmount(summary.totalCommitted, currency)}
        </span>
        <span className="text-[11px] text-on-surface-variant mt-0.5 block tabular-nums">
          {t("equalShare", {
            amount: formatCurrencyExact(summary.equalSharePerPerson, currency),
          })}
        </span>
      </div>

      <div className="sm:px-5 sm:border-l sm:border-outline-variant border-t sm:border-t-0 border-outline-variant pt-3 sm:pt-0">
        <span className="text-xs text-on-surface-variant block">{t("yourBalance")}</span>
        <span
          className={`font-display text-2xl font-bold tabular-nums block mt-0.5 ${
            mySettled || myNet > 0 ? "text-success" : "text-error"
          }`}
        >
          {mySettled
            ? formatCurrencyExact(0, currency)
            : `${myNet > 0 ? "+" : "-"}${formatCurrencyExact(Math.abs(myNet), currency)}`}
        </span>
        <span
          className={`text-[11px] block mt-0.5 ${
            mySettled || myNet > 0 ? "text-success" : "text-error"
          }`}
        >
          {mySettled ? t("settled") : myNet > 0 ? t("toReceive") : t("toSettle")}
        </span>
      </div>

      <div className="sm:pl-5 sm:border-l sm:border-outline-variant border-t sm:border-t-0 border-outline-variant pt-3 sm:pt-0">
        <span className="text-xs text-on-surface-variant block">{t("statusLabel")}</span>
        <span
          className={`font-display text-lg font-bold block mt-1 ${
            summary.pendingTransferCount === 0 ? "text-success" : "text-on-surface"
          }`}
        >
          {summary.pendingTransferCount === 0
            ? t("allSettled")
            : t("pendingTransfersCount", { count: summary.pendingTransferCount })}
        </span>
        <span className="text-[11px] text-on-surface-variant mt-0.5 block">
          {t("nonCustodial")}
        </span>
      </div>
    </section>
  );
}

function BalancesByTravelerCard({
  currency,
  summary,
  effectiveUserId,
}: {
  currency: string;
  summary: TripLedgerSummary;
  effectiveUserId: string;
}) {
  const t = useTranslations("expenses");
  if (summary.displayBalances.length === 0) return null;

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 flex flex-col gap-3">
      <h2 className="font-display text-sm font-bold text-on-surface">
        {t("balancesByTravelerTitle")}
      </h2>

      <div className="divide-y divide-outline-variant/60">
        {summary.displayBalances.map((member, idx) => {
          const info = summary.participantMap.get(member.userId);
          const resolvedName = info?.name ?? member.name;
          const resolvedInitials = info?.initials ?? member.initials;
          const isSelf = member.userId === effectiveUserId;
          const settled = Math.abs(member.netBalance) < 0.005;

          return (
            <div
              key={member.userId}
              className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0 ${
                    idx % 2 === 0 ? "bg-primary" : "bg-secondary"
                  }`}
                >
                  {resolvedInitials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-on-surface truncate flex items-center gap-1.5">
                    <span className="truncate">{resolvedName}</span>
                    {isSelf && (
                      <span className="text-xs font-normal text-on-surface-variant shrink-0">
                        ({t("youBadge")})
                      </span>
                    )}
                    {info?.departed && (
                      <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-semibold text-on-surface-variant shrink-0">
                        {t("departedBadge")}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-on-surface-variant tabular-nums">
                    {t("paidAndShare", {
                      paid: formatCurrencyExact(member.totalPaid, currency),
                      share: formatCurrencyExact(member.totalOwed, currency),
                    })}
                  </div>
                </div>
              </div>

              <div className="text-right tabular-nums shrink-0">
                {settled ? (
                  <span className="text-xs font-bold text-success">{t("settled")}</span>
                ) : (
                  <div className="flex flex-col items-end">
                    <span
                      className={`text-sm font-bold ${
                        member.netBalance > 0 ? "text-success" : "text-error"
                      }`}
                    >
                      {member.netBalance > 0 ? "+" : "-"}
                      {formatCurrencyExact(Math.abs(member.netBalance), currency)}
                    </span>
                    <span className="text-[11px] text-on-surface-variant">
                      {member.netBalance > 0 ? t("toReceive") : t("toSettle")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function RoomExpensesPage() {
  const t = useTranslations("expenses");
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const {
    getTripBySlug,
    currentUser,
    logExpense,
    updateSettlementStatus,
    flagExpenseDispute,
    resolveExpenseDispute,
    updateExpense,
    deleteExpense,
  } = useFacieStore();
  const [addModalOpen, setAddModalOpen] = useState(false);

  const trip = getTripBySlug(slug);
  const effectiveUserId = useMemo(() => {
    if (!trip) return currentUser.userId;
    return (
      trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUser.userId
    );
  }, [trip, currentUser.userId]);

  const summary = useMemo(() => {
    if (!trip) return null;
    return computeTripLedgerSummary(trip, effectiveUserId, currentUser.name);
  }, [trip, effectiveUserId, currentUser.name]);

  if (!trip || !summary) return null;

  const isOrganizer = trip.organizerId === effectiveUserId;

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-on-surface flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-primary shrink-0" aria-hidden="true" />
            <span>{t("title")}</span>
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            {t("subtitle", {
              active: summary.activeParticipants.length,
              total: trip.expectedGroupSize,
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs sm:text-sm font-bold hover:bg-primary-container transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t("addExpense")}</span>
        </button>
      </div>

      <ExpensesKpiStrip currency={trip.currency} summary={summary} />

      {/* Minimum Transfers to Settle */}
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-on-surface">
            {t("minTransfersTitle", { count: summary.transfers.length })}
          </h2>
          <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-label={t("nonCustodial")} />
        </div>

        {summary.transfers.length === 0 ? (
          <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/60 text-xs text-on-surface-variant">
            {t("allBalancesSettled")}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {summary.transfers.map((tr) => (
              <SettlementTransferRow
                key={tr.id}
                tr={tr}
                currentUserId={effectiveUserId}
                isOrganizer={isOrganizer}
                onUpdateSettlement={(id, status) => updateSettlementStatus(trip.slug, id, status)}
              />
            ))}
          </div>
        )}
      </section>

      <BalancesByTravelerCard
        currency={trip.currency}
        summary={summary}
        effectiveUserId={effectiveUserId}
      />

      {/* Chronological Expense Log */}
      <ExpenseLogCard
        expenses={trip.expenses}
        currency={trip.currency}
        currentUserId={effectiveUserId}
        isOrganizer={isOrganizer}
        participantMap={summary.participantMap}
        onFlagDispute={(id, note) => flagExpenseDispute(trip.slug, id, note)}
        onResolveDispute={(id) => resolveExpenseDispute(trip.slug, id)}
        onUpdateExpense={(id, patch) => updateExpense(trip.slug, id, patch)}
        onDeleteExpense={(id) => deleteExpense(trip.slug, id)}
        onOpenAdd={() => setAddModalOpen(true)}
      />

      <AddExpenseModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        currency={trip.currency}
        activeParticipants={summary.activeParticipants}
        currentUserId={effectiveUserId}
        currentUserName={currentUser.name}
        onSubmit={(expense) => logExpense(trip.slug, expense)}
      />
    </div>
  );
}
