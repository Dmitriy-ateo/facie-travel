"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Bookmark,
  CheckCircle2,
  FileDown,
  Link2,
  Plus,
  Search,
  WifiOff,
} from "lucide-react";
import { AddBookingModal, VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import { ConfirmedReservationsView } from "@/components/dashboard/bookings/confirmed-reservations-view";
import {
  ConfirmStayModal,
  StayOptionEditorModal,
} from "@/components/dashboard/bookings/shortlist-modals";
import { ShortlistStayCard } from "@/components/dashboard/bookings/shortlist-stay-card";
import { StaySearchDrawer } from "@/components/dashboard/bookings/stay-search-drawer";
import {
  canEditOrRemoveOption,
  computeNetVotes,
  computePlannedGroupSize,
  deriveDefaultStaySearchParams,
  sortAndFilterShortlist,
  type ShortlistFilterMode,
  type ShortlistSortMode,
} from "@/lib/stay-shortlist";
import { useFacieStore } from "@/lib/store";
import type { TripBooking } from "@/lib/types";

function BookingsPageHero({
  dateRangeLabel,
  activeCount,
  searchOpen,
  onToggleSearch,
  onOpenCustomLink,
}: {
  dateRangeLabel: string;
  activeCount: number;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onOpenCustomLink: () => void;
}) {
  return (
    <section className="w-full bg-surface-sandstone/75 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
            Group Stays &amp; Bookings
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-container/15 text-tertiary text-[11px] font-semibold">
            <WifiOff className="w-3 h-3" />
            Offline Vouchers Ready
          </span>
        </div>
        <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
          Shortlist, Vote &amp; Book Together
        </h1>
        <p className="text-xs text-on-surface-variant">
          {dateRangeLabel} • {activeCount} {activeCount === 1 ? "Traveler" : "Travelers"} • FTC
          disclosure: partner links support Facie at no extra cost to you.
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <button
          type="button"
          onClick={onToggleSearch}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold shadow-xs hover:bg-on-primary-fixed-variant transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{searchOpen ? "Hide Stay Finder" : "Find Stays"}</span>
        </button>
        <button
          type="button"
          onClick={onOpenCustomLink}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest text-on-surface text-xs font-semibold ring-1 ring-border-stone/70 hover:bg-surface-container-high transition-colors"
        >
          <Link2 className="w-3.5 h-3.5 text-secondary" />
          <span>Paste Link / Add Option</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface-variant text-xs font-semibold ring-1 ring-border-stone/60 hover:text-on-surface"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">PDF</span>
        </button>
      </div>
    </section>
  );
}

function BookingsTabControls({
  activeTab,
  shortlistCount,
  confirmedCount,
  filterMode,
  sortMode,
  onTabChange,
  onFilterChange,
  onSortChange,
  onAddReservation,
}: {
  activeTab: "shortlist" | "confirmed";
  shortlistCount: number;
  confirmedCount: number;
  filterMode: ShortlistFilterMode;
  sortMode: ShortlistSortMode;
  onTabChange: (tab: "shortlist" | "confirmed") => void;
  onFilterChange: (mode: ShortlistFilterMode) => void;
  onSortChange: (mode: ShortlistSortMode) => void;
  onAddReservation: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div
        role="tablist"
        aria-label="Bookings views"
        className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-sandstone/65 ring-1 ring-border-stone/50"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "shortlist"}
          onClick={() => onTabChange("shortlist")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === "shortlist"
              ? "bg-surface-container-lowest text-on-surface shadow-xs"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <Bookmark className="w-3.5 h-3.5 text-primary" />
          <span>Shortlist &amp; Compare</span>
          <span className="px-1.5 py-0.2 rounded-full bg-surface-sandstone text-[10px] font-bold tabular-nums">
            {shortlistCount}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "confirmed"}
          onClick={() => onTabChange("confirmed")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeTab === "confirmed"
              ? "bg-surface-container-lowest text-on-surface shadow-xs"
              : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
          <span>Confirmed &amp; Vouchers</span>
          <span className="px-1.5 py-0.2 rounded-full bg-surface-sandstone text-[10px] font-bold tabular-nums">
            {confirmedCount}
          </span>
        </button>
      </div>

      {activeTab === "shortlist" && shortlistCount > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="Filter shortlisted stays"
            value={filterMode}
            onChange={(e) => onFilterChange(e.target.value as ShortlistFilterMode)}
            className="px-2.5 py-1.5 rounded-lg border border-border-stone bg-surface-container-lowest text-xs text-on-surface"
          >
            <option value="all">All options ({shortlistCount})</option>
            <option value="ai">Saved from @facie AI</option>
            <option value="crew">Added by crew</option>
          </select>
          <select
            aria-label="Sort shortlisted stays"
            value={sortMode}
            onChange={(e) => onSortChange(e.target.value as ShortlistSortMode)}
            className="px-2.5 py-1.5 rounded-lg border border-border-stone bg-surface-container-lowest text-xs text-on-surface"
          >
            <option value="votes">Sort: Most Votes</option>
            <option value="price_asc">Sort: Lowest /pp</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="recent">Sort: Recently Added</option>
          </select>
        </div>
      )}

      {activeTab === "confirmed" && (
        <button
          type="button"
          onClick={onAddReservation}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface text-xs font-semibold ring-1 ring-border-stone/70 hover:bg-surface-container-high"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Custom Reservation</span>
        </button>
      )}
    </div>
  );
}

function ShortlistEmptyState({
  onOpenSearch,
  onOpenCustomLink,
}: {
  onOpenSearch: () => void;
  onOpenCustomLink: () => void;
}) {
  return (
    <section className="rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest p-10 text-center flex flex-col items-center gap-4">
      <div className="w-12 h-12 rounded-2xl bg-surface-sandstone text-primary flex items-center justify-center">
        <Bookmark className="w-6 h-6" />
      </div>
      <div className="space-y-1.5 max-w-lg">
        <h2 className="font-display text-lg font-bold text-on-surface">
          Build your group stay shortlist
        </h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          Search across Booking.com, Vrbo, Expedia, and Agoda with your trip dates prefilled, paste
          any Airbnb or hotel link, or ask{" "}
          <span className="font-semibold text-secondary">@facie</span> in Trip Chat to find
          options. Everyone can vote, leave notes, and lock the winner together.
        </p>
      </div>
      <div className="flex items-center gap-2.5 flex-wrap justify-center">
        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Find Stays Across Partners</span>
        </button>
        <button
          type="button"
          onClick={onOpenCustomLink}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Paste Airbnb or Listing URL</span>
        </button>
      </div>
    </section>
  );
}

export default function RoomBookingsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const {
    getTripBySlug,
    currentUser,
    searchStays,
    saveStayOption,
    updateStayOption,
    removeStayOption,
    voteStayOption,
    addStayNote,
    deleteStayNote,
    confirmStayBooking,
    addCustomBooking,
  } = useFacieStore();
  const trip = getTripBySlug(slug);

  const [activeTab, setActiveTab] = useState<"shortlist" | "confirmed">("shortlist");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortMode, setSortMode] = useState<ShortlistSortMode>("votes");
  const [filterMode, setFilterMode] = useState<ShortlistFilterMode>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingStay, setEditingStay] = useState<TripBooking | null>(null);
  const [confirmingStay, setConfirmingStay] = useState<TripBooking | null>(null);
  const [addReservationOpen, setAddReservationOpen] = useState(false);
  const [qrBooking, setQrBooking] = useState<TripBooking | null>(null);

  const shortlistRaw = useMemo(
    () => (trip?.bookings ?? []).filter((b) => b.status === "proposed"),
    [trip?.bookings]
  );
  const confirmedBookings = useMemo(
    () => (trip?.bookings ?? []).filter((b) => b.status === "confirmed" || b.status === "locked"),
    [trip?.bookings]
  );
  const visibleShortlist = useMemo(
    () => sortAndFilterShortlist(shortlistRaw, sortMode, filterMode),
    [shortlistRaw, sortMode, filterMode]
  );

  if (!trip) return null;

  const activeCount = Math.max(1, trip.participants.filter((p) => !p.leftAt).length);
  const plannedGroupSize = computePlannedGroupSize(trip);
  const isOrganizer =
    trip.organizerId === currentUser.userId ||
    trip.participants.some((p) => p.userId === currentUser.userId && p.role === "organizer");
  const searchDefaults = deriveDefaultStaySearchParams(trip);
  const topVoteScore =
    shortlistRaw.length > 0 ? Math.max(...shortlistRaw.map((s) => computeNetVotes(s))) : 0;

  return (
    <div className="flex flex-col gap-5">
      <BookingsPageHero
        dateRangeLabel={trip.dateRangeLabel}
        activeCount={activeCount}
        searchOpen={searchOpen}
        onToggleSearch={() => {
          setActiveTab("shortlist");
          setSearchOpen((prev) => !prev);
        }}
        onOpenCustomLink={() => {
          setEditingStay(null);
          setEditorOpen(true);
        }}
      />

      <StaySearchDrawer
        key={trip.slug}
        open={searchOpen}
        trip={trip}
        existingBookings={trip.bookings}
        onClose={() => setSearchOpen(false)}
        onSearch={(p) => searchStays(trip.slug, p)}
        onSaveCandidate={(input) => saveStayOption(trip.slug, input)}
        onOpenCustomLink={() => {
          setEditingStay(null);
          setEditorOpen(true);
        }}
      />

      <BookingsTabControls
        activeTab={activeTab}
        shortlistCount={shortlistRaw.length}
        confirmedCount={confirmedBookings.length}
        filterMode={filterMode}
        sortMode={sortMode}
        onTabChange={setActiveTab}
        onFilterChange={setFilterMode}
        onSortChange={setSortMode}
        onAddReservation={() => setAddReservationOpen(true)}
      />

      {activeTab === "shortlist" ? (
        visibleShortlist.length === 0 ? (
          <ShortlistEmptyState
            onOpenSearch={() => setSearchOpen(true)}
            onOpenCustomLink={() => {
              setEditingStay(null);
              setEditorOpen(true);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3.5">
            {visibleShortlist.map((stay) => (
              <ShortlistStayCard
                key={stay.id}
                stay={stay}
                isTopVoted={topVoteScore > 0 && computeNetVotes(stay) === topVoteScore}
                floorCapPerPerson={trip.budgetRule.floorCapComputed || trip.budgetRule.targetRangeMax}
                currentUserId={currentUser.userId}
                isOrganizer={isOrganizer}
                canEdit={canEditOrRemoveOption(stay, currentUser.userId, isOrganizer)}
                onVote={(vote) => voteStayOption(trip.slug, stay.id, vote)}
                onAddNote={(text) => addStayNote(trip.slug, stay.id, text)}
                onDeleteNote={(noteId) => deleteStayNote(trip.slug, stay.id, noteId)}
                onEdit={() => {
                  setEditingStay(stay);
                  setEditorOpen(true);
                }}
                onRemove={() => removeStayOption(trip.slug, stay.id)}
                onConfirm={() => setConfirmingStay(stay)}
              />
            ))}
          </div>
        )
      ) : (
        <ConfirmedReservationsView
          confirmedBookings={confirmedBookings}
          activeCount={activeCount}
          currency={trip.currency}
          coverGradient={trip.coverGradient}
          onOpenQr={setQrBooking}
          onAddReservation={() => setAddReservationOpen(true)}
        />
      )}

      <StayOptionEditorModal
        open={editorOpen}
        editingStay={editingStay}
        defaultLocation={searchDefaults.destination}
        defaultCheckIn={searchDefaults.checkIn}
        defaultCheckOut={searchDefaults.checkOut}
        defaultGuests={plannedGroupSize}
        defaultNights={trip.nightsCount}
        currency={trip.currency}
        onClose={() => {
          setEditorOpen(false);
          setEditingStay(null);
        }}
        onCreate={(input) => {
          saveStayOption(trip.slug, input);
          setActiveTab("shortlist");
        }}
        onUpdate={(bookingId, patch) => updateStayOption(trip.slug, bookingId, patch)}
      />

      <ConfirmStayModal
        stay={confirmingStay}
        participantCount={plannedGroupSize}
        onClose={() => setConfirmingStay(null)}
        onConfirm={(bookingId, input) => {
          confirmStayBooking(trip.slug, bookingId, input);
          setActiveTab("confirmed");
        }}
      />

      <AddBookingModal
        open={addReservationOpen}
        onClose={() => setAddReservationOpen(false)}
        defaultDateLabel={trip.dateRangeLabel}
        defaultLocation={trip.locationSummary}
        currency={trip.currency}
        participantCount={activeCount}
        currentUserId={currentUser.userId}
        currentUserName={currentUser.name}
        onAdd={(booking, alsoLog) => {
          addCustomBooking(trip.slug, booking, alsoLog);
          setActiveTab("confirmed");
        }}
      />

      <VoucherQrModal
        booking={qrBooking}
        participantCount={activeCount}
        onClose={() => setQrBooking(null)}
      />
    </div>
  );
}
