"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import {
  CancelBookingModal,
  isTripOrganizer,
} from "@/app/(dashboard)/dashboard/rooms/[slug]/bookings/bookings-page-parts";
import { VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import { CityTransitGuideCard } from "@/components/dashboard/transport/city-transit-guide-card";
import { RouteLegModal } from "@/components/dashboard/transport/route-leg-modal";
import { TransportItemCard } from "@/components/dashboard/transport/transport-item-card";
import { TransportBookingModal } from "@/components/dashboard/transport/transport-modal";
import { TransportPartnersStrip } from "@/components/dashboard/transport/transport-partners-strip";
import { RouteLegsMatrix } from "@/components/dashboard/transport-sections";
import {
  INTERCITY_PARTNER_OFFERS,
  LOCAL_PARTNER_OFFERS,
} from "@/lib/affiliate/transport-partners";
import { useFacieStore } from "@/lib/store";
import {
  computeTransportSummary,
  isTransportExpenseLogged,
  partitionTransportBookings,
} from "@/lib/transport-helpers";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type {
  TransportBookingCategory,
  TransportLeg,
  TripBooking,
  TripExpense,
} from "@/lib/types";

type TransportSubTab = "booked" | "compare" | "guide";

const QUIET_BUTTON_CLASS =
  "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-bold text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer";

function TransportPageModals({
  modalOpen,
  editingBooking,
  modalCategory,
  legModalOpen,
  editingLeg,
  cancellingBooking,
  qrBooking,
  currency,
  defaultStartIso,
  defaultEndIso,
  defaultDestination,
  participantCount,
  onCloseTransport,
  onCreateTransport,
  onUpdateTransport,
  onCloseLeg,
  onCreateLeg,
  onUpdateLeg,
  onCloseCancel,
  onConfirmCancel,
  onCloseQr,
}: {
  modalOpen: boolean;
  editingBooking: TripBooking | null;
  modalCategory: TransportBookingCategory;
  legModalOpen: boolean;
  editingLeg: TransportLeg | null;
  cancellingBooking: TripBooking | null;
  qrBooking: TripBooking | null;
  currency: string;
  defaultStartIso: string;
  defaultEndIso: string;
  defaultDestination: string;
  participantCount: number;
  onCloseTransport: () => void;
  onCreateTransport: Parameters<typeof TransportBookingModal>[0]["onCreate"];
  onUpdateTransport: Parameters<typeof TransportBookingModal>[0]["onUpdate"];
  onCloseLeg: () => void;
  onCreateLeg: Parameters<typeof RouteLegModal>[0]["onCreate"];
  onUpdateLeg: Parameters<typeof RouteLegModal>[0]["onUpdate"];
  onCloseCancel: () => void;
  onConfirmCancel: (bookingId: string) => void;
  onCloseQr: () => void;
}) {
  return (
    <>
      <TransportBookingModal
        open={modalOpen}
        editing={editingBooking}
        initialCategory={modalCategory}
        currency={currency}
        defaultStartIso={defaultStartIso}
        defaultEndIso={defaultEndIso}
        defaultDestination={defaultDestination}
        onClose={onCloseTransport}
        onCreate={onCreateTransport}
        onUpdate={onUpdateTransport}
      />
      <RouteLegModal
        open={legModalOpen}
        editing={editingLeg}
        defaultDestination={defaultDestination}
        onClose={onCloseLeg}
        onCreate={onCreateLeg}
        onUpdate={onUpdateLeg}
      />
      <CancelBookingModal
        booking={cancellingBooking}
        onClose={onCloseCancel}
        onConfirm={onConfirmCancel}
      />
      <VoucherQrModal
        booking={qrBooking}
        participantCount={participantCount}
        onClose={onCloseQr}
      />
    </>
  );
}

function LocalMobilityAndRoutesSection({
  localItems,
  legs,
  locationSummary,
  currency,
  currentUserId,
  isOrganizer,
  expenses,
  onAddCategory,
  onAddLeg,
  onEditLeg,
  onDeleteLeg,
  onOpenQr,
  onEditBooking,
  onCancelBooking,
  onLogExpense,
}: {
  localItems: TripBooking[];
  legs: TransportLeg[];
  locationSummary: string;
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  expenses: TripExpense[];
  onAddCategory: (cat: TransportBookingCategory) => void;
  onAddLeg: () => void;
  onEditLeg: (leg: TransportLeg) => void;
  onDeleteLeg: (legId: string) => void;
  onOpenQr: (booking: TripBooking) => void;
  onEditBooking: (booking: TripBooking) => void;
  onCancelBooking: (booking: TripBooking) => void;
  onLogExpense: (booking: TripBooking) => void;
}) {
  const t = useTranslations("transport");

  if (localItems.length === 0 && legs.length === 0) {
    return (
      <section className="border border-dashed border-outline-variant rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-bold text-on-surface">
            {t("localMobilityAndRoutesTitle")}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {t("emptyLocalAndRoutesBody")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAddCategory("vehicle")}
            className={QUIET_BUTTON_CLASS}
          >
            + {t("modeVehicle")}
          </button>
          <button
            type="button"
            onClick={() => onAddCategory("transfer")}
            className={QUIET_BUTTON_CLASS}
          >
            + {t("modeTransfer")}
          </button>
          {isOrganizer && (
            <button type="button" onClick={onAddLeg} className={QUIET_BUTTON_CLASS}>
              + {t("addTransitLegShort")}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {localItems.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <h2 className="font-display text-lg font-bold text-on-surface">
              {t("localMobilityTitle")}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onAddCategory("vehicle")}
                className={QUIET_BUTTON_CLASS}
              >
                + {t("modeVehicle")}
              </button>
              <button
                type="button"
                onClick={() => onAddCategory("transfer")}
                className={QUIET_BUTTON_CLASS}
              >
                + {t("modeTransfer")}
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {localItems.map((booking) => (
              <TransportItemCard
                key={booking.id}
                booking={booking}
                currency={currency}
                currentUserId={currentUserId}
                isOrganizer={isOrganizer}
                isExpenseLogged={isTransportExpenseLogged(booking, expenses)}
                onOpenQr={onOpenQr}
                onEdit={onEditBooking}
                onCancel={onCancelBooking}
                onLogExpense={onLogExpense}
              />
            ))}
          </div>
        </section>
      )}

      {(legs.length > 0 || isOrganizer) && (
        <RouteLegsMatrix
          legs={legs}
          locationSummary={locationSummary}
          isOrganizer={isOrganizer}
          onAddLeg={onAddLeg}
          onEditLeg={onEditLeg}
          onDeleteLeg={onDeleteLeg}
        />
      )}
    </div>
  );
}

function IntercityBookingsSection({
  items,
  currency,
  currentUserId,
  isOrganizer,
  expenses,
  onAddCategory,
  onOpenQr,
  onEdit,
  onCancel,
  onLogExpense,
}: {
  items: TripBooking[];
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  expenses: TripExpense[];
  onAddCategory: (cat: TransportBookingCategory) => void;
  onOpenQr: (booking: TripBooking) => void;
  onEdit: (booking: TripBooking) => void;
  onCancel: (booking: TripBooking) => void;
  onLogExpense: (booking: TripBooking) => void;
}) {
  const t = useTranslations("transport");

  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <h2 className="font-display text-lg font-bold text-on-surface">
          {t("gettingThereTitle")}
        </h2>
        {items.length === 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onAddCategory("flight")}
              className={QUIET_BUTTON_CLASS}
            >
              + {t("modeFlight")}
            </button>
            <button
              type="button"
              onClick={() => onAddCategory("train")}
              className={QUIET_BUTTON_CLASS}
            >
              + {t("modeTrain")}
            </button>
            <button
              type="button"
              onClick={() => onAddCategory("bus")}
              className={QUIET_BUTTON_CLASS}
            >
              + {t("modeBus")}
            </button>
          </div>
        )}
      </div>

      {items.length > 0 ? (
        <div className="flex flex-col gap-3.5">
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
        <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest/70 p-6 text-center flex flex-col items-center gap-1.5">
          <p className="font-display text-sm font-bold text-on-surface">
            {t("emptyIntercityTitle")}
          </p>
          <p className="text-xs text-on-surface-variant max-w-md">{t("emptyIntercityBody")}</p>
        </div>
      )}
    </section>
  );
}

