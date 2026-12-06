"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { buildMultiPartnerStayLinks } from "@/lib/affiliate/deeplinks";
import type {
  AffiliatePartnerId,
  PartnerDeepLink,
  StayCandidate,
  StayPropertyType,
  StaySearchResult,
} from "@/lib/affiliate/types";
import {
  deriveDefaultStaySearchParams,
  type StayOptionInput,
} from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking, TripRoom } from "@/lib/types";

const STYLE_OPTIONS: ReadonlyArray<{ value: StayPropertyType; label: string }> = [
  { value: "any", label: "All stays" },
  { value: "apartment_villa", label: "Villas & Apts" },
  { value: "hotel", label: "Hotels" },
  { value: "boutique", label: "Boutique" },
  { value: "hostel", label: "Hostels" },
];

const PARTNER_STYLES: Record<
  string,
  { badgeBg: string; badgeText: string; monogram: string; shortNote: string }
> = {
  booking: {
    badgeBg: "bg-[#003B95]",
    badgeText: "text-white",
    monogram: "B.",
    shortNote: "Hotels, apartments & free cancel",
  },
  vrbo: {
    badgeBg: "bg-[#153E5C]",
    badgeText: "text-white",
    monogram: "V",
    shortNote: "Whole villas & group homes",
  },
  expedia: {
    badgeBg: "bg-[#1F2A56]",
    badgeText: "text-[#FFD140]",
    monogram: "E",
    shortNote: "Boutique stays & flexible rates",
  },
  agoda: {
    badgeBg: "bg-[#C9443A]",
    badgeText: "text-white",
    monogram: "A",
    shortNote: "Multi-room group deals",
  },
};

function getPartnerStyle(partner: AffiliatePartnerId) {
  return (
    PARTNER_STYLES[partner] ?? {
      badgeBg: "bg-primary",
      badgeText: "text-white",
      monogram: "S",
      shortNote: "Compare live rates",
    }
  );
}

function fitChipClass(status: StayCandidate["fitStatus"]): string {
  if (status === "fits") return "bg-secondary-container text-on-secondary-container";
  if (status === "close") return "bg-surface-sandstone text-on-surface";
  return "bg-warning-ochre/15 text-warning-ochre";
}

function LiveStayResultsGrid({
  result,
  isSaved,
  onSave,
}: {
  result: StaySearchResult;
  isSaved: (c: StayCandidate) => boolean;
  onSave: (c: StayCandidate) => void;
}) {
  if (result.candidates.length === 0) return null;
  return (
    <div className="flex flex-col gap-2.5 pt-3 border-t border-border-stone/45">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-on-surface">
          Live stays in {result.query.destination} ({result.candidates.length})
        </h3>
        <span className="text-[11px] text-on-surface-variant">
          {result.nights}n · {result.query.guests} guests
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {result.candidates.map((c) => {
          const saved = isSaved(c);
          return (
            <div
              key={c.id}
              className="rounded-xl bg-surface-container-low/65 ring-1 ring-border-stone/50 p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-display text-sm font-bold text-on-surface truncate">
                      {c.title}
                    </h4>
                    <p className="text-[11px] text-on-surface-variant truncate">
                      {c.propertyType} · {c.locationLabel}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-primary">
                      {formatCurrencyExact(c.perPersonTotal, c.currency)}/pp
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      {formatCurrencyExact(c.totalCost, c.currency)} total
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${fitChipClass(c.fitStatus)}`}
                  >
                    {c.fitLabel}
                  </span>
                  {typeof c.rating === "number" && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-surface-container-lowest text-[10px] font-semibold text-on-surface">
                      <Star className="w-3 h-3 text-warning-ochre fill-warning-ochre" />
                      {c.rating.toFixed(1)}
                    </span>
                  )}
                  {c.freeCancellationUntil && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-secondary">
                      <ShieldCheck className="w-3 h-3" /> Free cancel
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saved}
                  onClick={() => onSave(c)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    saved
                      ? "bg-secondary-container text-on-secondary-container cursor-default"
                      : "bg-primary text-white hover:bg-on-primary-fixed-variant"
                  }`}
                >
                  {saved ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>Save to Shortlist</span>
                    </>
                  )}
                </button>
                <a
                  href={`${c.goPath}?src=search_drawer`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-2 px-3 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone text-xs font-semibold text-on-surface hover:bg-surface-container-high"
                >
                  <span>View</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BrandedPartnerStrip({ links }: { links: PartnerDeepLink[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {links.map((link) => {
        const style = getPartnerStyle(link.partner);
        const href = link.goPath.startsWith("/api/go/")
          ? `${link.goPath}?src=search_drawer`
          : link.goPath;
        return (
          <a
            key={link.partner}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group p-3 rounded-xl bg-surface-container-low/60 hover:bg-surface-sandstone/75 ring-1 ring-border-stone/50 hover:ring-primary/35 flex flex-col gap-2 transition-all"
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
            <p className="text-[11px] text-on-surface-variant leading-snug line-clamp-2">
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
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none hidden sm:block" />
            <input
              type="date"
              value={checkIn}
              onChange={(e) => onCheckInChange(e.target.value)}
              className="w-full px-2.5 sm:pl-8 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface focus:outline-none focus:border-primary focus:bg-surface-container-lowest"
            />
          </div>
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
          <span>{loading ? "Checking rates..." : "Search live rates"}</span>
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
}

export function StaySearchStudio({
  trip,
  existingBookings,
  onSearch,
  onSaveCandidate,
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
  const autoFetchedSlugRef = useRef<string | null>(null);

  useEffect(() => {
    setDestination(defaults.destination);
    setCheckIn(defaults.checkIn || "");
    setCheckOut(defaults.checkOut || "");
    setGuests(String(defaults.guests));
    setPropertyType("any");
    setError(null);
    setResult(null);

    if (autoFetchedSlugRef.current === trip.slug) return;
    autoFetchedSlugRef.current = trip.slug;
    let cancelled = false;
    void onSearch({
      destination: defaults.destination,
      checkIn: defaults.checkIn,
      checkOut: defaults.checkOut,
      guests: defaults.guests,
      propertyType: "any",
    }).then((res) => {
      if (!cancelled && res.result) setResult(res.result);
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
    onSearch,
  ]);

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
      provider: c.providerLabel,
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

      {result && <LiveStayResultsGrid result={result} isSaved={isSaved} onSave={handleSave} />}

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
