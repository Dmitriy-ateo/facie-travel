"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  FileDown,
  Link2,
  Lock,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { AddBookingModal, VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import { ConfirmedReservationsView } from "@/components/dashboard/bookings/confirmed-reservations-view";
import {
  ConfirmStayModal,
  StayOptionEditorModal,
} from "@/components/dashboard/bookings/shortlist-modals";
import { ShortlistStayCard } from "@/components/dashboard/bookings/shortlist-stay-card";
import { StaySearchStudio } from "@/components/dashboard/bookings/stay-search-drawer";
import { detectPartnerFromUrl } from "@/lib/affiliate/deeplinks";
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
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

function BookingsHeader({
  dateRangeLabel,
  nightsCount,
  plannedGroupSize,
  floorCap,
  currency,
  activeTab,
  shortlistCount,
  confirmedCount,
  onTabChange,
  onOpenAddOption,
  onOpenAddReservation,
}: {
  dateRangeLabel: string;
  nightsCount: number;
  plannedGroupSize: number;
  floorCap: number;
  currency: string;
  activeTab: "shortlist" | "confirmed";
  shortlistCount: number;
  confirmedCount: number;
  onTabChange: (tab: "shortlist" | "confirmed") => void;
  onOpenAddOption: () => void;
  onOpenAddReservation: () => void;
}) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3.5">
      <div className="flex flex-col gap-1.5 min-w-0">
        <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
          Stays &amp; Bookings
        </h1>
        <div className="flex items-center gap-2 flex-wrap text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-sandstone/80 text-on-surface font-medium">
            <Calendar className="w-3 h-3 text-primary" />
            {dateRangeLabel} ({nightsCount}n)
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-sandstone/80 text-on-surface font-medium">
            <Users className="w-3 h-3 text-primary" />
            {plannedGroupSize} {plannedGroupSize === 1 ? "guest" : "guests"}
          </span>
          {floorCap > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container font-semibold">
              <Lock className="w-3 h-3" />≤ {formatCurrencyExact(floorCap, currency)}/pp cap
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <div
          role="tablist"
          aria-label="Bookings views"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-sandstone/75 ring-1 ring-border-stone/50"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shortlist"}
            onClick={() => onTabChange("shortlist")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "shortlist"
                ? "bg-surface-container-lowest text-on-surface shadow-xs"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-primary" />
            <span>Shortlist</span>
            <span className="px-1.5 rounded-full bg-surface-sandstone text-[10px] font-bold tabular-nums">
              {shortlistCount}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "confirmed"}
            onClick={() => onTabChange("confirmed")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "confirmed"
                ? "bg-surface-container-lowest text-on-surface shadow-xs"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
            <span>Booked</span>
            <span className="px-1.5 rounded-full bg-surface-sandstone text-[10px] font-bold tabular-nums">
              {confirmedCount}
            </span>
          </button>
        </div>

        {activeTab === "shortlist" ? (
          <button
            type="button"
            onClick={onOpenAddOption}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface text-xs font-semibold ring-1 ring-border-stone/70 hover:bg-surface-sandstone/70 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-primary" />
            <span>Add Stay</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenAddReservation}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Booking</span>
            </button>
            {confirmedCount > 0 && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface-variant text-xs font-semibold ring-1 ring-border-stone/60 hover:text-on-surface"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            )}
          </>
        )}
      </div>
    </header>
  );
}

function QuickPasteUrlBar({ onSubmitUrl }: { onSubmitUrl: (url: string) => void }) {
  const [urlInput, setUrlInput] = useState("");
  const detected = urlInput.trim() ? detectPartnerFromUrl(urlInput) : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = urlInput.trim();
    onSubmitUrl(clean);
    setUrlInput("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-2xl bg-surface-sandstone/55 ring-1 ring-border-stone/60"
    >
      <div className="relative flex-1 flex items-center">
        <Link2 className="w-4 h-4 text-secondary absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Found a great spot? Paste an Airbnb, Booking, Vrbo, or hotel link to save for the group..."
          aria-label="Paste listing URL to add to shortlist"
          className="w-full pl-9 pr-24 py-2 rounded-xl bg-surface-container-lowest text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        {detected && (
          <span className="absolute right-2.5 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
            {detected.label}
          </span>
        )}
      </div>
      <button
        type="submit"
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-on-surface text-surface-container-lowest text-xs font-semibold hover:bg-primary transition-colors shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>{urlInput.trim() ? "Save link to Shortlist" : "Add Manually"}</span>
      </button>
    </form>
  );
}

