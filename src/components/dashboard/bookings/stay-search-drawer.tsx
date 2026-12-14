"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowUpRight,
  BedDouble,
  ChevronDown,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { getPartnerBrandStyle } from "@/components/dashboard/bookings/booking-ui-tokens";
import { StayCandidateCard } from "@/components/dashboard/bookings/stay-candidate-card";
import { StayContextMap } from "@/components/dashboard/bookings/stay-context-map";
import { StaySearchFilters } from "@/components/dashboard/bookings/stay-search-filters";
import { buildMultiPartnerStayLinks } from "@/lib/affiliate/deeplinks";
import type {
  PartnerDeepLink,
  StayCandidate,
  StayPropertyType,
  StaySearchResult,
} from "@/lib/affiliate/types";
import {
  DEFAULT_STAY_FILTERS,
  resolveCityContextAnchors,
  scoreAndFilterStayCandidates,
  type StayFilterState,
  type StaySortMode,
} from "@/lib/stay-decision";
import {
  deriveDefaultStaySearchParams,
  type StayOptionInput,
} from "@/lib/stay-shortlist";
import { sanitizeClientGoFallbackPath } from "@/lib/convex-sync";
import { useFacieStore } from "@/lib/store";
import type { TripBooking, TripRoom } from "@/lib/types";

const STAYS_SSO_SESSION_KEY = "facie_stays_sso_ok_v1";
const INITIAL_VISIBLE_STAYS = 6;

function readSsoSessionFlag(userId: string): boolean {
  if (!userId) return false;
  try {
    return window.sessionStorage.getItem(STAYS_SSO_SESSION_KEY) === userId;
  } catch {
    return false;
  }
}

function writeSsoSessionFlag(userId: string): void {
  if (!userId) return;
  try {
    window.sessionStorage.setItem(STAYS_SSO_SESSION_KEY, userId);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

const STYLE_OPTIONS: ReadonlyArray<{ value: StayPropertyType; label: string }> = [
  { value: "any", label: "All stays" },
  { value: "apartment_villa", label: "Villas & Apts" },
  { value: "hotel", label: "Hotels" },
  { value: "boutique", label: "Boutique" },
  { value: "hostel", label: "Hostels" },
];

function useWhitelabelSsoHandoff(tripSlug: string) {
  const { currentUser, getWhitelabelSsoUrl } = useFacieStore();
  const [ssoSynced, setSsoSynced] = useState(false);
  const [ssoPending, setSsoPending] = useState(false);
  const ssoRedirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSsoSynced(readSsoSessionFlag(currentUser.userId));
  }, [currentUser.userId]);

  useEffect(() => {
    return () => {
      if (ssoRedirectTimerRef.current !== null) {
        window.clearTimeout(ssoRedirectTimerRef.current);
      }
    };
  }, []);

  const openWithSso = async (fallbackHref?: string) => {
    if (ssoPending) return;
    setSsoPending(true);
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    const safeClientFallback = sanitizeClientGoFallbackPath(fallbackHref);
    const absoluteFallbackUrl = safeClientFallback.startsWith("/api/go/")
      ? `${window.location.origin}${safeClientFallback}`
      : safeClientFallback;
    try {
      const res = await getWhitelabelSsoUrl(tripSlug, safeClientFallback);
      const targetUrl =
        res.url.startsWith("https://") || res.url.startsWith("/api/go/")
          ? res.url
          : absoluteFallbackUrl;
      if (res.sso) {
        writeSsoSessionFlag(currentUser.userId);
        setSsoSynced(true);
      }
      if (!popup || popup.closed) {
        window.location.assign(targetUrl);
        return;
      }
      popup.location.replace(targetUrl);
      if (res.sso && safeClientFallback.startsWith("/api/go/")) {
        if (ssoRedirectTimerRef.current !== null) {
          window.clearTimeout(ssoRedirectTimerRef.current);
        }
        ssoRedirectTimerRef.current = window.setTimeout(() => {
          ssoRedirectTimerRef.current = null;
          try {
            if (!popup.closed) popup.location.replace(absoluteFallbackUrl);
          } catch {
            // Ignore cross-origin window closed/navigation restrictions
          }
        }, 2200);
      }
    } catch {
      if (popup && !popup.closed) {
        popup.location.replace(absoluteFallbackUrl);
      } else {
        window.location.assign(absoluteFallbackUrl);
      }
    } finally {
      setSsoPending(false);
    }
  };

  return { ssoSynced, ssoPending, openWithSso };
}

