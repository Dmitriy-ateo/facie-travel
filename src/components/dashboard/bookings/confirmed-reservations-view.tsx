"use client";

import { Car, CheckCircle2, Pencil, PlaneTakeoff, Plus, QrCode, Ticket, Trash2, WifiOff } from "lucide-react";
import {
  BookingKpiStrip,
  PrimaryStayCard,
} from "@/components/dashboard/bookings/primary-stay-card";
import { canEditOrRemoveBooking } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

interface ConfirmedReservationsViewProps {
  confirmedBookings: TripBooking[];
  activeCount: number;
  currency: string;
  coverGradient: string;
  currentUserId: string;
  isOrganizer: boolean;
  onOpenQr: (booking: TripBooking) => void;
  onAddReservation: () => void;
  onEditBooking: (booking: TripBooking) => void;
  onCancelBooking: (booking: TripBooking) => void;
}

function BookingActions({
  booking,
  currentUserId,
  isOrganizer,
  onEdit,
  onCancel,
}: {
  booking: TripBooking;
  currentUserId: string;
  isOrganizer: boolean;
  onEdit: (booking: TripBooking) => void;
  onCancel: (booking: TripBooking) => void;
}) {
  if (!canEditOrRemoveBooking(booking, currentUserId, isOrganizer)) return null;
  return (
    <div className="flex items-center gap-2 pt-1">
      <button
        type="button"
        onClick={() => onEdit(booking)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
        Edit
      </button>
      <button
        type="button"
        onClick={() => onCancel(booking)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-error text-xs font-semibold hover:bg-error/10 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
        Cancel
      </button>
    </div>
  );
}

export function ConfirmedReservationsView({
  confirmedBookings,
  activeCount,
  currency,
  coverGradient,
  currentUserId,
  isOrganizer,
  onOpenQr,
  onAddReservation,
  onEditBooking,
  onCancelBooking,
}: ConfirmedReservationsViewProps) {
  const totalBooked = confirmedBookings.reduce((s, b) => s + b.totalCost, 0);
  const ppBooked = activeCount > 0 ? totalBooked / activeCount : totalBooked;
  const stay = confirmedBookings.find((b) => b.category === "accommodation");
  const flight = confirmedBookings.find((b) => b.category === "flight");
  const vehicle = confirmedBookings.find((b) => b.category === "vehicle");
  const extras = confirmedBookings.filter(
    (b) => b.category === "activity" || b.category === "dining"
  );
  const extrasTotal = extras.reduce((s, e) => s + e.totalCost, 0);

  return (
    <div className="flex flex-col gap-5">
      <BookingKpiStrip
        totalBooked={totalBooked}
        ppBooked={ppBooked}
        bookingsCount={confirmedBookings.length}
        stay={stay}
      />

      {confirmedBookings.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest p-10 text-center flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-surface-sandstone text-primary flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="font-display text-base font-bold text-on-surface">
              No confirmed reservations yet
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Shortlist &amp; vote on stays with your crew first, or add an existing booking so
              vouchers are cached offline for everyone.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddReservation}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Confirmed Reservation</span>
          </button>
        </section>
      ) : (
        <>
          {stay && (
            <div className="flex flex-col gap-2">
              <PrimaryStayCard stay={stay} coverGradient={coverGradient} onOpenQr={onOpenQr} />
              <BookingActions
                booking={stay}
                currentUserId={currentUserId}
                isOrganizer={isOrganizer}
                onEdit={onEditBooking}
                onCancel={onCancelBooking}
              />
            </div>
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
                      {formatCurrencyExact(flight.totalCost, flight.currency || currency)}
                    </span>
                  </div>
                  <div className="text-xs text-on-surface-variant space-y-1">
                    <div>{flight.checkInLabel}</div>
                    {flight.checkOutLabel && <div>{flight.checkOutLabel}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQr(flight)}
                    className="self-start px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high inline-flex items-center gap-1.5"
                  >
                    <QrCode className="w-3.5 h-3.5" /> View {activeCount} Boarding Passes
                  </button>
                  <BookingActions
                    booking={flight}
                    currentUserId={currentUserId}
                    isOrganizer={isOrganizer}
                    onEdit={onEditBooking}
                    onCancel={onCancelBooking}
                  />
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
                      {formatCurrencyExact(vehicle.totalCost, vehicle.currency || currency)}
                    </span>
                  </div>
                  <div className="text-xs text-on-surface-variant space-y-1">
                    <div>Pick-up: {vehicle.checkInLabel}</div>
                    {vehicle.checkOutLabel && <div>Drop-off: {vehicle.checkOutLabel}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQr(vehicle)}
                    className="self-start px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high inline-flex items-center gap-1.5"
                  >
                    <QrCode className="w-3.5 h-3.5" /> Rental Agreement &amp; QR
                  </button>
                  <BookingActions
                    booking={vehicle}
                    currentUserId={currentUserId}
                    isOrganizer={isOrganizer}
                    onEdit={onEditBooking}
                    onCancel={onCancelBooking}
                  />
                </div>
              )}
            </div>
          )}

          {extras.length > 0 && (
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
                  {formatCurrencyExact(extrasTotal, currency)} Total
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
                          {formatCurrencyExact(item.totalCost, item.currency || currency)}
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
                        onClick={() => onOpenQr(item)}
                        className="text-primary font-semibold hover:underline"
                      >
                        Show QR Stack
                      </button>
                    </div>
                    <BookingActions
                      booking={item}
                      currentUserId={currentUserId}
                      isOrganizer={isOrganizer}
                      onEdit={onEditBooking}
                      onCancel={onCancelBooking}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
