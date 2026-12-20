"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileDown,
  LayoutGrid,
  Link2,
  Lock,
  Plus,
  Table2,
  Users,
} from "lucide-react";
import { AddBookingModal, VoucherQrModal } from "@/components/dashboard/bookings/booking-modals";
import { BookingsPrintView } from "@/components/dashboard/bookings/bookings-print-view";
import {
  buildBookingEditPatch,
  BookingsFooter,
  CancelBookingModal,
  isTripOrganizer,
  useBookingsDerived,
} from "./bookings-page-parts";
import { formatCompactCurrency } from "@/components/dashboard/bookings/booking-ui-tokens";
import { ConfirmedReservationsView } from "@/components/dashboard/bookings/confirmed-reservations-view";
import {
  ShortlistCompareTable,
  ShortlistHighlightsStrip,
} from "@/components/dashboard/bookings/shortlist-compare-view";
import {
  ConfirmStayModal,
  StayOptionEditorModal,
} from "@/components/dashboard/bookings/shortlist-modals";
import { ShortlistStayCard } from "@/components/dashboard/bookings/shortlist-stay-card";
import { StaySearchStudio } from "@/components/dashboard/bookings/stay-search-drawer";
import { detectPartnerFromUrl } from "@/lib/affiliate/deeplinks";
import type { StaySearchResult } from "@/lib/affiliate/types";
import {
  canEditOrRemoveOption,
  computePlannedGroupSize,
  computeShortlistLeaders,
  deriveDefaultStaySearchParams,
  type ShortlistFilterMode,
  type ShortlistSortMode,
} from "@/lib/stay-shortlist";
import { useFacieStore } from "@/lib/store";
import type { TripBooking } from "@/lib/types";

