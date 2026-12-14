"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  AlarmClock,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Lock,
  QrCode,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { copyToClipboard } from "@/lib/clipboard";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

export function BookingKpiStrip({
  totalBooked,
  ppBooked,
  bookingsCount,
  currency = "EUR",
  stay,
  onAddCancelDeadline,
}: {
  totalBooked: number;
  ppBooked: number;
  bookingsCount: number;
  currency?: string;
  stay?: TripBooking;
  onAddCancelDeadline?: () => void;
}) {
  const t = useTranslations("bookings");
  const hasCancelDate = Boolean(stay?.freeCancellationUntil);
  const daysLeft = stay?.freeCancellationDaysLeft;

  return (
    <section
      aria-label="Confirmed bookings summary"
      className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="inline-flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-secondary-container/60 text-secondary flex items-center justify-center shrink-0">
            <BadgeCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <span className="font-display font-bold text-on-surface">
              {bookingsCount} {bookingsCount === 1 ? "confirmed booking" : "confirmed bookings"}
            </span>
            <span className="text-on-surface-variant ml-1.5">
              · {bookingsCount} {bookingsCount === 1 ? "voucher" : "vouchers"} offline-ready
            </span>
          </div>
        </div>

        <span className="hidden sm:inline text-border-stone" aria-hidden="true">
          |
        </span>

        <div className="inline-flex items-center gap-1.5 tabular-nums">
          <Wallet className="w-3.5 h-3.5 text-tertiary shrink-0" aria-hidden="true" />
          <span className="font-bold text-on-surface">
            {formatCurrencyExact(totalBooked, currency)}
          </span>
          <span className="text-on-surface-variant">
            ({formatCurrencyExact(ppBooked, currency)}/pp)
          </span>
        </div>
      </div>

      <div className="inline-flex items-center gap-1.5">
        <AlarmClock
          className={`w-3.5 h-3.5 shrink-0 ${
            hasCancelDate ? "text-warning-ochre" : "text-on-surface-variant/70"
          }`}
          aria-hidden="true"
        />
        {hasCancelDate ? (
          <span className="font-semibold text-on-surface">
            Free refund until {stay?.freeCancellationUntil}
            {typeof daysLeft === "number" && daysLeft > 0 ? (
              <span className="text-warning-ochre ml-1">
                ({daysLeft} {daysLeft === 1 ? "day" : "days"} left)
              </span>
            ) : null}
          </span>
        ) : onAddCancelDeadline ? (
          <button
            type="button"
            onClick={onAddCancelDeadline}
            className="font-semibold text-primary hover:underline cursor-pointer"
          >
            {t("addRefundDeadline")}
          </button>
        ) : (
          <span className="text-on-surface-variant">{t("noRefundDeadline")}</span>
        )}
      </div>
    </section>
  );
}