function ShortlistCompareBanner({
  shortlist,
  currency,
}: {
  shortlist: TripBooking[];
  currency: string;
}) {
  if (shortlist.length < 2) return null;
  const sortedByVotes = [...shortlist].sort((a, b) => computeNetVotes(b) - computeNetVotes(a));
  const topVoted = sortedByVotes[0];
  const lowestPrice = [...shortlist].sort((a, b) => a.perPersonCost - b.perPersonCost)[0];
  const topVotes = computeNetVotes(topVoted);
  const tiedCount = sortedByVotes.filter((s) => computeNetVotes(s) === topVotes).length;
  const voteLabel =
    topVotes <= 0
      ? "No votes yet"
      : tiedCount > 1
        ? `Tied (+${topVotes})`
        : `+${topVotes} ${topVotes === 1 ? "vote" : "votes"}`;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <div className="rounded-xl bg-secondary-container/45 ring-1 ring-secondary/25 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-secondary flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Leading Vote
          </div>
          <div className="text-xs font-bold text-on-surface truncate mt-0.5">
            {tiedCount > 1 && topVotes > 0 ? `${tiedCount} options tied` : topVoted.title}
          </div>
        </div>
        <span className="text-xs font-bold text-secondary shrink-0 tabular-nums">{voteLabel}</span>
      </div>
      <div className="rounded-xl bg-surface-sandstone/70 ring-1 ring-border-stone/50 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            Best Value
          </div>
          <div className="text-xs font-bold text-on-surface truncate mt-0.5">
            {lowestPrice.title}
          </div>
        </div>
        <span className="text-xs font-bold text-primary shrink-0 tabular-nums">
          {formatCurrencyExact(lowestPrice.perPersonCost, lowestPrice.currency || currency)}/pp
        </span>
      </div>
    </div>
  );
}

