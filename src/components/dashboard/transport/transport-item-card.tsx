"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Bus,
  Car,
  CheckCircle2,
  ExternalLink,
  Navigation,
  PlaneTakeoff,
  QrCode,
  TrainFront,
  Wallet,
} from "lucide-react";
import { sanitizeExternalHttpUrl } from "@/lib/affiliate/deeplinks";
import { canEditOrRemoveBooking } from "@/lib/stay-shortlist";
import {
  computeRouteDurationLabel,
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

function formatEndpointSubline(
  time: string,
  dateLabel: string,
  place: string,
  fallback: string
): string {
  if (time) return [dateLabel, place].filter(Boolean).join(" · ");
  return place || fallback;
}

function resolveRouteCenterLabel(
  mode: TransportBookingCategory,
  booking: TripBooking,
  meta: TransportMetadata,
  directLabel: string,
  localLabel: string
): string {
  const isMultiDay = Boolean(
    booking.startDateIso && booking.endDateIso && booking.startDateIso !== booking.endDateIso
  );
  if (mode !== "vehicle" && !isMultiDay) {
    const duration = computeRouteDurationLabel(meta.departureTimeLocal, meta.arrivalTimeLocal);
    if (duration) return `${duration} · ${directLabel}`;
  }
  return mode === "vehicle" || mode === "transfer" ? localLabel : directLabel;
}

function TransportRouteTimeline({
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
  const centerLabel = resolveRouteCenterLabel(
    mode,
    booking,
    meta,
    t("directLabel"),
    `${t("pickupLabel")} → ${t("dropoffLabel")}`
  );
  const endDateLabel = booking.checkOutLabel || booking.checkInLabel;

  return (
    <div className="py-2 grid grid-cols-3 items-center gap-3">
      <div className="min-w-0">
        <p className="font-display text-lg sm:text-xl font-bold text-on-surface tabular-nums leading-tight">
          {meta.departureTimeLocal || booking.checkInLabel}
        </p>
        <p className="text-xs text-on-surface-variant truncate mt-0.5">
          {formatEndpointSubline(
            meta.departureTimeLocal,
            booking.checkInLabel,
            meta.originLabel || booking.locationLabel,
            isLocal ? t("pickupLabel") : t("departureLabel")
          )}
        </p>
      </div>

      <div className="flex flex-col items-center gap-1.5 px-1">
        <span className="text-[11px] text-on-surface-variant tabular-nums text-center">
          {centerLabel}
        </span>
        <div className="w-full flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
          <div className="h-px flex-1 bg-outline-variant" />
          <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
        </div>
      </div>

      <div className="text-right min-w-0">
        <p className="font-display text-lg sm:text-xl font-bold text-on-surface tabular-nums leading-tight">
          {meta.arrivalTimeLocal || endDateLabel}
        </p>
        <p className="text-xs text-on-surface-variant truncate mt-0.5">
          {formatEndpointSubline(
            meta.arrivalTimeLocal,
            endDateLabel,
            meta.destinationLabel,
            isLocal ? t("dropoffLabel") : t("arrivalLabel")
          )}
        </p>
      </div>
    </div>
  );
}

function TransportFooterExpenseStatus({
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
  if (booking.totalCost <= 0 || (!synced && !onLogExpense)) return <span />;

  if (synced) {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-success"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {tBookings("syncedToExpenses", {
            amount: formatCurrencyExact(booking.perPersonCost, currency),
          })}
        </span>
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={logging}
      onClick={() => {
        if (logging) return;
        setLogging(true);
        onLogExpense?.(booking);
      }}
      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-55"
    >
      <Wallet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {tBookings("logExpense", {
          amount: formatCurrencyExact(booking.totalCost, currency),
        })}
      </span>
    </button>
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
  const tCommon = useTranslations("common");
  const tDash = useTranslations("dashboard");
  const mode: TransportBookingCategory = isTransportCategory(booking.category)
    ? booking.category
    : "flight";
  const { icon: Icon } = MODE_META[mode];
  const meta = readTransportMetadata(booking);
  const itemCurrency = booking.currency || currency;
  const ticketHref = booking.affiliateDealId
    ? `/api/go/${encodeURIComponent(booking.affiliateDealId)}?src=transport`
    : sanitizeExternalHttpUrl(booking.externalUrl);
  const canEdit = canEditOrRemoveBooking(booking, currentUserId, isOrganizer);
  const showCarrierInLine =
    Boolean(meta.carrierNumber) &&
    !booking.title.toLowerCase().includes(meta.carrierNumber.toLowerCase());
  const providerLine = [booking.provider, showCarrierInLine ? meta.carrierNumber : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 flex flex-col gap-3.5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <h3 className="font-display text-base font-bold text-on-surface leading-snug">
              {booking.title}
            </h3>
            {providerLine && (
              <span className="text-xs text-on-surface-variant">{providerLine}</span>
            )}
            {booking.bookingRef && (
              <span className="font-mono text-xs text-on-surface-variant">
                #{booking.bookingRef}
              </span>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="font-display text-lg font-bold text-on-surface tabular-nums">
            {formatCurrencyExact(booking.totalCost, itemCurrency)}
          </span>
          {booking.totalCost > 0 && (
            <span className="text-xs text-on-surface-variant tabular-nums ml-1.5">
              ({formatCurrencyExact(booking.perPersonCost, itemCurrency)}
              {tDash("perPerson")})
            </span>
          )}
        </div>
      </header>

      <TransportRouteTimeline mode={mode} booking={booking} meta={meta} />

      {meta.notes && (
        <p className="text-xs text-on-surface-variant leading-relaxed">{meta.notes}</p>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-outline-variant">
        <TransportFooterExpenseStatus
          booking={booking}
          currency={itemCurrency}
          isExpenseLogged={isExpenseLogged}
          onLogExpense={onLogExpense}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenQr(booking)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-low text-on-surface text-xs font-bold hover:bg-surface-container transition-colors cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>{t("voucherQr")}</span>
          </button>

          {ticketHref && (
            <a
              href={ticketHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-low text-primary text-xs font-bold hover:bg-surface-container transition-colors"
            >
              <span>{t("openTicketLink")}</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => onEdit(booking)}
                className="px-1.5 py-1 text-xs font-bold text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
              >
                {tCommon("edit")}
              </button>
              <button
                type="button"
                onClick={() => onCancel(booking)}
                className="px-1.5 py-1 text-xs font-bold text-on-surface-variant hover:text-error transition-colors cursor-pointer"
              >
                {tCommon("cancel")}
              </button>
            </>
          )}
        </div>
      </footer>
    </article>
  );
}
