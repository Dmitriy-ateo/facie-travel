"use client";

import { useTranslations } from "next-intl";
import { Check, ExternalLink } from "lucide-react";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { SettlementTransfer } from "@/lib/types";

export function SettlementTransferRow({
  tr,
  currentUserId,
  isOrganizer,
  onUpdateSettlement,
}: {
  tr: SettlementTransfer;
  currentUserId: string;
  isOrganizer: boolean;
  onUpdateSettlement: (settlementId: string, status: SettlementTransfer["status"]) => void;
}) {
  const t = useTranslations("expenses");
  const canMarkPaid = tr.fromUserId === currentUserId || isOrganizer;
  const canConfirm = tr.toUserId === currentUserId || isOrganizer;
  // Server-side registry slug resolution (facie.to/pay) — never trusts client handle/amount.
  const payLink = tr.payLinkSlug ? `/api/pay/${encodeURIComponent(tr.payLinkSlug)}` : null;

  const badgeClass =
    tr.status === "confirmed_received"
      ? "bg-success-container text-on-success-container"
      : tr.status === "pending_confirmation"
        ? "bg-warning-container text-on-warning-container"
        : "bg-surface-container text-on-surface-variant";

  const badgeText =
    tr.status === "confirmed_received"
      ? t("statusConfirmed")
      : tr.status === "pending_confirmation"
        ? t("statusPendingConfirm")
        : t("statusUnpaid");

  return (
    <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/70 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm text-on-surface">
          {t("paysLabel", { from: tr.fromName, to: tr.toName })}
        </div>
        <span className="font-display text-base font-bold text-primary tabular-nums shrink-0">
          {formatCurrencyExact(tr.amount, tr.currency)}
        </span>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeClass}`}>
          {badgeText}
        </span>

        <div className="flex items-center gap-2 flex-wrap">
          {tr.status === "pending" && canMarkPaid && (
            <>
              {payLink ? (
                <a
                  href={payLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-bold text-on-surface hover:border-primary hover:text-primary inline-flex items-center gap-1 transition-colors"
                >
                  <span>{t("payViaFacie")}</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ) : (
                <span
                  title={t("linkUnavailableHint")}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1"
                >
                  <span>{t("linkUnavailable")}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => onUpdateSettlement(tr.id, "pending_confirmation")}
                className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-container transition-colors cursor-pointer"
              >
                {t("markAsPaid")}
              </button>
            </>
          )}
          {tr.status === "pending_confirmation" && canConfirm && (
            <button
              type="button"
              onClick={() => onUpdateSettlement(tr.id, "confirmed_received")}
              className="px-3 py-1.5 rounded-lg bg-secondary text-on-secondary text-xs font-bold hover:bg-on-secondary-container inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("confirmReceived")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
