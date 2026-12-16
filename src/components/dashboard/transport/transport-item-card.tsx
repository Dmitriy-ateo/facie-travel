"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Bus,
  Car,
  Check,
  Clock,
  ExternalLink,
  Navigation,
  PlaneTakeoff,
  QrCode,
  TrainFront,
  Wallet,
} from "lucide-react";
import { BookingActions } from "@/components/dashboard/bookings/confirmed-reservation-cards";
import { sanitizeExternalHttpUrl } from "@/lib/affiliate/deeplinks";
import {
  isTransportCategory,
  readTransportMetadata,
  type TransportMetadata,
} from "@/lib/transport-helpers";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TransportBookingCategory, TripBooking } from "@/lib/types";

const MODE_META: Record<
  TransportBookingCategory,
  {
    icon: typeof PlaneTakeoff;
    labelKey: "modeFlight" | "modeTrain" | "modeBus" | "modeVehicle" | "modeTransfer";
  }
> = {
  flight: { icon: PlaneTakeoff, labelKey: "modeFlight" },
  train: { icon: TrainFront, labelKey: "modeTrain" },
  bus: { icon: Bus, labelKey: "modeBus" },
  vehicle: { icon: Car, labelKey: "modeVehicle" },
  transfer: { icon: Navigation, labelKey: "modeTransfer" },
};

function TransportRouteStrip({
  mode,
  booking,
  meta,
}: {
  mode: TransportBookingCategory;
  booking: TripBooking;
  meta: TransportMetadata;
}) {
  const t = useTranslations("transport");
  const isLocal = mode === "vehicle" || mode === "transfer";
  const originText = meta.originLabel || booking.locationLabel;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-surface-sandstone/45 text-xs">
      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
          {isLocal ? t("pickupLabel") : t("departureLabel")}
        </span>
        <div className="font-semibold text-on-surface flex items-center gap-1.5 flex-wrap">
          <span>{booking.checkInLabel}</span>
          {meta.departureTimeLocal && (
            <span className="inline-flex items-center gap-1 font-mono text-primary">
              <Clock className="w-3 h-3" aria-hidden="true" />
              {meta.departureTimeLocal}
            </span>
          )}
        </div>
        {originText && <span className="text-[11px] text-on-surface-variant truncate">{originText}</span>}
      </div>

      <div className="flex flex-col gap-0.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
          {isLocal ? t("dropoffLabel") : t("arrivalLabel")}
        </span>
        <div className="font-semibold text-on-surface flex items-center gap-1.5 flex-wrap">
          <span>{booking.checkOutLabel || booking.checkInLabel}</span>
          {meta.arrivalTimeLocal && (
            <span className="inline-flex items-center gap-1 font-mono text-secondary">
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
              {meta.arrivalTimeLocal}
            </span>
          )}
        </div>
        {meta.destinationLabel && (
          <span className="text-[11px] text-on-surface-variant truncate">{meta.destinationLabel}</span>
        )}
      </div>
    </div>
  );
}

function TransportExpenseSyncBar({
  booking,
  currency,
  isExpenseLogged,
  onLogExpense,
}: {
  booking: TripBooking;
  currency: string;
  isExpenseLogged: boolean;
  onLogExpense?: (booking: TripBooking) => void;
}) {
  const tBookings = useTranslations("bookings");
  const [logging, setLogging] = useState(false);
  const synced = isExpenseLogged || logging;
  if (booking.totalCost <= 0 || (!synced && !onLogExpense)) return null;

  return (
    <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-xl bg-surface-container-low/75 text-xs">
      {synced ? (
        <span className="inline-flex items-center gap-1.5 font-semibold text-secondary">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {tBookings("syncedToExpenses", {
              amount: formatCurrencyExact(booking.perPersonCost, currency),
            })}
          </span>
        </span>
      ) : (
        <>
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <Wallet className="w-3.5 h-3.5 text-tertiary" aria-hidden="true" />
            <span>{tBookings("notYetSplit")}</span>
          </span>
          {onLogExpense && (
            <button
              type="button"
              disabled={logging}
              onClick={() => {
                if (logging) return;
                setLogging(true);
                onLogExpense(booking);
              }}
              className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-55"
            >
              {tBookings("logExpense", {
                amount: formatCurrencyExact(booking.totalCost, currency),
              })}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function TransportItemCard({
  booking,
  currency,
  currentUserId,
  isOrganizer,
  isExpenseLogged,
  onOpenQr,
  onEdit,
  onCancel,
  onLogExpense,
}: {
  booking: TripBooking;
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  isExpenseLogged: boolean;
  onOpenQr: (booking: TripBooking) => void;
  onEdit: (booking: TripBooking) => void;
  onCancel: (booking: TripBooking) => void;
  onLogExpense?: (booking: TripBooking) => void;
}) {
  const t = useTranslations("transport");
  const tDash = useTranslations("dashboard");
  const mode: TransportBookingCategory = isTransportCategory(booking.category)
    ? booking.category
    : "flight";
  const { icon: Icon, labelKey } = MODE_META[mode];
  const meta = readTransportMetadata(booking);
  const itemCurrency = booking.currency || currency;
  const ticketHref = booking.affiliateDealId
    ? `/api/go/${encodeURIComponent(booking.affiliateDealId)}?src=transport`
    : sanitizeExternalHttpUrl(booking.externalUrl);

  return (
    <article className="rounded-2xl bg-surface-container-lowest p-4 sm:p-5 shadow-2xs ring-1 ring-border-stone/60 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-surface-sandstone text-primary flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-surface-sandstone/80 text-primary text-[10px] font-bold uppercase tracking-wide">
                {t(labelKey)}
              </span>
              {meta.carrierNumber && (
                <span className="px-2 py-0.5 rounded-md bg-surface-container-high text-on-surface font-mono text-[11px] font-semibold">
                  {meta.carrierNumber}
                </span>
              )}
              {booking.bookingRef && (
                <span className="text-[11px] text-on-surface-variant font-mono">
                  Ref: {booking.bookingRef}
                </span>
              )}
            </div>
            <h3 className="font-display text-base font-bold text-on-surface leading-snug mt-1">
              {booking.title}
            </h3>
            <p className="text-xs text-on-surface-variant mt-0.5">{booking.provider}</p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-display text-base font-bold text-on-surface tabular-nums">
            {formatCurrencyExact(booking.totalCost, itemCurrency)}
          </div>
          {booking.totalCost > 0 && (
            <div className="text-[11px] text-on-surface-variant tabular-nums">
              {formatCurrencyExact(booking.perPersonCost, itemCurrency)}
              {tDash("perPerson")}
            </div>
          )}
        </div>
      </div>

      <TransportRouteStrip mode={mode} booking={booking} meta={meta} />

      {meta.notes && (
        <p className="text-xs text-on-surface-variant leading-relaxed px-1">{meta.notes}</p>
      )}

      <TransportExpenseSyncBar
        booking={booking}
        currency={itemCurrency}
        isExpenseLogged={isExpenseLogged}
        onLogExpense={onLogExpense}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-stone/45">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQr(booking)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-sandstone/80 text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>{t("voucherQr")}</span>
          </button>

          {ticketHref && (
            <a
              href={ticketHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-low ring-1 ring-border-stone/60 text-primary text-xs font-semibold hover:bg-surface-sandstone/60 transition-colors"
            >
              <span>{t("openTicketLink")}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        <BookingActions
          booking={booking}
          currentUserId={currentUserId}
          isOrganizer={isOrganizer}
          onEdit={onEdit}
          onCancel={onCancel}
        />
      </div>
    </article>
  );
}
