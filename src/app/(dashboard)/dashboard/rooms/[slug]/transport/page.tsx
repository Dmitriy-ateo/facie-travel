"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import {
  FlightLogisticsCard,
  RouteLegsMatrix,
  VehicleRentalCard,
} from "@/components/dashboard/transport-sections";
import { VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";
import type { TripBooking } from "@/lib/types";

export default function RoomTransportPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "sicily-2026";
  const { getTripBySlug } = useFacieStore();
  const trip = getTripBySlug(slug) ?? SEED_TRIPS[0];
  const [qrBooking, setQrBooking] = useState<TripBooking | null>(null);

  const flightBooking = trip.bookings.find((b) => b.category === "flight");
  const vehicleBooking = trip.bookings.find((b) => b.category === "vehicle");
  const totalKm = trip.transportLegs.reduce((sum, l) => sum + l.distanceKm, 0);
  const transitPerPerson =
    (flightBooking?.perPersonCost ?? 0) + (vehicleBooking?.perPersonCost ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] font-semibold uppercase tracking-wider">
              {trip.status === "booked" ? "Confirmed Expedition" : "Planning Transit"}
            </span>
            <span className="flex items-center gap-1 text-tertiary font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
              All {trip.participants.length} Travelers Synchronized
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Transport &amp; Drive Matrix
          </h1>
          <p className="text-sm text-on-surface-variant max-w-2xl">
            Centralized transit dispatch: group flights, terminal vehicle pick-up, and calibrated
            drive times from your base hub.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-surface-container-low p-2 rounded-xl flex-wrap">
          <div className="px-3 py-1.5 bg-surface-container-lowest rounded-lg">
            <span className="text-[10px] font-semibold text-on-surface-variant block">
              Transit Spend / pp
            </span>
            <span className="font-display text-base font-bold text-primary tabular-nums">
              €{transitPerPerson.toFixed(2)}
            </span>
          </div>
          <div className="px-3 py-1.5 bg-surface-container-lowest rounded-lg">
            <span className="text-[10px] font-semibold text-on-surface-variant block">
              Total Distance
            </span>
            <span className="font-display text-base font-bold text-tertiary tabular-nums">
              {totalKm > 0 ? `~${totalKm} km` : "TBD"}
            </span>
          </div>
          <div className="px-3 py-1.5 bg-surface-container-lowest rounded-lg">
            <span className="text-[10px] font-semibold text-on-surface-variant block">Status</span>
            <span className="flex items-center gap-1 text-tertiary text-xs font-bold">
              <BadgeCheck className="w-4 h-4" /> Synced
            </span>
          </div>
        </div>
      </div>

      {flightBooking && (
        <FlightLogisticsCard
          flightBooking={flightBooking}
          participantCount={trip.participants.length}
          onOpenBoardingPasses={() => setQrBooking(flightBooking)}
        />
      )}

      {vehicleBooking && <VehicleRentalCard vehicleBooking={vehicleBooking} />}

      <RouteLegsMatrix legs={trip.transportLegs} locationSummary={trip.locationSummary} />

      <VoucherQrModal
        booking={qrBooking}
        participantCount={trip.participants.length}
        onClose={() => setQrBooking(null)}
      />
    </div>
  );
}
