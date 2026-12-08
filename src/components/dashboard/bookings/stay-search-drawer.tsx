"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import {
  formatCompactCurrency,
  getPartnerBrandStyle,
  getStayFitBadgeClass,
} from "@/components/dashboard/bookings/booking-ui-tokens";
import { buildMultiPartnerStayLinks } from "@/lib/affiliate/deeplinks";
import type {
  PartnerDeepLink,
  StayCandidate,
  StayPropertyType,
  StaySearchResult,
} from "@/lib/affiliate/types";
import {
  deriveDefaultStaySearchParams,
  type StayOptionInput,
} from "@/lib/stay-shortlist";
import { sanitizeClientGoFallbackPath } from "@/lib/convex-sync";
import { useFacieStore } from "@/lib/store";
import type { TripBooking, TripRoom } from "@/lib/types";

const STAYS_SSO_SESSION_KEY = "facie_stays_sso_ok_v1";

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

function SearchResultThumb({ candidate }: { candidate: StayCandidate }) {
  const [failed, setFailed] = useState(false);

  if (candidate.imageUrl && !failed) {
    return (
      <div className="relative w-full sm:w-24 h-28 sm:h-24 rounded-xl overflow-hidden shrink-0 bg-surface-sandstone">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={candidate.imageUrl}
          alt={candidate.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
        {typeof candidate.rating === "number" && (
          <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-surface-container-lowest/95 text-on-surface text-[10px] font-bold shadow-2xs tabular-nums">
            <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
            {candidate.rating.toFixed(1)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full sm:w-24 h-20 sm:h-24 rounded-xl bg-surface-sandstone/85 text-primary flex flex-col items-center justify-center gap-1 shrink-0">
      <Building2 className="w-5 h-5" />
      {typeof candidate.rating === "number" && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-surface-container-lowest text-on-surface text-[10px] font-bold tabular-nums">
          <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
          {candidate.rating.toFixed(1)}
        </span>
      )}
    </div>
  );
}

function LiveStayResultRow({
  candidate: c,
  saved,
  ssoSynced,
  ssoPending,
  onSave,
  onOpenWithSso,
}: {
  candidate: StayCandidate;
  saved: boolean;
  ssoSynced: boolean;
  ssoPending: boolean;
  onSave: (c: StayCandidate) => void;
  onOpenWithSso: (fallbackHref: string) => void;
}) {
  const links = c.compareLinks?.length
    ? c.compareLinks
    : [{ partner: c.provider, partnerLabel: "Booking.com", dealId: c.dealId, goPath: c.goPath }];

  return (
    <div
      className={`rounded-xl p-3 flex flex-col sm:flex-row gap-3 transition-colors ${
        saved
          ? "bg-surface-container-low/45 ring-1 ring-border-stone/45"
          : "bg-surface-container-low/75 ring-1 ring-border-stone/60 hover:ring-border-stone"
      }`}
    >
      <SearchResultThumb candidate={c} />

      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-display text-sm font-bold text-on-surface leading-snug">
              {c.title}
            </h4>
            <p className="text-[11px] text-on-surface-variant truncate mt-0.5">
              {c.propertyType} · {c.locationLabel}
            </p>
            <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStayFitBadgeClass(c.fitStatus)}`}
              >
                {c.fitLabel}
              </span>
              {c.freeCancellationUntil && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-secondary">
                  <ShieldCheck className="w-3 h-3" /> Free cancel
                </span>
              )}
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
            <div className="sm:text-right tabular-nums">
              <div className="text-sm font-bold text-on-surface">
                {formatCompactCurrency(c.perPersonTotal, c.currency)}
                <span className="text-[10px] font-medium text-on-surface-variant">/pp</span>
              </div>
              <div className="text-[10px] text-on-surface-variant">
                {formatCompactCurrency(c.totalCost, c.currency)} total
              </div>
            </div>
            <button
              type="button"
              disabled={saved}
              onClick={() => onSave(c)}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                saved
                  ? "bg-secondary-container/65 text-on-secondary-container cursor-default"
                  : "bg-primary text-white hover:bg-on-primary-fixed-variant shadow-2xs"
              }`}
            >
              {saved ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  <span>In Shortlist</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-border-stone/35">
          <span className="text-[10px] text-on-surface-variant">Check live dates:</span>
          {links.map((l) => {
            const href = `${l.goPath}?src=search_drawer`;
            const needsSso = l.partner === "liteapi" && !ssoSynced;
            const dot = (
              <span
                className={`w-1.5 h-1.5 rounded-full ${getPartnerBrandStyle(l.partner).dotBg}`}
              />
            );
            const label = <span>{l.partnerLabel.replace(".com", "")}</span>;
            const icon = <ExternalLink className="w-2.5 h-2.5 text-on-surface-variant" />;
            const pillClass =
              "inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-lowest ring-1 ring-border-stone/70 text-[10px] font-semibold text-on-surface hover:bg-surface-sandstone/70 transition-colors disabled:opacity-55";

            if (needsSso) {
              return (
                <button
                  key={l.dealId}
                  type="button"
                  disabled={ssoPending}
                  onClick={() => onOpenWithSso(href)}
                  className={pillClass}
                >
                  {dot}
                  {label}
                  {icon}
                </button>
              );
            }

            return (
              <a
                key={l.dealId}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={pillClass}
              >
                {dot}
                {label}
                {icon}
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function LiveStayResultsList({
  tripSlug,
  result,
  isSaved,
  onSave,
}: {
  tripSlug: string;
  result: StaySearchResult;
  isSaved: (c: StayCandidate) => boolean;
  onSave: (c: StayCandidate) => void;
}) {
  const { currentUser, getWhitelabelSsoUrl } = useFacieStore();
  const [hideSaved, setHideSaved] = useState(false);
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

  if (result.candidates.length === 0) return null;

  const savedCount = result.candidates.filter((c) => isSaved(c)).length;
  const visible = hideSaved ? result.candidates.filter((c) => !isSaved(c)) : result.candidates;

  const handleOpenWithSso = async (fallbackHref?: string) => {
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
      if (popup && !popup.closed) {
        popup.location.replace(targetUrl);
        if (res.sso && safeClientFallback.startsWith("/api/go/")) {
          if (ssoRedirectTimerRef.current !== null) {
            window.clearTimeout(ssoRedirectTimerRef.current);
          }
          ssoRedirectTimerRef.current = window.setTimeout(() => {
            ssoRedirectTimerRef.current = null;
            try {
              if (!popup.closed) {
                popup.location.replace(absoluteFallbackUrl);
              }
            } catch {
              // Ignore cross-origin window closed/navigation restrictions
            }
          }, 2200);
        }
      } else {
        window.location.assign(targetUrl);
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

  return (
    <div className="flex flex-col gap-2.5 pt-3 border-t border-border-stone/45">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-display text-sm font-bold text-on-surface">
            Suggested stays in {result.query.destination} ({result.candidates.length})
          </h3>
          <span className="text-[11px] text-on-surface-variant">
            {result.nights}n · {result.query.guests} guests
          </span>
        </div>

        {savedCount > 0 && (
          <button
            type="button"
            onClick={() => setHideSaved((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-sandstone/75 text-[11px] font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
          >
            {hideSaved ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            <span>{hideSaved ? `Show saved (${savedCount})` : `Hide saved (${savedCount})`}</span>
          </button>
        )}
      </div>

      {!result.isSandbox && (
        <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-surface-sandstone/55 px-3 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-on-surface font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
            {ssoSynced
              ? "Signed in to Facie Stays (member CUG rates active)"
              : "Member CUG rates available on Facie Stays"}
          </span>
          <button
            type="button"
            disabled={ssoPending}
            onClick={() => void handleOpenWithSso()}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline disabled:opacity-55 shrink-0"
          >
            <span>{ssoPending ? "Signing in..." : ssoSynced ? "Re-sync SSO" : "Sign in to Facie Stays"}</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {result.isSandbox && (
        <p className="text-[11px] text-on-surface-variant bg-surface-sandstone/60 rounded-lg px-3 py-1.5">
          Preview prices from LiteAPI sandbox — check live room availability across Booking.com,
          Expedia, or Agoda before booking.
        </p>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl bg-surface-container-low/55 px-4 py-3 text-xs text-on-surface-variant flex items-center justify-between gap-2 flex-wrap">
          <span>All {savedCount} suggested stays are already in your shortlist.</span>
          <button
            type="button"
            onClick={() => setHideSaved(false)}
            className="text-primary font-semibold hover:underline"
          >
            Show all
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {visible.map((c) => (
            <LiveStayResultRow
              key={c.id}
              candidate={c}
              saved={isSaved(c)}
              ssoSynced={ssoSynced}
              ssoPending={ssoPending}
              onSave={onSave}
              onOpenWithSso={(fallbackHref) => void handleOpenWithSso(fallbackHref)}
            />
          ))}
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
  propertyType,
  loading,
  onDestinationChange,
  onCheckInChange,
  onCheckOutChange,
  onGuestsChange,
  onPropertyTypeChange,
  onSubmit,
}: {
  destination: string;
  checkIn: string;
  checkOut: string;
  guests: string;
  propertyType: StayPropertyType;
  loading: boolean;
  onDestinationChange: (v: string) => void;
  onCheckInChange: (v: string) => void;
  onCheckOutChange: (v: string) => void;
  onGuestsChange: (v: string) => void;
  onPropertyTypeChange: (v: StayPropertyType) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-4 relative">
          <label className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
            Where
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

        <div className="sm:col-span-3">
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

        <div className="sm:col-span-3">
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

        <div className="sm:col-span-2">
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
          <span>{loading ? "Checking rates..." : "Search stays"}</span>
        </button>
      </div>
    </form>
  );
}

interface StaySearchStudioProps {
  trip: TripRoom;
  existingBookings: TripBooking[];
  onSearch: (params: {
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    propertyType?: StayPropertyType;
  }) => Promise<{ result?: StaySearchResult; error?: string }>;
  onSaveCandidate: (input: StayOptionInput) => void;
  onClose?: () => void;
}

export function StaySearchStudio({
  trip,
  existingBookings,
  onSearch,
  onSaveCandidate,
  onClose,
}: StaySearchStudioProps) {
  const defaults = deriveDefaultStaySearchParams(trip);
  const [destination, setDestination] = useState(defaults.destination);
  const [checkIn, setCheckIn] = useState(defaults.checkIn || "");
  const [checkOut, setCheckOut] = useState(defaults.checkOut || "");
  const [guests, setGuests] = useState(String(defaults.guests));
  const [propertyType, setPropertyType] = useState<StayPropertyType>("any");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StaySearchResult | null>(null);
  const onSearchRef = useRef(onSearch);
  const autoFetchedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    if (autoFetchedSlugRef.current === trip.slug) return;
    autoFetchedSlugRef.current = trip.slug;
    let cancelled = false;
    void onSearchRef
      .current({
        destination: defaults.destination,
        checkIn: defaults.checkIn,
        checkOut: defaults.checkOut,
        guests: defaults.guests,
        propertyType: "any",
      })
      .then((res) => {
        if (!cancelled && res.result) setResult(res.result);
      });
    return () => {
      cancelled = true;
    };
  }, [trip.slug, defaults.destination, defaults.checkIn, defaults.checkOut, defaults.guests]);

  const instantPartnerLinks = useMemo<PartnerDeepLink[]>(() => {
    if (result?.partnerLinks?.length) return result.partnerLinks;
    const raw = buildMultiPartnerStayLinks(
      {
        destination: destination.trim() || defaults.destination,
        checkIn: checkIn || undefined,
        checkOut: checkOut || undefined,
        guests: Math.max(1, Number(guests) || defaults.guests),
        currency: trip.currency,
        propertyType,
      },
      {},
      trip.slug
    );
    return raw.map((l) => ({ ...l, dealId: `instant_${l.partner}`, goPath: l.targetUrl }));
  }, [result, destination, checkIn, checkOut, guests, propertyType, trip.currency, trip.slug, defaults]);

  const isSaved = (c: StayCandidate) =>
    existingBookings.some(
      (b) =>
        b.status !== "cancelled" &&
        ((c.dealId && b.affiliateDealId === c.dealId) ||
          b.title.trim().toLowerCase() === c.title.trim().toLowerCase())
    );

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
        guests: Math.max(1, Number(guests) || defaults.guests),
        propertyType,
      });
      if (res.error) setError(res.error);
      if (res.result) setResult(res.result);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = (c: StayCandidate) => {
    onSaveCandidate({
      category: "accommodation",
      title: c.title,
      provider: c.compareLinks?.[0]?.partnerLabel || "Booking.com",
      status: "proposed",
      startDateIso: result?.query.checkIn || checkIn || undefined,
      endDateIso: result?.query.checkOut || checkOut || undefined,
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
    });
  };

  return (
    <section
      aria-label="Search stays"
      className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/65 shadow-xs p-4 sm:p-5 flex flex-col gap-3.5"
    >
      {onClose && (
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-border-stone/40">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-primary" />
            <h2 className="font-display text-sm font-bold text-on-surface">
              Find &amp; compare stays
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-sandstone/75 text-[11px] font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Hide finder</span>
          </button>
        </div>
      )}

      <StaySearchStudioForm
        destination={destination}
        checkIn={checkIn}
        checkOut={checkOut}
        guests={guests}
        propertyType={propertyType}
        loading={loading}
        onDestinationChange={(v) => {
          setDestination(v);
          setResult(null);
        }}
        onCheckInChange={(v) => {
          setCheckIn(v);
          setResult(null);
        }}
        onCheckOutChange={(v) => {
          setCheckOut(v);
          setResult(null);
        }}
        onGuestsChange={(v) => {
          setGuests(v);
          setResult(null);
        }}
        onPropertyTypeChange={(v) => {
          setPropertyType(v);
          setResult(null);
        }}
        onSubmit={handleSubmit}
      />

      {error && (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      )}

      {result && (
        <LiveStayResultsList
          tripSlug={trip.slug}
          result={result}
          isSaved={isSaved}
          onSave={handleSave}
        />
      )}

      <div className="flex flex-col gap-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-on-surface-variant">
            Browse prefilled results on trusted booking sites
          </span>
          {result && (
            <span className="text-[10px] font-semibold text-secondary">
              Tracked links updated
            </span>
          )}
        </div>
        <BrandedPartnerStrip links={instantPartnerLinks} />
      </div>
    </section>
  );
}