function StayResultsHeader({
  destination,
  isSandbox,
  ssoSynced,
  ssoPending,
  savedCount,
  hideSaved,
  onToggleHideSaved,
  onSyncSso,
}: {
  destination: string;
  isSandbox?: boolean;
  ssoSynced: boolean;
  ssoPending: boolean;
  savedCount: number;
  hideSaved: boolean;
  onToggleHideSaved: () => void;
  onSyncSso: () => void;
}) {
  const t = useTranslations("bookings");
  const ssoLabel = ssoPending
    ? t("signingIn")
    : ssoSynced
      ? t("memberRatesActive")
      : t("signInMemberRates");

  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="font-display text-sm font-bold text-on-surface">
          {t("staysIn", { destination })}
        </h3>
        {isSandbox ? (
          <span className="text-[11px] text-on-surface-variant">{t("previewRates")}</span>
        ) : (
          <button
            type="button"
            disabled={ssoPending}
            onClick={onSyncSso}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary hover:underline disabled:opacity-55"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{ssoLabel}</span>
          </button>
        )}
      </div>

      {savedCount > 0 && (
        <button
          type="button"
          onClick={onToggleHideSaved}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-sandstone/75 text-[11px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
        >
          {hideSaved ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          <span>
            {hideSaved
              ? t("showSaved", { count: savedCount })
              : t("hideSaved", { count: savedCount })}
          </span>
        </button>
      )}
    </div>
  );
}

function LiveStayResultsList({
  trip,
  result,
  isSaved,
  onSave,
}: {
  trip: TripRoom;
  result: StaySearchResult;
  isSaved: (c: StayCandidate) => boolean;
  onSave: (c: StayCandidate) => void;
}) {
  const t = useTranslations("bookings");
  const { ssoSynced, ssoPending, openWithSso } = useWhitelabelSsoHandoff(trip.slug);
  const [hideSaved, setHideSaved] = useState(false);
  const [sortMode, setSortMode] = useState<StaySortMode>("fit");
  const [filters, setFilters] = useState<StayFilterState>(DEFAULT_STAY_FILTERS);
  const [showMap, setShowMap] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [hoveredCandidateId, setHoveredCandidateId] = useState<string | null>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const floorCap = trip.budgetRule.floorCapComputed || trip.budgetRule.targetRangeMax;
  const anchors = useMemo(
    () => resolveCityContextAnchors(trip, result.query.destination, result.candidates),
    [trip, result.query.destination, result.candidates]
  );
  const rankedAll = useMemo(
    () =>
      scoreAndFilterStayCandidates(result.candidates, {
        sortMode,
        filters,
        floorCapPerPerson: floorCap,
        anchors,
      }),
    [result.candidates, sortMode, filters, floorCap, anchors]
  );

  if (result.candidates.length === 0) return null;

  const savedCount = result.candidates.filter((c) => isSaved(c)).length;
  const visible = hideSaved ? rankedAll.filter((entry) => !isSaved(entry.candidate)) : rankedAll;
  const displayed = showAll ? visible : visible.slice(0, INITIAL_VISIBLE_STAYS);
  const hiddenMoreCount = Math.max(0, visible.length - displayed.length);

  const hasMapData =
    anchors.length > 0 ||
    rankedAll.some(
      (entry) =>
        typeof entry.candidate.latitude === "number" &&
        typeof entry.candidate.longitude === "number"
    );
  const hasDistanceData = rankedAll.some((entry) => typeof entry.distanceToCenterKm === "number");

  const handleSelectCandidate = (candidateId: string) => {
    setSelectedCandidateId(candidateId);
    const idx = visible.findIndex((entry) => entry.candidate.id === candidateId);
    if (idx >= INITIAL_VISIBLE_STAYS && !showAll) {
      setShowAll(true);
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = window.setTimeout(() => {
        scrollTimerRef.current = null;
        cardRefs.current.get(candidateId)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 60);
      return;
    }
    cardRefs.current.get(candidateId)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="flex flex-col gap-3">
      <StayResultsHeader
        destination={result.query.destination}
        isSandbox={result.isSandbox}
        ssoSynced={ssoSynced}
        ssoPending={ssoPending}
        savedCount={savedCount}
        hideSaved={hideSaved}
        onToggleHideSaved={() => setHideSaved((v) => !v)}
        onSyncSso={() => void openWithSso()}
      />

      <StaySearchFilters
        sortMode={sortMode}
        onSortChange={setSortMode}
        filters={filters}
        onFiltersChange={setFilters}
        totalCount={result.candidates.length}
        visibleCount={visible.length}
        showMap={showMap}
        onToggleMap={() => setShowMap((v) => !v)}
        hasMapData={hasMapData}
        hasDistanceData={hasDistanceData}
      />

      {visible.length === 0 ? (
        <div className="rounded-xl bg-surface-container-low/55 px-4 py-3 text-xs text-on-surface-variant flex items-center justify-between gap-2 flex-wrap">
          <span>
            {savedCount === result.candidates.length && hideSaved
              ? `All ${savedCount} stays are already in your shortlist.`
              : "No stays match your active filters."}
          </span>
          <button
            type="button"
            onClick={() => {
              setHideSaved(false);
              setFilters(DEFAULT_STAY_FILTERS);
            }}
            className="text-primary font-semibold hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {showMap && hasMapData && (
            <StayContextMap
              candidates={visible}
              anchors={anchors}
              selectedCandidateId={selectedCandidateId}
              hoveredCandidateId={hoveredCandidateId}
              onSelectCandidate={handleSelectCandidate}
              onHoverCandidate={setHoveredCandidateId}
            />
          )}

          <div className="flex flex-col gap-2.5">
            {displayed.map((entry) => (
              <StayCandidateCard
                key={entry.candidate.id}
                ranked={entry}
                saved={isSaved(entry.candidate)}
                selected={selectedCandidateId === entry.candidate.id}
                hovered={hoveredCandidateId === entry.candidate.id}
                cardRef={(el) => {
                  if (el) cardRefs.current.set(entry.candidate.id, el);
                  else cardRefs.current.delete(entry.candidate.id);
                }}
                onSelect={() => setSelectedCandidateId(entry.candidate.id)}
                onHover={(over) => setHoveredCandidateId(over ? entry.candidate.id : null)}
                ssoSynced={ssoSynced}
                ssoPending={ssoPending}
                onSave={onSave}
                onOpenWithSso={(fallbackHref) => void openWithSso(fallbackHref)}
              />
            ))}
          </div>

          {visible.length > INITIAL_VISIBLE_STAYS && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/60 transition-colors cursor-pointer"
              >
                <span>
                  {showAll
                    ? t("showFewerStays")
                    : t("showMoreStays", { count: hiddenMoreCount })}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-on-surface-variant transition-transform ${showAll ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BrandedPartnerStrip({ links }: { links: PartnerDeepLink[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {links.map((link) => {
        const style = getPartnerBrandStyle(link.partner);
        const href = link.goPath.startsWith("/api/go/")
          ? `${link.goPath}?src=search_drawer`
          : link.goPath;
        return (
          <a
            key={link.partner}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group p-2.5 rounded-xl bg-surface-container-low/60 hover:bg-surface-sandstone/75 ring-1 ring-border-stone/50 hover:ring-primary/35 flex flex-col gap-1.5 transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-6 h-6 rounded-lg ${style.badgeBg} ${style.badgeText} text-[11px] font-extrabold flex items-center justify-center shrink-0 shadow-2xs`}
                >
                  {style.monogram}
                </span>
                <span className="font-display text-xs font-bold text-on-surface truncate">
                  {link.partnerLabel}
                </span>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-on-surface-variant group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
            </div>
            <p className="text-[11px] text-on-surface-variant leading-snug line-clamp-1">
              {style.shortNote}
            </p>
          </a>
        );
      })}
    </div>
  );
}

function StaySearchStudioForm({
  destination,
  checkIn,
  checkOut,
  guests,
  rooms,
  propertyType,
  loading,
  onDestinationChange,
  onCheckInChange,
  onCheckOutChange,
  onGuestsChange,
  onRoomsChange,
  onPropertyTypeChange,
  onSubmit,
}: {
  destination: string;
  checkIn: string;
  checkOut: string;
  guests: string;
  rooms: string;
  propertyType: StayPropertyType;
  loading: boolean;
  onDestinationChange: (v: string) => void;
  onCheckInChange: (v: string) => void;
  onCheckOutChange: (v: string) => void;
  onGuestsChange: (v: string) => void;
  onRoomsChange: (v: string) => void;
  onPropertyTypeChange: (v: StayPropertyType) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  const t = useTranslations("bookings");
  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-3 pt-3 border-t border-border-stone/45"
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-[1.5fr_1.15fr_1.15fr_0.75fr_0.75fr] gap-2.5">
        <div className="col-span-2 sm:col-span-4 lg:col-span-1 relative">
          <label className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
            {t("where")}
          </label>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => onDestinationChange(e.target.value)}
              placeholder="City or neighborhood"
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
            />
          </div>
        </div>

        <div className="col-span-1 sm:col-span-2 lg:col-span-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
            Check-in
          </label>
          <input
            type="date"
            value={checkIn}
            onChange={(e) => onCheckInChange(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
          />
        </div>

        <div className="col-span-1 sm:col-span-2 lg:col-span-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
            Check-out
          </label>
          <input
            type="date"
            value={checkOut}
            onChange={(e) => onCheckOutChange(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
          />
        </div>

        <div className="col-span-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
            Guests
          </label>
          <div className="relative">
            <Users className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="number"
              min={1}
              max={30}
              value={guests}
              onChange={(e) => onGuestsChange(e.target.value)}
              className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-xs font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
            />
          </div>
        </div>

        <div className="col-span-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
            Rooms
          </label>
          <div className="relative">
            <BedDouble className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="number"
              min={1}
              max={Math.min(10, Math.max(1, Number(guests) || 1))}
              value={rooms}
              onChange={(e) => onRoomsChange(e.target.value)}
              className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-xs font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2.5 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Stay style">
          {STYLE_OPTIONS.map((opt) => {
            const active = propertyType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onPropertyTypeChange(opt.value)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-on-surface text-surface-container-lowest"
                    : "bg-surface-sandstone/70 text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors shrink-0 disabled:opacity-50 shadow-2xs"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          <span>{loading ? t("checkingRates") : t("updateSearch")}</span>
        </button>
      </div>
    </form>
  );
}

function StaySearchSummaryBar({
  destination,
  dateSummary,
  guestCount,
  roomCount,
  styleLabel,
  showStyle,
  editFormOpen,
  onToggleEdit,
  onOpenPasteLink,
  onClose,
}: {
  destination: string;
  dateSummary: string;
  guestCount: number;
  roomCount: number;
  styleLabel: string;
  showStyle: boolean;
  editFormOpen: boolean;
  onToggleEdit: () => void;
  onOpenPasteLink?: () => void;
  onClose?: () => void;
}) {
  const t = useTranslations("bookings");
  const tCommon = useTranslations("common");
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2 flex-wrap min-w-0 text-xs">
        <span className="inline-flex items-center gap-1.5 font-display font-bold text-on-surface">
          <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
          {destination}
        </span>
        <span className="text-border-stone">·</span>
        <span className="text-on-surface-variant tabular-nums">{dateSummary}</span>
        <span className="text-border-stone">·</span>
        <span className="text-on-surface-variant tabular-nums">
          {guestCount} {guestCount === 1 ? "guest" : "guests"}, {roomCount}{" "}
          {roomCount === 1 ? "room" : "rooms"}
        </span>
        {showStyle && (
          <>
            <span className="text-border-stone">·</span>
            <span className="font-semibold text-on-surface">{styleLabel}</span>
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onOpenPasteLink && (
          <button
            type="button"
            onClick={onOpenPasteLink}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/70 text-[11px] font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/60 transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            <span>{t("pasteLink")}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleEdit}
          aria-expanded={editFormOpen}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
            editFormOpen
              ? "bg-on-surface text-surface-container-lowest"
              : "bg-surface-sandstone/75 text-on-surface hover:bg-surface-sandstone"
          }`}
        >
          <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
          <span>{editFormOpen ? tCommon("done") : t("editSearch")}</span>
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide stay finder"
            className="p-1.5 rounded-lg bg-surface-sandstone/75 text-on-surface-variant hover:text-on-surface transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function buildSaveStayInput(
  c: StayCandidate,
  fallbackCheckIn: string,
  fallbackCheckOut: string,
  result: StaySearchResult | null
): StayOptionInput {
  return {
    category: "accommodation",
    title: c.title,
    provider: c.compareLinks?.[0]?.partnerLabel || "Booking.com",
    status: "proposed",
    startDateIso: result?.query.checkIn || fallbackCheckIn || undefined,
    endDateIso: result?.query.checkOut || fallbackCheckOut || undefined,
    locationLabel: c.locationLabel,
    totalCost: c.totalCost,
    currency: c.currency,
    nights: c.nights,
    guestCapacity: c.guestCapacity,
    propertyType: c.propertyType,
    rating: c.rating,
    reviewCount: c.reviewCount,
    imageUrl: c.imageUrl,
    amenities: c.amenities,
    freeCancellationUntilIso: c.freeCancellationUntil,
    affiliateDealId: c.dealId,
    externalUrl: c.externalUrl,
    sourceType: "manual_search",
  };
}

function resolvePartnerStripLinks(
  result: StaySearchResult | null,
  params: {
    destination: string;
    checkIn?: string;
    checkOut?: string;
    guests: number;
    rooms: number;
    currency: string;
    propertyType: StayPropertyType;
    tripSlug: string;
    language?: "en" | "uk";
  }
): PartnerDeepLink[] {
  if (result?.partnerLinks?.length) return result.partnerLinks;
  const raw = buildMultiPartnerStayLinks(
    {
      destination: params.destination,
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      guests: params.guests,
      rooms: params.rooms,
      currency: params.currency,
      propertyType: params.propertyType,
      language: params.language,
    },
    {},
    params.tripSlug
  );
  return raw.map((l) => ({ ...l, dealId: `instant_${l.partner}`, goPath: l.targetUrl }));
}

function toPartnerLanguage(locale: string): "en" | "uk" {
  return locale === "uk" ? "uk" : "en";
}

function clampGuestAndRoomCounts(
  guests: string,
  rooms: string,
  defaultGuests: number,
  defaultRooms?: number
): { safeGuestCount: number; safeRoomCount: number } {
  const safeGuestCount = Math.max(1, Number(guests) || defaultGuests);
  const safeRoomCount = Math.max(
    1,
    Math.min(10, safeGuestCount, Number(rooms) || defaultRooms || 1)
  );
  return { safeGuestCount, safeRoomCount };
}

function isCandidateSaved(c: StayCandidate, existingBookings: TripBooking[]): boolean {
  const lowerTitle = c.title.trim().toLowerCase();
  return existingBookings.some(
    (b) =>
      b.status !== "cancelled" &&
      ((c.dealId && b.affiliateDealId === c.dealId) ||
        b.title.trim().toLowerCase() === lowerTitle)
  );
}

interface StaySearchStudioProps {
  trip: TripRoom;
  existingBookings: TripBooking[];
  initialResult?: StaySearchResult | null;
  onResultChange?: (result: StaySearchResult) => void;
  onSearch: (params: {
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    propertyType?: StayPropertyType;
  }) => Promise<{ result?: StaySearchResult; error?: string }>;
  onSaveCandidate: (input: StayOptionInput) => void;
  onOpenPasteLink?: () => void;
  onClose?: () => void;
}

export function StaySearchStudio({
  trip,
  existingBookings,
  initialResult = null,
  onResultChange,
  onSearch,
  onSaveCandidate,
  onOpenPasteLink,
  onClose,
}: StaySearchStudioProps) {
  const t = useTranslations("bookings");
  const partnerLang = toPartnerLanguage(useLocale());
  const defaults = deriveDefaultStaySearchParams(trip);
  const [destination, setDestination] = useState(defaults.destination);
  const [checkIn, setCheckIn] = useState(defaults.checkIn || "");
  const [checkOut, setCheckOut] = useState(defaults.checkOut || "");
  const [guests, setGuests] = useState(String(defaults.guests));
  const [rooms, setRooms] = useState(String(defaults.rooms ?? 1));
  const [propertyType, setPropertyType] = useState<StayPropertyType>("any");
  const [editFormOpen, setEditFormOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StaySearchResult | null>(initialResult);
  const onSearchRef = useRef(onSearch);
  const onResultChangeRef = useRef(onResultChange);
  const autoFetchedSlugRef = useRef<string | null>(initialResult ? trip.slug : null);

  useEffect(() => {
    onSearchRef.current = onSearch;
    onResultChangeRef.current = onResultChange;
  }, [onSearch, onResultChange]);

  useEffect(() => {
    if (autoFetchedSlugRef.current === trip.slug) return;
    autoFetchedSlugRef.current = trip.slug;
    let cancelled = false;
    setLoading(true);
    void onSearchRef
      .current({
        destination: defaults.destination,
        checkIn: defaults.checkIn,
        checkOut: defaults.checkOut,
        guests: defaults.guests,
        rooms: defaults.rooms,
        propertyType: "any",
      })
      .then((res) => {
        if (!cancelled && res.result) {
          setResult(res.result);
          onResultChangeRef.current?.(res.result);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    trip.slug,
    defaults.destination,
    defaults.checkIn,
    defaults.checkOut,
    defaults.guests,
    defaults.rooms,
  ]);

  const { safeGuestCount, safeRoomCount } = clampGuestAndRoomCounts(
    guests,
    rooms,
    defaults.guests,
    defaults.rooms
  );
  const styleLabel = STYLE_OPTIONS.find((o) => o.value === propertyType)?.label ?? "All stays";

  const instantPartnerLinks = useMemo<PartnerDeepLink[]>(
    () =>
      resolvePartnerStripLinks(result, {
        destination: destination.trim() || defaults.destination,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        guests: safeGuestCount,
        rooms: safeRoomCount,
        currency: trip.currency,
        propertyType,
        tripSlug: trip.slug,
        language: partnerLang,
      }),
    [
      result,
      destination,
      checkIn,
      checkOut,
      safeGuestCount,
      safeRoomCount,
      propertyType,
      trip.currency,
      trip.slug,
      partnerLang,
      defaults.destination,
    ]
  );

  const isSaved = (c: StayCandidate) => isCandidateSaved(c, existingBookings);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await onSearch({
        destination: destination.trim(),
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        guests: safeGuestCount,
        rooms: safeRoomCount,
        propertyType,
      });
      if (res.error) setError(res.error);
      if (res.result) {
        setResult(res.result);
        onResultChangeRef.current?.(res.result);
        setEditFormOpen(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = (c: StayCandidate) =>
    onSaveCandidate(buildSaveStayInput(c, checkIn, checkOut, result));

  const dateSummary = checkIn && checkOut ? `${checkIn} → ${checkOut}` : trip.dateRangeLabel;

  return (
    <section
      aria-label="Explore stays"
      className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/65 shadow-xs p-4 sm:p-5 flex flex-col gap-3.5"
    >
      <StaySearchSummaryBar
        destination={destination || trip.locationSummary}
        dateSummary={dateSummary}
        guestCount={safeGuestCount}
        roomCount={safeRoomCount}
        styleLabel={styleLabel}
        showStyle={propertyType !== "any"}
        editFormOpen={editFormOpen}
        onToggleEdit={() => setEditFormOpen((v) => !v)}
        onOpenPasteLink={onOpenPasteLink}
        onClose={onClose}
      />

      {editFormOpen && (
        <StaySearchStudioForm
          destination={destination}
          checkIn={checkIn}
          checkOut={checkOut}
          guests={guests}
          rooms={rooms}
          propertyType={propertyType}
          loading={loading}
          onDestinationChange={setDestination}
          onCheckInChange={setCheckIn}
          onCheckOutChange={setCheckOut}
          onGuestsChange={setGuests}
          onRoomsChange={setRooms}
          onPropertyTypeChange={setPropertyType}
          onSubmit={handleSubmit}
        />
      )}

      {error && (
        <p className="text-xs text-error bg-error-container/50 rounded-xl px-3 py-2">{error}</p>
      )}

      {loading && !result && (
        <div className="flex items-center justify-center gap-2 py-8 text-xs text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
          <span>Finding stays in {destination || trip.locationSummary}...</span>
        </div>
      )}

      {result && result.candidates.length > 0 && (
        <LiveStayResultsList
          trip={trip}
          result={result}
          isSaved={isSaved}
          onSave={handleSave}
        />
      )}

      <div className="flex flex-col gap-2 pt-3 border-t border-border-stone/45">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            {t("searchPartnersDirect")}
          </span>
          <span className="text-[10px] text-on-surface-variant">{t("datesGuestsPrefilled")}</span>
        </div>
        <BrandedPartnerStrip links={instantPartnerLinks} />
      </div>
    </section>
  );
}