type BookingsTab = "explore" | "shortlist" | "confirmed";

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
  activeTab: BookingsTab;
  shortlistCount: number;
  confirmedCount: number;
  onTabChange: (tab: BookingsTab) => void;
  onOpenAddOption: () => void;
  onOpenAddReservation: () => void;
}) {
  const t = useTranslations("bookings");
  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
      active
        ? "bg-surface-container-lowest text-on-surface shadow-xs"
        : "text-on-surface-variant hover:text-on-surface"
    }`;

  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div className="flex flex-col gap-1 min-w-0">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
          {t("title")}
        </h1>
        <p className="flex items-center gap-2 flex-wrap text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            {dateRangeLabel} ({nightsCount}n)
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            {t("guestsCount", { count: plannedGroupSize })}
          </span>
          {floorCap > 0 && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-secondary">
                <Lock className="w-3 h-3" aria-hidden="true" />
                {t("capLabel", { amount: formatCompactCurrency(floorCap, currency) })}
              </span>
            </>
          )}
        </p>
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
            aria-selected={activeTab === "explore"}
            onClick={() => onTabChange("explore")}
            className={tabClass(activeTab === "explore")}
          >
            <Compass className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>{t("tabExplore")}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shortlist"}
            onClick={() => onTabChange("shortlist")}
            className={tabClass(activeTab === "shortlist")}
          >
            <Bookmark className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>{t("tabShortlist")}</span>
            <span className="px-1.5 rounded-full bg-surface-sandstone text-[10px] font-bold tabular-nums">
              {shortlistCount}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "confirmed"}
            onClick={() => onTabChange("confirmed")}
            className={tabClass(activeTab === "confirmed")}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            <span>{t("tabBooked")}</span>
            <span className="px-1.5 rounded-full bg-surface-sandstone text-[10px] font-bold tabular-nums">
              {confirmedCount}
            </span>
          </button>
        </div>

        {activeTab === "confirmed" ? (
          <>
            <button
              type="button"
              onClick={onOpenAddReservation}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                confirmedCount > 0
                  ? "bg-surface-container-lowest text-on-surface ring-1 ring-border-stone/70 hover:bg-surface-sandstone/70"
                  : "bg-primary text-white hover:bg-on-primary-fixed-variant"
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("addBooking")}</span>
            </button>
            {confirmedCount > 0 && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface-variant text-xs font-semibold ring-1 ring-border-stone/60 hover:text-on-surface cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PDF</span>
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={onOpenAddOption}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface text-xs font-semibold ring-1 ring-border-stone/70 hover:bg-surface-sandstone/70 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>{t("addStay")}</span>
          </button>
        )}
      </div>
    </header>
  );
}

function PasteLinkBar({ onSubmitUrl }: { onSubmitUrl: (url: string) => void }) {
  const t = useTranslations("bookings");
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
      className="flex items-center gap-2 p-2 rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/65 shadow-2xs"
    >
      <div className="relative flex-1 flex items-center min-w-0">
        <Link2 className="w-4 h-4 text-secondary absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder={t("pastePlaceholder")}
          aria-label={t("pastePlaceholder")}
          className="w-full pl-9 pr-20 py-2 rounded-xl bg-surface-container-low/60 text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/25 focus:bg-surface-container-lowest"
        />
        {detected && (
          <span className="absolute right-2 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
            {detected.label}
          </span>
        )}
      </div>
      {urlInput.trim() && (
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-on-surface text-surface-container-lowest text-xs font-semibold hover:bg-primary transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t("saveLink")}</span>
        </button>
      )}
    </form>
  );
}

function ShortlistMiniGuide({ onExplore }: { onExplore: () => void }) {
  const t = useTranslations("bookings");
  const steps = [
    { num: "1", title: "Explore or ask @facie", desc: "Browse live stays on the map or open any partner with dates prefilled." },
    { num: "2", title: "Save top picks", desc: "Tap Shortlist on any stay or paste an Airbnb, Booking, or Vrbo link above." },
    { num: "3", title: "Vote & confirm", desc: "Compare per-person cost side-by-side, leave notes, and lock the winner." },
  ];
  return (
    <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/55 p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="font-display text-sm font-bold text-on-surface">
            {t("shortlistEmptyTitle")}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">{t("shortlistEmptySubtitle")}</p>
        </div>
        <button
          type="button"
          onClick={onExplore}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors shadow-2xs cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("exploreStays")}</span>
        </button>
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

const FILTER_CHIPS: ReadonlyArray<{ mode: ShortlistFilterMode; label: string }> = [
  { mode: "all", label: "All" },
  { mode: "ai", label: "@facie" },
  { mode: "crew", label: "Crew" },
];

function ShortlistToolbar({
  totalCount,
  filterMode,
  sortMode,
  viewMode,
  onFilterChange,
  onSortChange,
  onViewChange,
}: {
  totalCount: number;
  filterMode: ShortlistFilterMode;
  sortMode: ShortlistSortMode;
  viewMode: "cards" | "compare";
  onFilterChange: (mode: ShortlistFilterMode) => void;
  onSortChange: (mode: ShortlistSortMode) => void;
  onViewChange: (mode: "cards" | "compare") => void;
}) {
  if (totalCount === 0) return null;
  return (
    <div className="flex items-center justify-between gap-2.5 flex-wrap pt-0.5">
      <div className="flex items-center gap-2.5 flex-wrap">
        <h2 className="font-display text-base font-bold text-on-surface">Compare &amp; Vote</h2>
        <div
          role="group"
          aria-label="Filter shortlisted stays"
          className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-surface-sandstone/65"
        >
          {FILTER_CHIPS.map((chip) => {
            const active = filterMode === chip.mode;
            return (
              <button
                key={chip.mode}
                type="button"
                onClick={() => onFilterChange(chip.mode)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-surface-container-lowest text-on-surface shadow-2xs"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative">
          <select
            aria-label="Sort shortlisted stays"
            value={sortMode}
            onChange={(e) => onSortChange(e.target.value as ShortlistSortMode)}
            className="appearance-none pl-2.5 pr-7 py-1.5 rounded-lg border border-border-stone bg-surface-container-lowest text-xs font-medium text-on-surface cursor-pointer"
          >
            <option value="votes">Top Voted</option>
            <option value="price_asc">Lowest /pp</option>
            <option value="rating">Highest Rated</option>
            <option value="recent">Newest</option>
          </select>
          <ChevronDown
            className="w-3.5 h-3.5 text-on-surface-variant pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>

        {totalCount >= 2 && (
          <div
            role="group"
            aria-label="Shortlist view mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-surface-sandstone/65 ring-1 ring-border-stone/40"
          >
            <button
              type="button"
              onClick={() => onViewChange("cards")}
              aria-pressed={viewMode === "cards"}
              title="Card view"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                viewMode === "cards"
                  ? "bg-surface-container-lowest text-on-surface shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => onViewChange("compare")}
              aria-pressed={viewMode === "compare"}
              title="Side-by-side comparison table"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                viewMode === "compare"
                  ? "bg-surface-container-lowest text-on-surface shadow-2xs"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compare</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ShortlistItemsView({
  shortlistCount,
  visibleShortlist,
  viewMode,
  leaders,
  floorCap,
  currentUserId,
  isOrganizer,
  onExplore,
  onResetFilter,
  onVote,
  onAddNote,
  onDeleteNote,
  onEdit,
  onRemove,
  onConfirm,
}: {
  shortlistCount: number;
  visibleShortlist: TripBooking[];
  viewMode: "cards" | "compare";
  leaders: ReturnType<typeof computeShortlistLeaders>;
  floorCap: number;
  currentUserId: string;
  isOrganizer: boolean;
  onExplore: () => void;
  onResetFilter: () => void;
  onVote: (stayId: string, vote: "up" | "down" | "clear") => void;
  onAddNote: (stayId: string, text: string) => void;
  onDeleteNote: (stayId: string, noteId: string) => void;
  onEdit: (stay: TripBooking) => void;
  onRemove: (stayId: string) => void;
  onConfirm: (stay: TripBooking) => void;
}) {
  if (shortlistCount === 0) return <ShortlistMiniGuide onExplore={onExplore} />;
  if (visibleShortlist.length === 0) {
    return (
      <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/60 p-6 text-center flex flex-col items-center gap-2.5">
        <p className="text-xs text-on-surface-variant">No shortlisted stays match this filter.</p>
        <button
          type="button"
          onClick={onResetFilter}
          className="px-3.5 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
        >
          Show all options ({shortlistCount})
        </button>
      </div>
    );
  }
  if (viewMode === "compare" && shortlistCount >= 2) {
    return (
      <ShortlistCompareTable
        stays={visibleShortlist}
        leaders={leaders}
        floorCapPerPerson={floorCap}
        currentUserId={currentUserId}
        onVote={onVote}
        onConfirm={onConfirm}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {visibleShortlist.map((stay) => {
        const leaderState =
          leaders.soleLeaderId === stay.id
            ? "sole"
            : leaders.tiedPairIds.has(stay.id)
              ? "tied_pair"
              : "none";
        return (
          <ShortlistStayCard
            key={stay.id}
            stay={stay}
            leaderState={leaderState}
            isBestValue={
              leaders.lowestPerPerson >= 0 && stay.perPersonCost === leaders.lowestPerPerson
            }
            floorCapPerPerson={floorCap}
            currentUserId={currentUserId}
            isOrganizer={isOrganizer}
            canEdit={canEditOrRemoveOption(stay, currentUserId, isOrganizer)}
            onVote={(vote) => onVote(stay.id, vote)}
            onAddNote={(text) => onAddNote(stay.id, text)}
            onDeleteNote={(noteId) => onDeleteNote(stay.id, noteId)}
            onEdit={() => onEdit(stay)}
            onRemove={() => onRemove(stay.id)}
            onConfirm={() => onConfirm(stay)}
          />
        );
      })}
    </div>
  );
}

function isPrimaryStayLoggedInExpenses(
  stay: TripBooking | undefined,
  expenses: Array<{ status?: string; amount: number; description: string }>
): boolean {
  if (!stay || stay.totalCost <= 0) return false;
  const lowerTitle = stay.title.trim().toLowerCase();
  if (lowerTitle.length < 3) return false;
  return expenses.some(
    (e) =>
      e.status !== "disputed" &&
      e.description.toLowerCase().includes(lowerTitle) &&
      Math.abs(e.amount - stay.totalCost) < 0.01
  );
}

function resolveCachedSearch(
  cached: { slug: string; result: StaySearchResult } | null,
  slug: string
): StaySearchResult | null {
  return cached && cached.slug === slug ? cached.result : null;
}

function resolveDefaultBookingsTab(confirmedCount: number, shortlistCount: number): BookingsTab {
  if (confirmedCount > 0) return "confirmed";
  if (shortlistCount > 0) return "shortlist";
  return "explore";
}

function ExploreBookedBanner({
  stayTitle,
  onViewBooking,
}: {
  stayTitle: string;
  onViewBooking: () => void;
}) {
  const t = useTranslations("bookings");
  return (
    <div className="rounded-xl bg-secondary-container/35 ring-1 ring-secondary/25 px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
      <span className="inline-flex items-center gap-2 text-on-surface">
        <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
        <span>
          {t("primaryStayBooked")} <strong>{stayTitle}</strong> {t("browsingAlternatives")}
        </span>
      </span>
      <button
        type="button"
        onClick={onViewBooking}
        className="font-semibold text-secondary hover:underline shrink-0 cursor-pointer"
      >
        {t("viewBooking")}
      </button>
    </div>
  );
}

function buildStayExpenseDraft(
  stay: TripBooking,
  tripCurrency: string,
  fallbackPayerId: string,
  fallbackPayerName: string,
  activeIds: string[]
) {
  const payerId = stay.paidByUserId || fallbackPayerId;
  const payerName = stay.paidByName || fallbackPayerName;
  const dateSuffix = stay.checkOutLabel
    ? `${stay.checkInLabel}–${stay.checkOutLabel}`
    : stay.checkInLabel;
  return {
    payerId,
    payerName,
    amount: stay.totalCost,
    currency: stay.currency || tripCurrency,
    description: `${stay.title} (${dateSuffix})`,
    splitType: "equal" as const,
    taggedParticipantIds: activeIds.length > 0 ? activeIds : [payerId],
  };
}

function ExploreTabSection({
  trip,
  confirmedPrimaryStay,
  cachedResult,
  onResultChange,
  onViewBooking,
  onSearch,
  onSaveCandidate,
  onOpenPasteLink,
}: {
  trip: NonNullable<ReturnType<ReturnType<typeof useFacieStore>["getTripBySlug"]>>;
  confirmedPrimaryStay?: TripBooking;
  cachedResult: StaySearchResult | null;
  onResultChange: (res: StaySearchResult) => void;
  onViewBooking: () => void;
  onSearch: Parameters<typeof StaySearchStudio>[0]["onSearch"];
  onSaveCandidate: Parameters<typeof StaySearchStudio>[0]["onSaveCandidate"];
  onOpenPasteLink: () => void;
}) {
  return (
    <div className="flex flex-col gap-3.5">
      {confirmedPrimaryStay && (
        <ExploreBookedBanner stayTitle={confirmedPrimaryStay.title} onViewBooking={onViewBooking} />
      )}
      <StaySearchStudio
        key={trip.slug}
        trip={trip}
        existingBookings={trip.bookings}
        initialResult={cachedResult}
        onResultChange={onResultChange}
        onSearch={onSearch}
        onSaveCandidate={onSaveCandidate}
        onOpenPasteLink={onOpenPasteLink}
      />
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
    updateBooking,
    cancelBooking,
    logExpense,
  } = useFacieStore();
  const trip = getTripBySlug(slug);
  const [tabOverride, setTabOverride] = useState<{ slug: string; tab: BookingsTab } | null>(null);
  const [cachedSearch, setCachedSearch] = useState<{ slug: string; result: StaySearchResult } | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "compare">("cards");
  const [sortMode, setSortMode] = useState<ShortlistSortMode>("votes");
  const [filterMode, setFilterMode] = useState<ShortlistFilterMode>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [prefillUrl, setPrefillUrl] = useState<string | undefined>(undefined);
  const [editingStay, setEditingStay] = useState<TripBooking | null>(null);
  const [confirmingStay, setConfirmingStay] = useState<TripBooking | null>(null);
  const [addReservationOpen, setAddReservationOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<TripBooking | null>(null);
  const [cancellingBooking, setCancellingBooking] = useState<TripBooking | null>(null);
  const [qrBooking, setQrBooking] = useState<TripBooking | null>(null);

  const lockedWindow = trip?.candidateWindows.find((w) => w.locked) ?? trip?.candidateWindows[0];
  const { shortlistRaw, confirmedBookings, visibleShortlist, leaders } = useBookingsDerived(
    trip?.bookings,
    sortMode,
    filterMode
  );

  const handleStaySearch = useCallback(
    (p: Parameters<typeof searchStays>[1]) => searchStays(trip?.slug || slug, p),
    [searchStays, trip?.slug, slug]
  );

  if (!trip) return null;

  const activeParticipants = trip.participants.filter((p) => !p.leftAt);
  const activeCount = Math.max(1, activeParticipants.length);
  const plannedGroupSize = computePlannedGroupSize(trip);
  const floorCap = trip.budgetRule.floorCapComputed || trip.budgetRule.targetRangeMax;
  const isOrganizer = isTripOrganizer(trip, currentUser.userId);
  const searchDefaults = deriveDefaultStaySearchParams(trip);
  const confirmedPrimaryStay = confirmedBookings.find((b) => b.category === "accommodation");
  const defaultTab = resolveDefaultBookingsTab(confirmedBookings.length, shortlistRaw.length);
  const activeTab: BookingsTab =
    tabOverride && tabOverride.slug === trip.slug ? tabOverride.tab : defaultTab;
  const setActiveTab = (tab: BookingsTab) => setTabOverride({ slug: trip.slug, tab });
  const isPrimaryStayExpenseLogged = isPrimaryStayLoggedInExpenses(
    confirmedPrimaryStay,
    trip.expenses
  );
  const openNewStayModal = (initialUrl?: string) => {
    setEditingStay(null);
    setPrefillUrl(initialUrl);
    setEditorOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-4 print:hidden">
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

      {activeTab === "explore" && (
        <ExploreTabSection
          trip={trip}
          confirmedPrimaryStay={confirmedPrimaryStay}
          cachedResult={resolveCachedSearch(cachedSearch, trip.slug)}
          onResultChange={(res) => setCachedSearch({ slug: trip.slug, result: res })}
          onViewBooking={() => setActiveTab("confirmed")}
          onSearch={handleStaySearch}
          onSaveCandidate={(input) => saveStayOption(trip.slug, input)}
          onOpenPasteLink={() => openNewStayModal()}
        />
      )}

      {activeTab === "shortlist" && (
        <div className="flex flex-col gap-3.5">
          <PasteLinkBar onSubmitUrl={(url) => openNewStayModal(url || undefined)} />

          <ShortlistToolbar
            totalCount={shortlistRaw.length}
            filterMode={filterMode}
            sortMode={sortMode}
            viewMode={viewMode}
            onFilterChange={setFilterMode}
            onSortChange={setSortMode}
            onViewChange={setViewMode}
          />

          <ShortlistHighlightsStrip
            shortlist={shortlistRaw}
            leaders={leaders}
            currency={trip.currency}
            activeSort={sortMode}
            onSelectSort={setSortMode}
          />

          <ShortlistItemsView
            shortlistCount={shortlistRaw.length}
            visibleShortlist={visibleShortlist}
            viewMode={viewMode}
            leaders={leaders}
            floorCap={floorCap}
            currentUserId={currentUser.userId}
            isOrganizer={isOrganizer}
            onExplore={() => setActiveTab("explore")}
            onResetFilter={() => setFilterMode("all")}
            onVote={(stayId, vote) => voteStayOption(trip.slug, stayId, vote)}
            onAddNote={(stayId, text) => addStayNote(trip.slug, stayId, text)}
            onDeleteNote={(stayId, noteId) => deleteStayNote(trip.slug, stayId, noteId)}
            onEdit={(stay) => {
              setEditingStay(stay);
              setPrefillUrl(undefined);
              setEditorOpen(true);
            }}
            onRemove={(stayId) => removeStayOption(trip.slug, stayId)}
            onConfirm={setConfirmingStay}
          />
        </div>
      )}

      {activeTab === "confirmed" && (
        <ConfirmedReservationsView
          confirmedBookings={confirmedBookings}
          activeCount={activeCount}
          currency={trip.currency}
          coverGradient={trip.coverGradient}
          currentUserId={currentUser.userId}
          isOrganizer={isOrganizer}
          isPrimaryStayExpenseLogged={isPrimaryStayExpenseLogged}
          onLogStayExpense={(stay) =>
            logExpense(
              trip.slug,
              buildStayExpenseDraft(
                stay,
                trip.currency,
                currentUser.userId,
                currentUser.name,
                activeParticipants.map((p) => p.userId)
              )
            )
          }
          onOpenQr={setQrBooking}
          onAddReservation={() => {
            setEditingReservation(null);
            setAddReservationOpen(true);
          }}
          onEditBooking={(booking) => {
            setEditingReservation(booking);
            setAddReservationOpen(true);
          }}
          onCancelBooking={setCancellingBooking}
        />
      )}

      <BookingsFooter destination={searchDefaults.destination} />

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
        onClose={() => { setEditorOpen(false); setEditingStay(null); setPrefillUrl(undefined); }}
        onCreate={(input) => { saveStayOption(trip.slug, input); setActiveTab("shortlist"); }}
        onUpdate={(bookingId, patch) => updateStayOption(trip.slug, bookingId, patch)}
      />

      <ConfirmStayModal
        stay={confirmingStay}
        participantCount={plannedGroupSize}
        onClose={() => setConfirmingStay(null)}
        onConfirm={(bookingId, input) => { confirmStayBooking(trip.slug, bookingId, input); setActiveTab("confirmed"); }}
      />

      <AddBookingModal
        open={addReservationOpen}
        onClose={() => { setAddReservationOpen(false); setEditingReservation(null); }}
        defaultDateLabel={trip.dateRangeLabel}
        defaultLocation={trip.locationSummary}
        currency={trip.currency}
        participantCount={activeCount}
        currentUserId={currentUser.userId}
        currentUserName={currentUser.name}
        defaultCheckIn={lockedWindow?.start}
        defaultCheckOut={lockedWindow?.end}
        booking={editingReservation}
        onAdd={(booking) => {
          if (editingReservation) updateBooking(trip.slug, booking.id, buildBookingEditPatch(booking));
          else addCustomBooking(trip.slug, booking, true);
          setEditingReservation(null);
          setActiveTab("confirmed");
        }}
      />

      <CancelBookingModal booking={cancellingBooking} onClose={() => setCancellingBooking(null)} onConfirm={(bookingId) => cancelBooking(trip.slug, bookingId)} />

      <VoucherQrModal booking={qrBooking} participantCount={activeCount} onClose={() => setQrBooking(null)} />
      </div>

      <BookingsPrintView
        trip={trip}
        confirmedBookings={confirmedBookings}
        activeCount={activeCount}
        currentUserId={currentUser.userId}
        currentUserName={currentUser.name}
      />
    </>
  );
}
