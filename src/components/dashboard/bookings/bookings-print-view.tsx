"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BedDouble, Bus, CalendarDays, MapPin, Phone, ShieldCheck, Ticket, Users } from "lucide-react";
import QRCode from "qrcode";
import { resolveMemberDisplayName } from "@/lib/expenses-summary";
import { isActiveTransportBooking, readTransportMetadata } from "@/lib/transport-helpers";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import { resolveVoucherQrPayload } from "@/lib/voucher-qr";
import type { TripBooking, TripRoom } from "@/lib/types";

function PrintVoucherQr({ booking }: { booking: TripBooking }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const resolved = useMemo(() => resolveVoucherQrPayload(booking), [booking]);

  useEffect(() => {
    if (!resolved.payload) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(resolved.payload, {
      width: 192,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0D1C2E", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [resolved.payload]);

  if (!dataUrl) return null;

  return (
    <div className="shrink-0 flex flex-col items-center gap-1 border border-outline-variant/60 rounded-lg p-1.5 bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt={`Voucher QR for ${booking.title}`}
        width={88}
        height={88}
        className="w-[88px] h-[88px] block"
      />
      <span className="font-mono text-[8px] text-on-surface-variant max-w-[92px] truncate">
        {booking.bookingRef || booking.pnr || "OFFLINE"}
      </span>
    </div>
  );
}

function getCategoryLabel(booking: TripBooking): string {
  if (booking.category === "accommodation") return "Accommodation";
  if (booking.category === "activity") return "Activity / Pass";
  if (booking.category === "dining") return "Dining";
  return booking.category.charAt(0).toUpperCase() + booking.category.slice(1);
}

function PrintCategoryIcon({
  category,
  isTransport,
}: {
  category: TripBooking["category"];
  isTransport: boolean;
}) {
  if (isTransport) return <Bus className="w-3 h-3 text-primary" aria-hidden="true" />;
  if (category === "accommodation") {
    return <BedDouble className="w-3 h-3 text-secondary" aria-hidden="true" />;
  }
  return <Ticket className="w-3 h-3 text-primary" aria-hidden="true" />;
}

function formatTransportTimes(booking: TripBooking, isTransport: boolean): string {
  if (!isTransport) return "";
  const meta = readTransportMetadata(booking);
  if (meta.departureTimeLocal && meta.arrivalTimeLocal) {
    return `${meta.departureTimeLocal} → ${meta.arrivalTimeLocal}`;
  }
  return meta.departureTimeLocal;
}

function buildReservationMeta(
  booking: TripBooking,
  isTransport: boolean,
  activeCount: number,
  currency: string,
  payerName: string
) {
  const times = formatTransportTimes(booking, isTransport);
  const perPerson =
    activeCount > 0 ? booking.totalCost / activeCount : booking.perPersonCost || booking.totalCost;

  return {
    refCode: booking.bookingRef || booking.pnr || "",
    perPerson,
    rowCurrency: booking.currency || currency,
    departureOrCheckIn: [booking.checkInLabel || "—", times].filter(Boolean).join(" · "),
    secondLabel: isTransport ? "Carrier" : "Check-out",
    secondValue: (isTransport ? booking.provider : booking.checkOutLabel) || "—",
    fourthLabel: isTransport ? "Paid by" : "Booked via",
    fourthValue: (isTransport ? payerName : booking.provider) || "—",
  };
}

function PrintReservationCard({
  booking,
  activeCount,
  currency,
  isTransport,
  resolvePayerName,
}: {
  booking: TripBooking;
  activeCount: number;
  currency: string;
  isTransport: boolean;
  resolvePayerName: (userId: string, fallback: string) => string;
}) {
  const payerName = resolvePayerName(booking.paidByUserId, booking.paidByName);
  const info = buildReservationMeta(booking, isTransport, activeCount, currency, payerName);
  const hostLine = [booking.hostName, booking.hostPhone].filter(Boolean).join(" · ");

  return (
    <article className="rounded-lg border border-outline-variant/90 p-3.5 flex items-start justify-between gap-4 break-inside-avoid bg-white">
      <div className="min-w-0 flex-1 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              <PrintCategoryIcon category={booking.category} isTransport={isTransport} />
              <span>{getCategoryLabel(booking)}</span>
            </div>
            <h3 className="font-display text-base font-bold text-on-surface leading-snug mt-0.5">
              {booking.title}
            </h3>
          </div>
          {info.refCode && (
            <div className="text-right shrink-0">
              <div className="text-[9px] uppercase tracking-wider text-on-surface-variant">
                Reference
              </div>
              <div className="font-mono text-xs font-bold text-on-surface">{info.refCode}</div>
            </div>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
          <div>
            <dt className="text-[9px] uppercase tracking-wide text-on-surface-variant">
              {isTransport ? "Departure" : "Check-in"}
            </dt>
            <dd className="font-semibold text-on-surface">{info.departureOrCheckIn}</dd>
          </div>
          <div>
            <dt className="text-[9px] uppercase tracking-wide text-on-surface-variant">
              {info.secondLabel}
            </dt>
            <dd className="font-semibold text-on-surface">{info.secondValue}</dd>
          </div>
          <div>
            <dt className="text-[9px] uppercase tracking-wide text-on-surface-variant">Total cost</dt>
            <dd className="font-semibold text-on-surface tabular-nums">
              {formatCurrencyExact(booking.totalCost, info.rowCurrency)}
              <span className="text-[10px] font-normal text-on-surface-variant ml-1">
                ({formatCurrencyExact(info.perPerson, info.rowCurrency)}/pp)
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-[9px] uppercase tracking-wide text-on-surface-variant">
              {info.fourthLabel}
            </dt>
            <dd className="font-semibold text-on-surface">{info.fourthValue}</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-1 text-[10px] text-on-surface-variant pt-0.5">
          {booking.locationLabel && (
            <div className="inline-flex items-start gap-1">
              <MapPin className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-words">{booking.locationLabel}</span>
            </div>
          )}
          {booking.freeCancellationUntil && (
            <div className="inline-flex items-center gap-1 text-secondary font-semibold">
              <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                {/^free/i.test(booking.freeCancellationUntil.trim())
                  ? booking.freeCancellationUntil
                  : `Free cancellation until ${booking.freeCancellationUntil}`}
              </span>
            </div>
          )}
          {hostLine && (
            <div className="inline-flex items-center gap-1">
              <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{hostLine}</span>
            </div>
          )}
          {!isTransport && payerName && (
            <div className="text-on-surface-variant">Paid by {payerName}</div>
          )}
        </div>
      </div>

      <PrintVoucherQr booking={booking} />
    </article>
  );
}

export function BookingsPrintView({
  trip,
  confirmedBookings,
  activeCount,
  currentUserId,
  currentUserName,
}: {
  trip: TripRoom;
  confirmedBookings: TripBooking[];
  activeCount: number;
  currentUserId: string;
  currentUserName: string;
}) {
  const locale = useLocale();
  const tCommon = useTranslations("common");
  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUserId;
  const activeParticipants = trip.participants.filter((p) => !p.leftAt);
  const resolveName = (userId: string, fallback: string) =>
    resolveMemberDisplayName(userId, fallback, effectiveUserId, currentUserName).name;

  const travelerNames = activeParticipants.map((p) => resolveName(p.userId, p.name)).filter(Boolean);
  const transportBookings = trip.bookings.filter(
    (b) => isActiveTransportBooking(b) && (b.status === "confirmed" || b.status === "locked")
  );
  const stayAndActivityBookings = confirmedBookings.filter(
    (b) => b.status === "confirmed" || b.status === "locked"
  );

  const staysTotal = stayAndActivityBookings.reduce((sum, b) => sum + b.totalCost, 0);
  const transportTotal = transportBookings.reduce((sum, b) => sum + b.totalCost, 0);
  const grandTotal = staysTotal + transportTotal;
  const perPersonGrand = activeCount > 0 ? grandTotal / activeCount : grandTotal;

  const printedDate = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="hidden print:flex flex-col gap-4 w-full text-on-surface bg-white">
      <header className="border-b-2 border-primary pb-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-widest text-primary">
            Facie Travel · Confirmed Booking Vouchers
          </div>
          <h1 className="font-display text-2xl font-bold text-on-surface leading-tight mt-0.5">
            {trip.title}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="w-3 h-3 text-primary" aria-hidden="true" />
              <span>
                {trip.dateRangeLabel} ({trip.nightsCount}n)
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3 text-primary" aria-hidden="true" />
              <span>
                {tCommon("travelersCount", { count: activeCount })}
                {travelerNames.length > 0 ? ` (${travelerNames.join(", ")})` : ""}
              </span>
            </span>
          </div>
        </div>
        <div className="text-right shrink-0 text-[10px] text-on-surface-variant">
          <div className="font-bold text-on-surface tabular-nums">
            {formatCurrencyExact(grandTotal, trip.currency)} total
          </div>
          <div className="tabular-nums">
            {formatCurrencyExact(perPersonGrand, trip.currency)}/pp
          </div>
          <div className="mt-0.5">Printed {printedDate}</div>
        </div>
      </header>

      {stayAndActivityBookings.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            Stays & Activity Vouchers ({stayAndActivityBookings.length})
          </h2>
          {stayAndActivityBookings.map((booking) => (
            <PrintReservationCard
              key={booking.id}
              booking={booking}
              activeCount={activeCount}
              currency={trip.currency}
              isTransport={false}
              resolvePayerName={resolveName}
            />
          ))}
        </section>
      )}

      {transportBookings.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            Confirmed Transport ({transportBookings.length})
          </h2>
          {transportBookings.map((booking) => (
            <PrintReservationCard
              key={booking.id}
              booking={booking}
              activeCount={activeCount}
              currency={trip.currency}
              isTransport
              resolvePayerName={resolveName}
            />
          ))}
        </section>
      )}

      <section className="rounded-lg bg-surface-container-low border border-outline-variant/70 px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs break-inside-avoid">
        <div className="text-on-surface-variant">
          <span>Stays & Activities: </span>
          <strong className="text-on-surface tabular-nums">
            {formatCurrencyExact(staysTotal, trip.currency)}
          </strong>
          {transportBookings.length > 0 && (
            <>
              <span className="mx-2">·</span>
              <span>Transport: </span>
              <strong className="text-on-surface tabular-nums">
                {formatCurrencyExact(transportTotal, trip.currency)}
              </strong>
            </>
          )}
        </div>
        <div className="font-display font-bold text-primary tabular-nums shrink-0">
          {formatCurrencyExact(grandTotal, trip.currency)} ({formatCurrencyExact(perPersonGrand, trip.currency)}/pp)
        </div>
      </section>

      <footer className="pt-2 border-t border-outline-variant/60 text-[9px] text-on-surface-variant flex items-center justify-between">
        <span>Generated by Facie Travel · Private member budgets and card numbers are never printed.</span>
        <span>{trip.locationSummary || trip.regionLabel}</span>
      </footer>
    </div>
  );
}
