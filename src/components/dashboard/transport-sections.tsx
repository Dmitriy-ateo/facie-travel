"use client";

import {
  Car,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  KeyRound,
  Lock,
  Luggage,
  MapPin,
  PlaneTakeoff,
  QrCode,
  Route,
} from "lucide-react";
import type { TransportLeg, TripBooking } from "@/lib/types";

export function FlightLogisticsCard({
  flightBooking,
  participantCount,
  onOpenBoardingPasses,
}: {
  flightBooking: TripBooking;
  participantCount: number;
  onOpenBoardingPasses: () => void;
}) {
  return (
    <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-border-stone/40 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-surface-sandstone flex items-center justify-center text-primary">
            <PlaneTakeoff className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-lg font-semibold text-on-surface">
                {flightBooking.title}
              </h2>
              <span className="text-xs px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-mono">
                {flightBooking.bookingRef}
              </span>
            </div>
            <span className="text-xs text-on-surface-variant">
              {flightBooking.provider} • PNR:{" "}
              <span className="font-mono text-on-surface font-semibold">
                {flightBooking.pnr || "SYNCED"}
              </span>
            </span>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold flex items-center gap-1">
          <Lock className="w-3.5 h-3.5" /> Confirmed &amp; Group Locked
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-surface-sandstone/60 p-4 rounded-lg flex flex-col gap-1.5">
          <span className="self-start px-2 py-0.5 rounded bg-surface-container-lowest text-primary text-[11px] font-semibold uppercase">
            Outbound
          </span>
          <div className="font-display text-sm font-semibold text-on-surface mt-1">
            {flightBooking.checkInLabel}
          </div>
          <span className="text-xs text-on-surface-variant">{flightBooking.locationLabel}</span>
        </div>

        <div className="bg-surface-sandstone/60 p-4 rounded-lg flex flex-col gap-1.5">
          <span className="self-start px-2 py-0.5 rounded bg-surface-container-lowest text-on-surface-variant text-[11px] font-semibold uppercase">
            Return
          </span>
          <div className="font-display text-sm font-semibold text-on-surface mt-1">
            {flightBooking.checkOutLabel || "Return details synced"}
          </div>
          <span className="text-xs text-on-surface-variant">{flightBooking.provider}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3 rounded-lg bg-surface-container-low">
          <span className="text-[11px] text-on-surface-variant font-semibold block mb-1">
            {participantCount} Assigned Group Seats
          </span>
          <div className="font-mono text-xs font-bold text-on-surface">
            {flightBooking.metadata?.seats || "Seated together"}
          </div>
          <span className="text-[11px] text-tertiary block mt-1">Group allocation synced</span>
        </div>
        <div className="p-3 rounded-lg bg-surface-container-low">
          <span className="text-[11px] text-on-surface-variant font-semibold flex items-center gap-1 mb-1">
            <Luggage className="w-3.5 h-3.5" /> Baggage Allowance
          </span>
          <div className="font-display text-sm font-semibold text-on-surface">
            {flightBooking.metadata?.baggage || "23kg Checked + 1 Cabin Bag"}
          </div>
          <span className="text-[11px] text-on-surface-variant">Included in base fare</span>
        </div>
        <div className="p-3 rounded-lg bg-surface-container-low">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-on-surface-variant font-semibold">Group Financials</span>
            <span className="text-tertiary font-semibold">Paid in Full</span>
          </div>
          <div className="font-display text-lg font-bold text-on-surface tabular-nums mt-0.5">
            €{flightBooking.perPersonCost.toFixed(2)}{" "}
            <span className="text-xs font-normal text-on-surface-variant">/ pp</span>
          </div>
          <span className="text-[11px] text-on-surface-variant">
            €{flightBooking.totalCost.toLocaleString("en-US")} paid by {flightBooking.paidByName}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-sandstone text-on-surface hover:bg-surface-container-high text-xs font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>Group Voucher PDF</span>
          </button>
          <button
            type="button"
            onClick={onOpenBoardingPasses}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest text-xs font-semibold"
          >
            <QrCode className="w-4 h-4" />
            <span>{participantCount} Boarding Passes</span>
          </button>
        </div>
        {flightBooking.affiliateDealId && (
          <a
            href={`/api/go/${flightBooking.affiliateDealId}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-white hover:bg-primary text-xs font-semibold"
          >
            <span>Compare Live Fares (Partner Link)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </section>
  );
}

export function VehicleRentalCard({ vehicleBooking }: { vehicleBooking: TripBooking }) {
  return (
    <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-border-stone/40 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-surface-sandstone flex items-center justify-center text-primary">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-lg font-semibold text-on-surface">
                {vehicleBooking.title}
              </h2>
              <span className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant text-[11px] font-semibold">
                {vehicleBooking.metadata?.transmission || "Automatic"}
              </span>
            </div>
            <span className="text-xs text-on-surface-variant">
              {vehicleBooking.provider} • Ref:{" "}
              <span className="font-mono font-semibold text-on-surface">
                {vehicleBooking.bookingRef}
              </span>
            </span>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> Vehicle Guaranteed
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-surface-sandstone/60">
          <span className="text-[11px] text-on-surface-variant font-semibold flex items-center gap-1">
            <KeyRound className="w-3.5 h-3.5 text-tertiary" /> Pick-up
          </span>
          <div className="font-display text-sm font-semibold text-on-surface mt-1">
            {vehicleBooking.checkInLabel}
          </div>
          <span className="text-xs text-on-surface-variant">{vehicleBooking.locationLabel}</span>
        </div>
        <div className="p-3 rounded-lg bg-surface-sandstone/60">
          <span className="text-[11px] text-on-surface-variant font-semibold flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-primary" /> Return Drop-off
          </span>
          <div className="font-display text-sm font-semibold text-on-surface mt-1">
            {vehicleBooking.checkOutLabel || "Synced"}
          </div>
          <span className="text-xs text-on-surface-variant">
            {vehicleBooking.metadata?.drivers || "Group drivers assigned"}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between p-3 rounded-lg bg-surface-container-low gap-3">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <span className="text-[10px] text-on-surface-variant block">Total Rental</span>
            <span className="font-display text-sm font-bold text-on-surface tabular-nums">
              €{vehicleBooking.totalCost.toFixed(2)}
            </span>
          </div>
          <div className="h-6 w-px bg-border-stone" />
          <div>
            <span className="text-[10px] text-on-surface-variant block">Per Person Share</span>
            <span className="font-display text-sm font-bold text-primary tabular-nums">
              €{vehicleBooking.perPersonCost.toFixed(2)}
            </span>
          </div>
          <div className="h-6 w-px bg-border-stone" />
          <div>
            <span className="text-[10px] text-on-surface-variant block">Protection</span>
            <span className="text-xs font-semibold text-tertiary">Zero Deductible Waiver</span>
          </div>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container">
          {vehicleBooking.metadata?.transponder || "Toll Pass Ready"}
        </span>
      </div>
    </section>
  );
}

export function RouteLegsMatrix({
  legs,
  locationSummary,
}: {
  legs: TransportLeg[];
  locationSummary: string;
}) {
  return (
    <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-border-stone/40 flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-surface-sandstone flex items-center justify-center text-primary">
            <Route className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-on-surface">
              Transit Routes &amp; Drive Times Matrix
            </h2>
            <span className="text-xs text-on-surface-variant">
              Calibrated navigation legs for {locationSummary}
            </span>
          </div>
        </div>
        <span className="text-[11px] text-on-surface-variant">Offline-synced route matrix</span>
      </div>

      {legs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {legs.map((leg) => (
            <div
              key={leg.id}
              className="p-3.5 rounded-lg bg-surface-sandstone/50 flex items-center justify-between gap-3 hover:bg-surface-sandstone transition-colors"
            >
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-primary-container text-white flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                  {leg.order}
                </span>
                <div>
                  <div className="font-display text-sm font-semibold text-on-surface">
                    {leg.fromLabel} → {leg.toLabel}
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    {leg.distanceKm} km · {leg.routeNotes}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display text-sm font-bold text-tertiary">
                  {leg.durationLabel}
                </div>
                <div className="text-[10px] text-on-surface-variant">{leg.tollOrParkingNote}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-on-surface-variant">
          No transit legs logged yet. Once destination consensus locks, Facie generates route legs
          automatically.
        </p>
      )}

      <div className="p-3.5 rounded-lg bg-surface-container-high/60 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-warning-ochre shrink-0 mt-0.5" />
        <div className="text-xs text-on-surface-variant leading-relaxed">
          <strong className="text-on-surface block mb-0.5">Local Tolls &amp; Parking Advisory</strong>
          Verify local low-emission / historic-center restrictions and exterior harbor parking lots
          cached in your offline schedule before departing.
        </div>
      </div>
    </section>
  );
}