function StayPolicyBar({
  freeCancellationUntil,
  affiliateDealId,
}: {
  freeCancellationUntil?: string;
  affiliateDealId?: string;
}) {
  if (!freeCancellationUntil && !affiliateDealId) return null;
  return (
    <div className="px-3.5 py-2.5 rounded-xl bg-surface-container-low flex items-center justify-between flex-wrap gap-2">
      {freeCancellationUntil ? (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <div className="text-xs">
            <span className="font-semibold text-on-surface">Free cancellation</span>
            <span className="text-on-surface-variant ml-1.5">
              · 100% refund eligible through {freeCancellationUntil}
            </span>
          </div>
        </div>
      ) : (
        <span className="text-xs text-on-surface-variant">
          Check partner confirmation for cancellation terms
        </span>
      )}
      {affiliateDealId && (
        <a
          href={`/api/go/${encodeURIComponent(affiliateDealId)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
        >
          Open Partner Listing <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

function StayExpenseSyncBar({
  totalCost,
  perPersonCost,
  currency,
  isExpenseLogged,
  onLogExpense,
}: {
  totalCost: number;
  perPersonCost: number;
  currency: string;
  isExpenseLogged?: boolean;
  onLogExpense?: () => void;
}) {
  const t = useTranslations("bookings");
  const [logging, setLogging] = useState(false);
  if (totalCost <= 0 || (!isExpenseLogged && !onLogExpense)) return null;
  const synced = Boolean(isExpenseLogged || logging);

  return (
    <div className="flex items-center justify-between gap-2 flex-wrap px-3.5 py-2 rounded-xl bg-surface-container-low/70 text-xs">
      {synced ? (
        <span className="inline-flex items-center gap-1.5 font-semibold text-secondary">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {t("syncedToExpenses", { amount: formatCurrencyExact(perPersonCost, currency) })}
          </span>
        </span>
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <Wallet className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" />
            <span>{t("notYetSplit")}</span>
          </span>
          {onLogExpense && (
            <button
              type="button"
              disabled={logging}
              onClick={() => {
                if (logging) return;
                setLogging(true);
                onLogExpense();
              }}
              className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-55"
            >
              {t("logExpense", { amount: formatCurrencyExact(totalCost, currency) })}
            </button>
          )}
        </>
      )}
    </div>
  );
}

interface PrimaryStayCardProps {
  stay: TripBooking;
  coverGradient: string;
  onOpenQr: (booking: TripBooking) => void;
  isExpenseLogged?: boolean;
  onLogExpense?: () => void;
  actions?: ReactNode;
}

export function PrimaryStayCard({
  stay,
  coverGradient,
  onOpenQr,
  isExpenseLogged,
  onLogExpense,
  actions,
}: PrimaryStayCardProps) {
  const t = useTranslations("bookings");
  const [copiedGps, setCopiedGps] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const stayCurrency = stay.currency || "EUR";
  const voteCount = stay.upvoterIds?.length ?? 0;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyAddress = async () => {
    const ok = await copyToClipboard(stay.locationLabel);
    if (ok) {
      setCopiedGps(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedGps(false);
        copyTimerRef.current = null;
      }, 2000);
    }
  };

  return (
    <section className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-xs ring-1 ring-border-stone/65 flex flex-col">
      <div
        className={`relative px-5 py-4 bg-gradient-to-br ${coverGradient} text-white flex flex-col gap-3`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-secondary text-white text-[10px] font-bold uppercase tracking-wider">
              {t("primaryStayBadge")}
            </span>
            {voteCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-surface-sandstone/95 text-on-surface text-[10px] font-semibold">
                {voteCount} {voteCount === 1 ? "group vote" : "group votes"}
              </span>
            )}
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-container-lowest/90 text-on-surface text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
            <Lock className="w-3 h-3 text-tertiary" aria-hidden="true" />
            Ref: {stay.bookingRef}
          </span>
        </div>

        <div>
          <span className="text-[11px] uppercase tracking-wider text-surface-sandstone/90 font-semibold block">
            {stay.locationLabel}
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold mt-0.5 leading-tight">
            {stay.title}
          </h2>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-surface-sandstone/45 text-xs">
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              {t("checkIn")}
            </span>
            <strong className="text-on-surface block mt-0.5">{stay.checkInLabel}</strong>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              {t("checkOut")}
            </span>
            <strong className="text-on-surface block mt-0.5">{stay.checkOutLabel || "TBD"}</strong>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              {t("totalCost")}
            </span>
            <strong className="text-on-surface block mt-0.5 tabular-nums">
              {formatCurrencyExact(stay.totalCost, stayCurrency)}{" "}
              <span className="font-medium text-on-surface-variant">
                ({formatCurrencyExact(stay.perPersonCost, stayCurrency)}/pp)
              </span>
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              {stay.hostName ? t("host") : t("bookedVia")}
            </span>
            <strong className="text-on-surface block mt-0.5">
              {stay.hostName || stay.provider}
            </strong>
            {stay.hostPhone && <span className="text-secondary font-medium">{stay.hostPhone}</span>}
          </div>
        </div>

        {stay.amenities && stay.amenities.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {stay.amenities.map((a) => (
              <span
                key={a}
                className="px-2.5 py-1 rounded-full bg-surface-sandstone/70 text-on-surface text-[11px] font-medium"
              >
                {a}
              </span>
            ))}
          </div>
        )}

        <StayPolicyBar
          freeCancellationUntil={stay.freeCancellationUntil}
          affiliateDealId={stay.affiliateDealId}
        />

        <StayExpenseSyncBar
          totalCost={stay.totalCost}
          perPersonCost={stay.perPersonCost}
          currency={stayCurrency}
          isExpenseLogged={isExpenseLogged}
          onLogExpense={onLogExpense}
        />

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-border-stone/45">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenQr(stay)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors shadow-2xs"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>{t("offlineVoucher")}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-sandstone/80 text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
            >
              {copiedGps ? (
                <Check className="w-4 h-4 text-secondary" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copiedGps ? t("addressCopied") : t("copyAddress")}</span>
            </button>
          </div>

          {actions && <div className="flex items-center">{actions}</div>}
        </div>
      </div>
    </section>
  );
}
