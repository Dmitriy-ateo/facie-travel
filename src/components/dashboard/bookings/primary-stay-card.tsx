"use client";

import { useState } from "react";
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
import type { TripBooking } from "@/lib/types";

export function BookingKpiStrip({
  totalBooked,
  ppBooked,
  bookingsCount,
  stay,
}: {
  totalBooked: number;
  ppBooked: number;
  bookingsCount: number;
  stay?: TripBooking;
}) {
  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-border-stone/40 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>Total Committed Budget</span>
          <Wallet className="w-4 h-4 text-tertiary" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="font-display text-3xl font-bold text-on-surface tabular-nums">
            €{totalBooked.toLocaleString("en-US")}
          </span>
          <span className="text-xs text-on-surface-variant">pooled</span>
        </div>
        <div className="mt-2 pt-2 border-t border-surface-container flex items-center justify-between text-xs">
          <span className="text-on-surface-variant">Per person share</span>
          <span className="font-semibold text-on-surface tabular-nums">
            €{ppBooked.toFixed(2)} pp
          </span>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-border-stone/40 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>Core Reservations</span>
          <BadgeCheck className="w-4 h-4 text-secondary" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="font-display text-3xl font-bold text-secondary">
            {bookingsCount > 0 ? "100%" : "0%"}
          </span>
          <span className="text-xs font-semibold text-secondary">
            {bookingsCount > 0 ? "Secured" : "Pending"}
          </span>
        </div>
        <div className="mt-2 pt-2 border-t border-surface-container flex items-center justify-between text-xs">
          <span className="text-on-surface-variant">Stays, flights &amp; passes</span>
          <span className="font-semibold text-tertiary">{bookingsCount} vouchers</span>
        </div>
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-border-stone/40 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>Next Cancellation Deadline</span>
          <AlarmClock className="w-4 h-4 text-warning-ochre" />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <span className="font-display text-3xl font-bold text-warning-ochre tabular-nums">
            {stay?.freeCancellationDaysLeft ?? 0} Days
          </span>
          <span className="text-xs text-on-surface-variant">remaining</span>
        </div>
        <div className="mt-2 pt-2 border-t border-surface-container flex items-center justify-between text-xs">
          <span className="text-on-surface-variant">Free refund until</span>
          <span className="font-semibold text-on-surface">
            {stay?.freeCancellationUntil || "Not set"}
          </span>
        </div>
      </div>
    </section>
  );
}

interface PrimaryStayCardProps {
  stay: TripBooking;
  coverGradient: string;
  onOpenQr: (booking: TripBooking) => void;
}

export function PrimaryStayCard({ stay, coverGradient, onOpenQr }: PrimaryStayCardProps) {
  const [copiedGps, setCopiedGps] = useState(false);

  const handleCopyAddress = async () => {
    const ok = await copyToClipboard(stay.locationLabel);
    if (ok) {
      setCopiedGps(true);
      window.setTimeout(() => setCopiedGps(false), 2000);
    }
  };

  return (
    <section className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm border border-border-stone/40 flex flex-col">
      <div
        className={`relative p-5 bg-gradient-to-br ${coverGradient} text-white flex flex-col justify-between min-h-[170px]`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-secondary text-white text-[11px] font-semibold uppercase">
              Primary Stay
            </span>
            <span className="px-2.5 py-0.5 rounded bg-surface-sandstone text-on-surface text-[11px] font-semibold">
              Unanimous Vote
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-container-lowest/90 text-on-surface text-[11px] font-semibold flex items-center gap-1">
            <Lock className="w-3 h-3 text-tertiary" />
            Ref: {stay.bookingRef}
          </span>
        </div>

        <div className="mt-6">
          <span className="text-[11px] uppercase tracking-wider text-surface-sandstone font-semibold">
            {stay.locationLabel}
          </span>
          <h2 className="font-display text-2xl font-bold mt-0.5">{stay.title}</h2>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-lg bg-surface-sandstone/40 text-xs">
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              Check-in
            </span>
            <strong className="text-on-surface block mt-0.5">{stay.checkInLabel}</strong>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              Check-out
            </span>
            <strong className="text-on-surface block mt-0.5">{stay.checkOutLabel || "TBD"}</strong>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              Total Cost
            </span>
            <strong className="text-on-surface block mt-0.5 tabular-nums">
              €{stay.totalCost.toFixed(2)} (€{stay.perPersonCost}/pp)
            </strong>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold block">
              Host
            </span>
            <strong className="text-on-surface block mt-0.5">
              {stay.hostName || stay.provider}
            </strong>
            {stay.hostPhone && <span className="text-secondary font-medium">{stay.hostPhone}</span>}
          </div>
        </div>

        {stay.amenities && (
          <div className="flex flex-wrap gap-2">
            {stay.amenities.map((a) => (
              <span
                key={a}
                className="px-2.5 py-1 rounded-md bg-surface-container-high text-on-surface text-xs font-medium"
              >
                {a}
              </span>
            ))}
          </div>
        )}

        <div className="p-3.5 rounded-lg bg-surface-container-low flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <div className="font-display font-semibold text-on-surface">
                Zero Penalty Free Cancellation
              </div>
              <div className="text-on-surface-variant">
                {stay.freeCancellationUntil
                  ? `100% refund eligible through ${stay.freeCancellationUntil}`
                  : "Flexible partner policy synced"}
              </div>
            </div>
          </div>
          {stay.affiliateDealId && (
            <a
              href={`/api/go/${stay.affiliateDealId}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              Open Partner Listing <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQr(stay)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-white text-xs font-semibold hover:bg-primary"
          >
            <QrCode className="w-4 h-4" />
            <span>Offline Voucher &amp; QR</span>
          </button>
          <button
            type="button"
            onClick={handleCopyAddress}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high"
          >
            {copiedGps ? <Check className="w-4 h-4 text-secondary" /> : <Copy className="w-4 h-4" />}
            <span>{copiedGps ? "Address Copied!" : "Copy GPS & Address"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