function ShortlistMiniGuide() {
  const steps = [
    { num: "1", title: "Browse or ask @facie", desc: "Open any partner above with dates prefilled." },
    { num: "2", title: "Paste top picks", desc: "Drop Airbnb, Booking, or Vrbo links above." },
    { num: "3", title: "Vote & lock winner", desc: "Compare per-person cost, leave notes, and confirm." },
  ];
  return (
    <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/55 p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold text-on-surface">
          Your group shortlist is ready
        </h2>
        <span className="text-[11px] text-on-surface-variant">0 saved yet</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {steps.map((s) => (
          <div
            key={s.num}
            className="p-3 rounded-xl bg-surface-container-low/65 flex items-start gap-2.5"
          >
            <span className="w-5 h-5 rounded-full bg-surface-sandstone text-primary text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
              {s.num}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-on-surface">{s.title}</div>
              <div className="text-[11px] text-on-surface-variant leading-snug mt-0.5">
                {s.desc}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ShortlistToolbar({
  totalCount,
  filterMode,
  sortMode,
  onFilterChange,
  onSortChange,
}: {
  totalCount: number;
  filterMode: ShortlistFilterMode;
  sortMode: ShortlistSortMode;
  onFilterChange: (mode: ShortlistFilterMode) => void;
  onSortChange: (mode: ShortlistSortMode) => void;
}) {
  if (totalCount === 0) return null;
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
      <h2 className="font-display text-base font-bold text-on-surface">
        Group Shortlist ({totalCount})
      </h2>
      <div className="flex items-center gap-2">
        <select
          aria-label="Filter shortlisted stays"
          value={filterMode}
          onChange={(e) => onFilterChange(e.target.value as ShortlistFilterMode)}
          className="px-2.5 py-1.5 rounded-lg border border-border-stone bg-surface-container-lowest text-xs text-on-surface"
        >
          <option value="all">All ({totalCount})</option>
          <option value="ai">From @facie</option>
          <option value="crew">From crew</option>
        </select>
        <select
          aria-label="Sort shortlisted stays"
          value={sortMode}
          onChange={(e) => onSortChange(e.target.value as ShortlistSortMode)}
          className="px-2.5 py-1.5 rounded-lg border border-border-stone bg-surface-container-lowest text-xs text-on-surface"
        >
          <option value="votes">Top Voted</option>
          <option value="price_asc">Lowest /pp</option>
          <option value="rating">Highest Rated</option>
          <option value="recent">Newest</option>
        </select>
      </div>
    </div>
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
  const [sortMode, setSortMode] = useState<ShortlistSortMode>("votes");
  const [filterMode, setFilterMode] = useState<ShortlistFilterMode>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [prefillUrl, setPrefillUrl] = useState<string | undefined>(undefined);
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

  const handleStaySearch = useCallback(
    (p: Parameters<typeof searchStays>[1]) => searchStays(trip?.slug || slug, p),
    [searchStays, trip?.slug, slug]
  );

  if (!trip) return null;

  const activeCount = Math.max(1, trip.participants.filter((p) => !p.leftAt).length);
  const plannedGroupSize = computePlannedGroupSize(trip);
  const floorCap = trip.budgetRule.floorCapComputed || trip.budgetRule.targetRangeMax;
  const isOrganizer =
    trip.organizerId === currentUser.userId ||
    trip.participants.some((p) => p.userId === currentUser.userId && p.role === "organizer");
  const searchDefaults = deriveDefaultStaySearchParams(trip);
  const topVoteScore =
    shortlistRaw.length > 0 ? Math.max(...shortlistRaw.map((s) => computeNetVotes(s))) : 0;
  const lowestPerPerson =
    shortlistRaw.length > 1 ? Math.min(...shortlistRaw.map((s) => s.perPersonCost)) : -1;

  const openNewStayModal = (initialUrl?: string) => {
    setEditingStay(null);
    setPrefillUrl(initialUrl);
    setEditorOpen(true);
  };

  return (
    <div className="flex flex-col gap-5">
      <BookingsHeader
        dateRangeLabel={trip.dateRangeLabel}
        nightsCount={trip.nightsCount}
        plannedGroupSize={plannedGroupSize}
        floorCap={floorCap}
        currency={trip.currency}
        activeTab={activeTab}
        shortlistCount={shortlistRaw.length}
        confirmedCount={confirmedBookings.length}
        onTabChange={setActiveTab}
        onOpenAddOption={() => openNewStayModal()}
        onOpenAddReservation={() => setAddReservationOpen(true)}
      />

      {activeTab === "shortlist" ? (
        <div className="flex flex-col gap-4">
          <StaySearchStudio
            key={trip.slug}
            trip={trip}
            existingBookings={trip.bookings}
            onSearch={handleStaySearch}
            onSaveCandidate={(input) => saveStayOption(trip.slug, input)}
          />

          <QuickPasteUrlBar onSubmitUrl={(url) => openNewStayModal(url || undefined)} />

          <ShortlistToolbar
            totalCount={shortlistRaw.length}
            filterMode={filterMode}
            sortMode={sortMode}
            onFilterChange={setFilterMode}
            onSortChange={setSortMode}
          />

          <ShortlistCompareBanner shortlist={shortlistRaw} currency={trip.currency} />

          {shortlistRaw.length === 0 ? (
            <ShortlistMiniGuide />
          ) : visibleShortlist.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/60 p-6 text-center flex flex-col items-center gap-2.5">
              <p className="text-xs text-on-surface-variant">
                No shortlisted stays match this filter.
              </p>
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className="px-3.5 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
              >
                Show all options ({shortlistRaw.length})
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {visibleShortlist.map((stay) => (
                <ShortlistStayCard
                  key={stay.id}
                  stay={stay}
                  isTopVoted={topVoteScore > 0 && computeNetVotes(stay) === topVoteScore}
                  isBestValue={lowestPerPerson >= 0 && stay.perPersonCost === lowestPerPerson}
                  floorCapPerPerson={floorCap}
                  currentUserId={currentUser.userId}
                  isOrganizer={isOrganizer}
                  canEdit={canEditOrRemoveOption(stay, currentUser.userId, isOrganizer)}
                  onVote={(vote) => voteStayOption(trip.slug, stay.id, vote)}
                  onAddNote={(text) => addStayNote(trip.slug, stay.id, text)}
                  onDeleteNote={(noteId) => deleteStayNote(trip.slug, stay.id, noteId)}
                  onEdit={() => {
                    setEditingStay(stay);
                    setPrefillUrl(undefined);
                    setEditorOpen(true);
                  }}
                  onRemove={() => removeStayOption(trip.slug, stay.id)}
                  onConfirm={() => setConfirmingStay(stay)}
                />
              ))}
            </div>
          )}

          <p className="text-[11px] text-on-surface-variant/85 text-center pt-1">
            Partner links may earn Facie a small commission at no extra cost to you.
          </p>
        </div>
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
        initialUrl={prefillUrl}
        defaultLocation={searchDefaults.destination}
        defaultCheckIn={searchDefaults.checkIn}
        defaultCheckOut={searchDefaults.checkOut}
        defaultGuests={plannedGroupSize}
        defaultNights={trip.nightsCount}
        currency={trip.currency}
        onClose={() => {
          setEditorOpen(false);
          setEditingStay(null);
          setPrefillUrl(undefined);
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
