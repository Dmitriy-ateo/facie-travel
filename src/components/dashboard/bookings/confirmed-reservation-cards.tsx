"use client";

import { Car, Pencil, PlaneTakeoff, QrCode, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { canEditOrRemoveBooking } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

export function BookingActions({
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
  const tCommon = useTranslations("common");
  if (!canEditOrRemoveBooking(booking, currentUserId, isOrganizer)) return null;
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onEdit(booking)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
        {tCommon("edit")}
      </button>
      <button
        type="button"
        onClick={() => onCancel(booking)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-error text-xs font-semibold hover:bg-error/10 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
        {tCommon("cancel")}
      </button>
    </div>
  );
}

interface CardProps {
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  onOpenQr: (booking: TripBooking) => void;
  onEditBooking: (booking: TripBooking) => void;
  onCancelBooking: (booking: TripBooking) => void;
}

export function FlightCard({
  flight,
  activeCount,
  currency,
  currentUserId,
  isOrganizer,
  onOpenQr,
  onEditBooking,
  onCancelBooking,
}: CardProps & { flight: TripBooking; activeCount: number }) {
  const t = useTranslations("bookings");
  return (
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
        <QrCode className="w-3.5 h-3.5" /> {t("viewBoardingPasses", { count: activeCount })}
      </button>
      <BookingActions
        booking={flight}
        currentUserId={currentUserId}
        isOrganizer={isOrganizer}
        onEdit={onEditBooking}
        onCancel={onCancelBooking}
      />
    </div>
  );
}

export function VehicleCard({
  vehicle,
  currency,
  currentUserId,
  isOrganizer,
  onOpenQr,
  onEditBooking,
  onCancelBooking,
}: CardProps & { vehicle: TripBooking }) {
  const t = useTranslations("bookings");
  return (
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
        <div>{t("pickUp")}: {vehicle.checkInLabel}</div>
        {vehicle.checkOutLabel && <div>{t("dropOff")}: {vehicle.checkOutLabel}</div>}
      </div>
      <button
        type="button"
        onClick={() => onOpenQr(vehicle)}
        className="self-start px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high inline-flex items-center gap-1.5"
      >
        <QrCode className="w-3.5 h-3.5" /> {t("rentalAgreementQr")}
      </button>
      <BookingActions
        booking={vehicle}
        currentUserId={currentUserId}
        isOrganizer={isOrganizer}
        onEdit={onEditBooking}
        onCancel={onCancelBooking}
      />
    </div>
  );
}
