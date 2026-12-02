"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Car, FileDown, PlaneTakeoff, Plus, QrCode, Ticket, WifiOff } from "lucide-react";
import { AddBookingModal, VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import {
  BookingKpiStrip,
  PrimaryStayCard,
} from "@/components/dashboard/bookings/primary-stay-card";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";
import type { TripBooking } from "@/lib/types";

export default function RoomBookingsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "sicily-2026";
  const { getTripBySlug, addCustomBooking, currentUser } = useFacieStore();
  const trip = getTripBySlug(slug) ?? SEED_TRIPS[0];

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [qrBooking, setQrBooking] = useState<TripBooking | null>(null);

  const totalBooked = trip.bookings.reduce((s, b) => s + b.totalCost, 0);
  const activeCount = trip.participants.filter((p) => !p.leftAt).length;
  const ppBooked = activeCount > 0 ? totalBooked / activeCount : totalBooked;

  const stay = trip.bookings.find((b) => b.category === "accommodation");
  const flight = trip.bookings.find((b) => b.category === "flight");
  const vehicle = trip.bookings.find((b) => b.category === "vehicle");
  const extras = trip.bookings.filter((b) => b.category === "activity" || b.category === "dining");

  return (
    <div className="flex flex-col gap-6">
      <section className="w-full bg-surface-sandstone/75 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
              Consensus Confirmed
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-container/15 text-tertiary text-[11px] font-semibold">
              <WifiOff className="w-3 h-3" />
              Offline Cached for PWA Ready
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
            Bookings &amp; Offline Vouchers
          </h1>
          <p className="text-xs text-on-surface-variant">
            {trip.dateRangeLabel} • {activeCount} Travelers • FTC disclosure: partner links support
            Facie at no extra cost to you.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface text-xs font-semibold shadow-xs hover:bg-surface-container-high"
          >
            <FileDown className="w-4 h-4" />
            <span>Consolidated PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-white text-xs font-semibold shadow-xs hover:bg-primary"
          >
            <Plus className="w-4 h-4" />
            <span>Add Custom Reservation</span>
          </button>
        </div>
      </section>

      <BookingKpiStrip
        totalBooked={totalBooked}
        ppBooked={ppBooked}
        bookingsCount={trip.bookings.length}
        stay={stay}
      />

      {stay && (
        <PrimaryStayCard stay={stay} coverGradient={trip.coverGradient} onOpenQr={setQrBooking} />
      )}

      {(flight || vehicle) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {flight && (
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-border-stone/40 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                    <PlaneTakeoff className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-on-surface">
                      {flight.title}
                    </h3>
                    <span className="text-[11px] text-on-surface-variant">
                      Ref: {flight.bookingRef} • {flight.provider}
                    </span>
                  </div>
                </div>
                <span className="font-display text-sm font-bold text-on-surface tabular-nums">
                  €{flight.totalCost}
                </span>
              </div>
              <div className="text-xs text-on-surface-variant space-y-1">
                <div>{flight.checkInLabel}</div>
                {flight.checkOutLabel && <div>{flight.checkOutLabel}</div>}
              </div>
              <button
                type="button"
                onClick={() => setQrBooking(flight)}
                className="self-start px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high inline-flex items-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5" /> View {activeCount} Boarding Passes
              </button>
            </div>
          )}

          {vehicle && (
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-border-stone/40 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                    <Car className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-on-surface">
                      {vehicle.title}
                    </h3>
                    <span className="text-[11px] text-on-surface-variant">
                      Ref: {vehicle.bookingRef} • {vehicle.provider}
                    </span>
                  </div>
                </div>
                <span className="font-display text-sm font-bold text-on-surface tabular-nums">
                  €{vehicle.totalCost}
                </span>
              </div>
              <div className="text-xs text-on-surface-variant space-y-1">
                <div>Pick-up: {vehicle.checkInLabel}</div>
                {vehicle.checkOutLabel && <div>Drop-off: {vehicle.checkOutLabel}</div>}
              </div>
              <button
                type="button"
                onClick={() => setQrBooking(vehicle)}
                className="self-start px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high inline-flex items-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5" /> Rental Agreement &amp; QR
              </button>
            </div>
          )}
        </div>
      )}

      <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-border-stone/40 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-on-surface">
                Activity Passes &amp; Pre-Paid Vouchers
              </h3>
              <span className="text-xs text-on-surface-variant">
                Guaranteed access slots &amp; dining deposits cached offline
              </span>
            </div>
          </div>
          <span className="font-display text-sm font-bold text-on-surface tabular-nums">
            €{extras.reduce((s, e) => s + e.totalCost, 0).toFixed(2)} Total
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {extras.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-lg bg-surface-sandstone/40 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[10px] font-semibold">
                    {item.category === "dining" ? "Table Confirmed" : "Passes Active"}
                  </span>
                  <span className="font-display text-sm font-bold text-on-surface tabular-nums">
                    €{item.totalCost.toFixed(2)}
                  </span>
                </div>
                <h4 className="font-display text-sm font-semibold text-on-surface mt-1">
                  {item.title}
                </h4>
                <p className="text-xs text-on-surface-variant">
                  {item.checkInLabel} • {item.locationLabel} • Paid by {item.paidByName}
                </p>
              </div>
              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-secondary font-semibold flex items-center gap-1">
                  <WifiOff className="w-3.5 h-3.5" /> Ready offline
                </span>
                <button
                  type="button"
                  onClick={() => setQrBooking(item)}
                  className="text-primary font-semibold hover:underline"
                >
                  Show QR Stack
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <AddBookingModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        defaultDateLabel={trip.dateRangeLabel}
        defaultLocation={trip.locationSummary}
        currency={trip.currency}
        participantCount={activeCount}
        currentUserId={currentUser.userId}
        currentUserName={currentUser.name}
        onAdd={(booking, alsoLog) => addCustomBooking(trip.slug, booking, alsoLog)}
      />

      <VoucherQrModal
        booking={qrBooking}
        participantCount={activeCount}
        onClose={() => setQrBooking(null)}
      />
    </div>
  );
}
