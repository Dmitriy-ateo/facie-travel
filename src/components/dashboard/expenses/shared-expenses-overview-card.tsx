"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { computeTripLedgerSummary } from "@/lib/expenses-summary";
import { formatCurrencyAmount, formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripRoom } from "@/lib/types";

export function SharedExpensesOverviewCard({
  trip,
  basePath,
  currentUserId,
  currentUserName,
}: {
  trip: TripRoom;
  basePath: string;
  currentUserId: string;
  currentUserName: string;
}) {
  const t = useTranslations("expenses");
  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUserId;
  const summary = useMemo(
    () => computeTripLedgerSummary(trip, effectiveUserId, currentUserName),
    [trip, effectiveUserId, currentUserName]
  );

  const myNet = summary.myBalance?.netBalance ?? 0;
  const mySettled = Math.abs(myNet) < 0.005;
  const visibleBalances = summary.displayBalances.slice(0, 4);
  const hiddenCount = Math.max(0, summary.displayBalances.length - visibleBalances.length);

  return (
    <section className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-sm font-bold text-on-surface">{t("title")}</h2>
          <span className="text-[11px] text-on-surface-variant truncate">
            · {t("travelersOf", { active: summary.activeParticipants.length, total: trip.expectedGroupSize })}
            {" · "}
            {t("nonCustodial")}
          </span>
        </div>
        <Link
          href={`${basePath}/expenses`}
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
        >
          <span>{t("openExpenses")}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Open 2-column financial summary */}
      <div className="grid grid-cols-2 gap-4 py-3 border-y border-outline-variant">
        <div>
          <span className="text-xs text-on-surface-variant block">{t("totalLogged")}</span>
          <span className="font-display text-xl font-bold text-on-surface tabular-nums block mt-0.5">
            {formatCurrencyAmount(summary.totalCommitted, trip.currency)}
          </span>
          <span className="text-[11px] text-on-surface-variant mt-0.5 block tabular-nums">
            {t("equalShare", {
              amount: formatCurrencyExact(summary.equalSharePerPerson, trip.currency),
            })}
          </span>
        </div>
        <div className="border-l border-outline-variant pl-4">
          <span className="text-xs text-on-surface-variant block">{t("yourBalance")}</span>
          <div
            className={`font-display text-xl font-bold tabular-nums mt-0.5 ${
              mySettled || myNet > 0 ? "text-success" : "text-error"
            }`}
          >
            {mySettled
              ? formatCurrencyExact(0, trip.currency)
              : `${myNet > 0 ? "+" : "-"}${formatCurrencyExact(Math.abs(myNet), trip.currency)}`}
          </div>
          <span
            className={`text-[11px] block mt-0.5 ${
              mySettled || myNet > 0 ? "text-success" : "text-error"
            }`}
          >
            {mySettled ? t("settled") : myNet > 0 ? t("toReceive") : t("toSettle")}
          </span>
        </div>
      </div>

      {visibleBalances.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {visibleBalances.map((member, idx) => {
            const isSelf = member.userId === effectiveUserId;
            const info = summary.participantMap.get(member.userId);
            const displayName = info?.name ?? member.name;
            const displayInitials = info?.initials ?? member.initials;
            const settled = Math.abs(member.netBalance) < 0.005;

            return (
              <div
                key={member.userId}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      idx % 2 === 0 ? "bg-primary" : "bg-secondary"
                    }`}
                  >
                    {displayInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-on-surface truncate flex items-center gap-1">
                      <span className="truncate">{displayName}</span>
                      {isSelf && (
                        <span className="font-normal text-on-surface-variant shrink-0">
                          ({t("youBadge")})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-on-surface-variant tabular-nums">
                      {t("paidAndShare", {
                        paid: formatCurrencyAmount(member.totalPaid, trip.currency),
                        share: formatCurrencyAmount(member.totalOwed, trip.currency),
                      })}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  {settled ? (
                    <span className="text-xs font-bold text-success">{t("settled")}</span>
                  ) : (
                    <span
                      className={`text-xs font-bold ${
                        member.netBalance > 0 ? "text-success" : "text-error"
                      }`}
                    >
                      {member.netBalance > 0 ? "+" : "-"}
                      {formatCurrencyExact(Math.abs(member.netBalance), trip.currency)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hiddenCount > 0 && (
        <Link
          href={`${basePath}/expenses`}
          className="text-xs font-semibold text-primary hover:underline"
        >
          {t("moreInSettle", { count: hiddenCount })}
        </Link>
      )}
    </section>
  );
}
