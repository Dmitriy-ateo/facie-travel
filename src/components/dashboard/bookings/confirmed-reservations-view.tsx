"use client";

import { CheckCircle2, Plus, Ticket, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  BookingActions,
  FlightCard,
  VehicleCard,
} from "@/components/dashboard/bookings/confirmed-reservation-cards";
import {
  BookingKpiStrip,
  PrimaryStayCard,
} from "@/components/dashboard/bookings/primary-stay-card";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

interface ConfirmedReservationsViewProps {
  confirmedBookings: TripBooking[];
  activeCount: number;
  currency: string;
  coverGradient: string;
  currentUserId: string;
  isOrganizer: boolean;
  isPrimaryStayExpenseLogged?: boolean;
  onLogStayExpense?: (stay: TripBooking) => void;
  onOpenQr: (booking: TripBooking) => void;
  onAddReservation: () => void;
  onEditBooking: (booking: TripBooking) => void;
  onCancelBooking: (booking: TripBooking) => void;
}

function partitionConfirmedBookings(confirmedBookings: TripBooking[]) {
  const stay = confirmedBookings.find((b) => b.category === "accommodation");
  const flight = confirmedBookings.find((b) => b.category === "flight");
  const vehicle = confirmedBookings.find((b) => b.category === "vehicle");
  const primaryIds = new Set([stay?.id, flight?.id, vehicle?.id].filter(Boolean));
  const extras = confirmedBookings.filter((b) => !primaryIds.has(b.id));
  const extrasTotal = extras.reduce((s, e) => s + e.totalCost, 0);
  return { stay, flight, vehicle, extras, extrasTotal };
}

export function ConfirmedReservationsView({
  confirmedBookings,
  activeCount,
  currency,
  coverGradient,
  currentUserId,
  isOrganizer,
  isPrimaryStayExpenseLogged,
  onLogStayExpense,
  onOpenQr,
  onAddReservation,
  onEditBooking,
  onCancelBooking,
}: ConfirmedReservationsViewProps) {
  const t = useTranslations("bookings");
  const totalBooked = confirmedBookings.reduce((s, b) => s + b.totalCost, 0);
  const ppBooked = activeCount > 0 ? totalBooked / activeCount : totalBooked;
  const { stay, flight, vehicle, extras, extrasTotal } =
    partitionConfirmedBookings(confirmedBookings);

  return (
    <div className="flex flex-col gap-5">
      {confirmedBookings.length > 0 && (
        <BookingKpiStrip
          totalBooked={totalBooked}
          ppBooked={ppBooked}
          bookingsCount={confirmedBookings.length}
          currency={currency}
          stay={stay}
          onAddCancelDeadline={
            stay &&
            !stay.freeCancellationUntil &&
            (isOrganizer ||
              stay.paidByUserId === currentUserId ||
              stay.proposedByUserId === currentUserId)
              ? () => onEditBooking(stay)
              : undefined
          }
        />
      )}

      {confirmedBookings.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest p-10 text-center flex flex-col items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-surface-sandstone text-primary flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="font-display text-base font-bold text-on-surface">
              {t("noConfirmedTitle")}
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {t("noConfirmedBody")}
            </p>
          </div>
          <button
            type="button"
            onClick={onAddReservation}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t("addConfirmedReservation")}</span>
          </button>
        </section>
      ) : (
        <>
          {stay && (
            <PrimaryStayCard
              stay={stay}
              coverGradient={coverGradient}
              onOpenQr={onOpenQr}
              isExpenseLogged={isPrimaryStayExpenseLogged}
              onLogExpense={
                !isPrimaryStayExpenseLogged && onLogStayExpense
                  ? () => onLogStayExpense(stay)
                  : undefined
              }
              actions={
                <BookingActions
                  booking={stay}
                  currentUserId={currentUserId}
                  isOrganizer={isOrganizer}
                  onEdit={onEditBooking}
                  onCancel={onCancelBooking}
                />
              }
            />
          )}

          {(flight || vehicle) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {flight && (
                <FlightCard
                  flight={flight}
                  activeCount={activeCount}
                  currency={currency}
                  currentUserId={currentUserId}
                  isOrganizer={isOrganizer}
                  onOpenQr={onOpenQr}
                  onEditBooking={onEditBooking}
                  onCancelBooking={onCancelBooking}
                />
              )}

              {vehicle && (
                <VehicleCard
                  vehicle={vehicle}
                  currency={currency}
                  currentUserId={currentUserId}
                  isOrganizer={isOrganizer}
                  onOpenQr={onOpenQr}
                  onEditBooking={onEditBooking}
                  onCancelBooking={onCancelBooking}
                />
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
                      Guaranteed access slots &amp; dining deposits cached
                      offline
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
                          {item.category === "dining"
                            ? "Table Confirmed"
                            : "Passes Active"}
                        </span>
                        <span className="font-display text-sm font-bold text-on-surface tabular-nums">
                          {formatCurrencyExact(
                            item.totalCost,
                            item.currency || currency,
                          )}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-semibold text-on-surface mt-1">
                        {item.title}
                      </h4>
                      <p className="text-xs text-on-surface-variant">
                        {item.checkInLabel} • {item.locationLabel} • Paid by{" "}
                        {item.paidByName}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-secondary font-semibold flex items-center gap-1">
                        <WifiOff className="w-3.5 h-3.5" /> {t("readyOffline")}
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
