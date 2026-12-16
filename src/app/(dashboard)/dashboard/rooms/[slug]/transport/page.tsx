"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BadgeCheck,
  Bus,
  Car,
  Navigation,
  PlaneTakeoff,
  Plus,
  TrainFront,
  Wallet,
} from "lucide-react";
import {
  CancelBookingModal,
  isTripOrganizer,
} from "@/app/(dashboard)/dashboard/rooms/[slug]/bookings/bookings-page-parts";
import { VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import { TransportItemCard } from "@/components/dashboard/transport/transport-item-card";
import { TransportBookingModal } from "@/components/dashboard/transport/transport-modal";
import { RouteLegsMatrix } from "@/components/dashboard/transport-sections";
import { useFacieStore } from "@/lib/store";
import {
  computeTransportSummary,
  isTransportExpenseLogged,
  partitionTransportBookings,
} from "@/lib/transport-helpers";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TransportBookingCategory, TripBooking, TripExpense } from "@/lib/types";

function TransportSectionBlock({
  title,
  subtitle,
  emptyTitle,
  emptyBody,
  actions,
  items,
  currency,
  currentUserId,
  isOrganizer,
  expenses,
  onOpenQr,
  onEdit,
  onCancel,
  onLogExpense,
}: {
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyBody: string;
  actions: ReactNode;
  items: TripBooking[];
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  expenses: TripExpense[];
  onOpenQr: (booking: TripBooking) => void;
  onEdit: (booking: TripBooking) => void;
  onCancel: (booking: TripBooking) => void;
  onLogExpense: (booking: TripBooking) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="font-display text-base font-bold text-on-surface">{title}</h2>
          <p className="text-xs text-on-surface-variant">{subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">{actions}</div>
      </div>

      {items.length > 0 ? (
        <div className="flex flex-col gap-3">
          {items.map((booking) => (
            <TransportItemCard
              key={booking.id}
              booking={booking}
              currency={currency}
              currentUserId={currentUserId}
              isOrganizer={isOrganizer}
              isExpenseLogged={isTransportExpenseLogged(booking, expenses)}
              onOpenQr={onOpenQr}
              onEdit={onEdit}
              onCancel={onCancel}
              onLogExpense={onLogExpense}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest/70 p-6 text-center flex flex-col items-center gap-2">
          <p className="font-display text-sm font-bold text-on-surface">{emptyTitle}</p>
          <p className="text-xs text-on-surface-variant max-w-md">{emptyBody}</p>
        </div>
      )}
    </section>
  );
}

const QUICK_BUTTON_CLASS =
  "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/70 transition-colors cursor-pointer";

export default function RoomTransportPage() {
  const t = useTranslations("transport");
  const tCommon = useTranslations("common");
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const {
    getTripBySlug,
    currentUser,
    saveStayOption,
    updateBooking,
    cancelBooking,
    logExpense,
  } = useFacieStore();
  const trip = getTripBySlug(slug);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalCategory, setModalCategory] = useState<TransportBookingCategory>("flight");
  const [editingBooking, setEditingBooking] = useState<TripBooking | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState<TripBooking | null>(null);
  const [qrBooking, setQrBooking] = useState<TripBooking | null>(null);

  const activeParticipants = useMemo(
    () => (trip ? trip.participants.filter((p) => !p.leftAt) : []),
    [trip]
  );

  const { intercity, local } = useMemo(
    () => (trip ? partitionTransportBookings(trip.bookings) : { intercity: [], local: [] }),
    [trip]
  );

  const summary = useMemo(
    () =>
      trip
        ? computeTransportSummary(trip.bookings, trip.transportLegs, activeParticipants.length)
        : { count: 0, totalCost: 0, perPersonCost: 0, totalKm: 0 },
    [trip, activeParticipants.length]
  );

  if (!trip) return null;

  const isOrganizer = isTripOrganizer(trip, currentUser.userId);
  const primaryWindow = trip.candidateWindows[0];
  const defaultStartIso = primaryWindow?.start ?? "";
  const defaultEndIso = primaryWindow?.end ?? "";

  const openAddModal = (category: TransportBookingCategory) => {
    setEditingBooking(null);
    setModalCategory(category);
    setModalOpen(true);
  };

  const openEditModal = (booking: TripBooking) => {
    setEditingBooking(booking);
    setModalOpen(true);
  };

  const handleLogBookingExpense = (booking: TripBooking) => {
    const activeIds = activeParticipants.map((p) => p.userId);
    logExpense(trip.slug, {
      payerId: currentUser.userId,
      payerName: currentUser.name,
      amount: booking.totalCost,
      currency: booking.currency || trip.currency,
      description: booking.title,
      splitType: "equal",
      taggedParticipantIds: activeIds.length > 0 ? activeIds : [currentUser.userId],
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
            {t("title")}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            {trip.dateRangeLabel} · {tCommon("travelersCount", { count: activeParticipants.length })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal("flight")}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant transition-colors font-display text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t("addTransport")}</span>
        </button>
      </header>

      <section
        aria-label={t("kpiAriaLabel")}
        className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-secondary-container/60 text-secondary flex items-center justify-center shrink-0">
              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-display font-bold text-on-surface">
              {t("confirmedCount", { count: summary.count })}
            </span>
          </div>
          <span className="hidden sm:inline text-border-stone" aria-hidden="true">
            |
          </span>
          <div className="inline-flex items-center gap-1.5 tabular-nums">
            <Wallet className="w-3.5 h-3.5 text-tertiary shrink-0" aria-hidden="true" />
            <span className="font-bold text-on-surface">
              {formatCurrencyExact(summary.totalCost, trip.currency)}
            </span>
            <span className="text-on-surface-variant">
              ({formatCurrencyExact(summary.perPersonCost, trip.currency)}/pp)
            </span>
          </div>
        </div>

        {summary.totalKm > 0 && (
          <span className="text-on-surface-variant font-medium tabular-nums">
            {t("totalDistance")}: ~{summary.totalKm} km
          </span>
        )}
      </section>

      <TransportSectionBlock
        title={t("gettingThereTitle")}
        subtitle={t("gettingThereSubtitle")}
        emptyTitle={t("emptyIntercityTitle")}
        emptyBody={t("emptyIntercityBody")}
        items={intercity}
        currency={trip.currency}
        currentUserId={currentUser.userId}
        isOrganizer={isOrganizer}
        expenses={trip.expenses}
        onOpenQr={setQrBooking}
        onEdit={openEditModal}
        onCancel={setCancellingBooking}
        onLogExpense={handleLogBookingExpense}
        actions={
          <>
            <button type="button" onClick={() => openAddModal("flight")} className={QUICK_BUTTON_CLASS}>
              <PlaneTakeoff className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>+ {t("modeFlight")}</span>
            </button>
            <button type="button" onClick={() => openAddModal("train")} className={QUICK_BUTTON_CLASS}>
              <TrainFront className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>+ {t("modeTrain")}</span>
            </button>
            <button type="button" onClick={() => openAddModal("bus")} className={QUICK_BUTTON_CLASS}>
              <Bus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>+ {t("modeBus")}</span>
            </button>
          </>
        }
      />

      <TransportSectionBlock
        title={t("localMobilityTitle")}
        subtitle={t("localMobilitySubtitle")}
        emptyTitle={t("emptyLocalTitle")}
        emptyBody={t("emptyLocalBody")}
        items={local}
        currency={trip.currency}
        currentUserId={currentUser.userId}
        isOrganizer={isOrganizer}
        expenses={trip.expenses}
        onOpenQr={setQrBooking}
        onEdit={openEditModal}
        onCancel={setCancellingBooking}
        onLogExpense={handleLogBookingExpense}
        actions={
          <>
            <button type="button" onClick={() => openAddModal("vehicle")} className={QUICK_BUTTON_CLASS}>
              <Car className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>+ {t("modeVehicle")}</span>
            </button>
            <button type="button" onClick={() => openAddModal("transfer")} className={QUICK_BUTTON_CLASS}>
              <Navigation className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>+ {t("modeTransfer")}</span>
            </button>
          </>
        }
      />

      {trip.transportLegs.length > 0 && (
        <RouteLegsMatrix legs={trip.transportLegs} locationSummary={trip.locationSummary} />
      )}

      <TransportBookingModal
        open={modalOpen}
        editing={editingBooking}
        initialCategory={modalCategory}
        currency={trip.currency}
        defaultStartIso={defaultStartIso}
        defaultEndIso={defaultEndIso}
        defaultDestination={trip.locationSummary}
        onClose={() => {
          setModalOpen(false);
          setEditingBooking(null);
        }}
        onCreate={(input) => saveStayOption(trip.slug, input)}
        onUpdate={(bookingId, patch) => updateBooking(trip.slug, bookingId, patch)}
      />

      <CancelBookingModal
        booking={cancellingBooking}
        onClose={() => setCancellingBooking(null)}
        onConfirm={(bookingId) => cancelBooking(trip.slug, bookingId)}
      />

      <VoucherQrModal
        booking={qrBooking}
        participantCount={activeParticipants.length}
        onClose={() => setQrBooking(null)}
      />
    </div>
  );
}