function TransportSubTabBar({
  activeSubTab,
  bookedTotalCount,
  shortDestination,
  onChange,
}: {
  activeSubTab: TransportSubTab;
  bookedTotalCount: number;
  shortDestination: string;
  onChange: (tab: TransportSubTab) => void;
}) {
  const t = useTranslations("transport");
  const subTabs: Array<{ id: TransportSubTab; label: string }> = [
    { id: "booked", label: t("subtabBooked", { count: bookedTotalCount }) },
    { id: "compare", label: t("subtabCompare") },
    { id: "guide", label: t("subtabGuide", { destination: shortDestination }) },
  ];

  return (
    <div
      role="tablist"
      aria-label={t("title")}
      className="flex flex-wrap items-center gap-2 border-b border-outline-variant pb-3"
    >
      {subTabs.map((tab) => {
        const isActive = activeSubTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`transport-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={`transport-panel-${tab.id}`}
            onClick={() => onChange(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              isActive
                ? "bg-surface-container text-on-surface"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export default function RoomTransportPage() {
  const t = useTranslations("transport");
  const tCommon = useTranslations("common");
  const tBookings = useTranslations("bookings");
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const {
    getTripBySlug,
    currentUser,
    saveStayOption,
    updateBooking,
    cancelBooking,
    logExpense,
    askCoOrganizer,
    addTransportLeg,
    updateTransportLeg,
    deleteTransportLeg,
  } = useFacieStore();
  const trip = getTripBySlug(slug);

  const [activeSubTab, setActiveSubTab] = useState<TransportSubTab>("booked");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalCategory, setModalCategory] = useState<TransportBookingCategory>("flight");
  const [editingBooking, setEditingBooking] = useState<TripBooking | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState<TripBooking | null>(null);
  const [qrBooking, setQrBooking] = useState<TripBooking | null>(null);
  const [legModalOpen, setLegModalOpen] = useState(false);
  const [editingLeg, setEditingLeg] = useState<TransportLeg | null>(null);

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

  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUser.userId;
  const isOrganizer = isTripOrganizer(trip, effectiveUserId);
  const primaryWindow = trip.candidateWindows[0];
  const defaultStartIso = primaryWindow?.start ?? "";
  const defaultEndIso = primaryWindow?.end ?? "";
  const bookedTotalCount = summary.count + trip.transportLegs.length;
  const shortDestination = trip.locationSummary.split(",")[0]?.trim() || trip.locationSummary;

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
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
            {t("title")}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant tabular-nums">
            {t("summaryLine", {
              dates: trip.dateRangeLabel,
              travelers: tCommon("travelersCount", { count: activeParticipants.length }),
              bookings: t("confirmedCount", { count: summary.count }),
              total: formatCurrencyExact(summary.totalCost, trip.currency),
              perPerson: formatCurrencyExact(summary.perPersonCost, trip.currency),
            })}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal("flight")}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors font-sans text-xs sm:text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t("addTransport")}</span>
        </button>
      </header>

      <TransportSubTabBar
        activeSubTab={activeSubTab}
        bookedTotalCount={bookedTotalCount}
        shortDestination={shortDestination}
        onChange={setActiveSubTab}
      />

      {activeSubTab === "booked" && (
        <div
          id="transport-panel-booked"
          role="tabpanel"
          aria-labelledby="transport-tab-booked"
          className="flex flex-col gap-6"
        >
          <IntercityBookingsSection
            items={intercity}
            currency={trip.currency}
            currentUserId={effectiveUserId}
            isOrganizer={isOrganizer}
            expenses={trip.expenses}
            onAddCategory={openAddModal}
            onOpenQr={setQrBooking}
            onEdit={openEditModal}
            onCancel={setCancellingBooking}
            onLogExpense={handleLogBookingExpense}
          />

          <LocalMobilityAndRoutesSection
            localItems={local}
            legs={trip.transportLegs}
            locationSummary={trip.locationSummary}
            currency={trip.currency}
            currentUserId={effectiveUserId}
            isOrganizer={isOrganizer}
            expenses={trip.expenses}
            onAddCategory={openAddModal}
            onAddLeg={() => {
              setEditingLeg(null);
              setLegModalOpen(true);
            }}
            onEditLeg={(leg) => {
              setEditingLeg(leg);
              setLegModalOpen(true);
            }}
            onDeleteLeg={(legId) => deleteTransportLeg(trip.slug, legId)}
            onOpenQr={setQrBooking}
            onEditBooking={openEditModal}
            onCancelBooking={setCancellingBooking}
            onLogExpense={handleLogBookingExpense}
          />
        </div>
      )}

      {activeSubTab === "compare" && (
        <div
          id="transport-panel-compare"
          role="tabpanel"
          aria-labelledby="transport-tab-compare"
          className="flex flex-col gap-6"
        >
          <TransportPartnersStrip
            heading={t("compareIntercityPartners")}
            subtitle={t("compareIntercitySubtitle")}
            offers={INTERCITY_PARTNER_OFFERS}
          />
          <TransportPartnersStrip
            heading={t("compareLocalPartners")}
            subtitle={t("compareLocalSubtitle")}
            offers={LOCAL_PARTNER_OFFERS}
          />
          <p className="text-xs text-on-surface-variant">{tBookings("affiliateDisclaimer")}</p>
        </div>
      )}

      {activeSubTab === "guide" && (
        <div
          id="transport-panel-guide"
          role="tabpanel"
          aria-labelledby="transport-tab-guide"
        >
          <CityTransitGuideCard
            destination={trip.locationSummary}
            onAskAiForTransit={(prompt) => askCoOrganizer(trip.slug, prompt)}
          />
        </div>
      )}

      <TransportPageModals
        modalOpen={modalOpen}
        editingBooking={editingBooking}
        modalCategory={modalCategory}
        legModalOpen={legModalOpen}
        editingLeg={editingLeg}
        cancellingBooking={cancellingBooking}
        qrBooking={qrBooking}
        currency={trip.currency}
        defaultStartIso={defaultStartIso}
        defaultEndIso={defaultEndIso}
        defaultDestination={trip.locationSummary}
        participantCount={activeParticipants.length}
        onCloseTransport={() => {
          setModalOpen(false);
          setEditingBooking(null);
        }}
        onCreateTransport={(input) => saveStayOption(trip.slug, input)}
        onUpdateTransport={(bookingId, patch) => updateBooking(trip.slug, bookingId, patch)}
        onCloseLeg={() => {
          setLegModalOpen(false);
          setEditingLeg(null);
        }}
        onCreateLeg={(input) => addTransportLeg(trip.slug, input)}
        onUpdateLeg={(legId, patch) => updateTransportLeg(trip.slug, legId, patch)}
        onCloseCancel={() => setCancellingBooking(null)}
        onConfirmCancel={(bookingId) => cancelBooking(trip.slug, bookingId)}
        onCloseQr={() => setQrBooking(null)}
      />
    </div>
  );
}
