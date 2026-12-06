"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Link2,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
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
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking, TripRoom } from "@/lib/types";

interface StaySearchDrawerProps {
  open: boolean;
  trip: TripRoom;
  existingBookings: TripBooking[];
  onClose: () => void;
  onSearch: (params: {
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    propertyType?: StayPropertyType;
  }) => Promise<{ result?: StaySearchResult; error?: string }>;
  onSaveCandidate: (input: StayOptionInput) => void;
  onOpenCustomLink: () => void;
}

function fitChipClass(status: StayCandidate["fitStatus"]): string {
  if (status === "fits") return "bg-secondary-container text-on-secondary-container";
  if (status === "close") return "bg-surface-sandstone text-on-surface";
  return "bg-warning-ochre/15 text-warning-ochre";
}

function StaySearchForm({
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
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
      <div className="lg:col-span-2">
        <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
          Destination / Area
        </label>
        <input
          type="text"
          required
          value={destination}
          onChange={(e) => onDestinationChange(e.target.value)}
          placeholder="e.g. Old Town Prague"
          className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs text-on-surface focus:outline-none focus:border-primary"
        />
      </div>
      <div>
        <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
          Check-in
        </label>
        <input
          type="date"
          value={checkIn}
          onChange={(e) => onCheckInChange(e.target.value)}
          className="w-full px-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs text-on-surface focus:outline-none focus:border-primary"
        />
      </div>
      <div>
        <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
          Check-out
        </label>
        <input
          type="date"
          value={checkOut}
          onChange={(e) => onCheckOutChange(e.target.value)}
          className="w-full px-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs text-on-surface focus:outline-none focus:border-primary"
        />
      </div>
      <div>
        <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">
          Guests &amp; Style
        </label>
        <div className="flex gap-1.5">
          <input
            type="number"
            min={1}
            max={30}
            aria-label="Number of guests"
            value={guests}
            onChange={(e) => onGuestsChange(e.target.value)}
            className="w-16 px-2.5 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs text-on-surface tabular-nums"
          />
          <select
            aria-label="Property style"
            value={propertyType}
            onChange={(e) => onPropertyTypeChange(e.target.value as StayPropertyType)}
            className="flex-1 min-w-0 px-2 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-xs text-on-surface"
          >
            <option value="any">Any stay</option>
            <option value="apartment_villa">Villa / Apt</option>
            <option value="hotel">Hotel</option>
            <option value="boutique">Boutique</option>
            <option value="hostel">Hostel</option>
          </select>
        </div>
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Search className="w-3.5 h-3.5" />
          )}
          <span>{loading ? "Searching..." : "Search Stays"}</span>
        </button>
      </div>
    </form>
  );
}

function LiveCandidatesGrid({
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
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-on-surface">
          Live stay options ({result.candidates.length})
        </h3>
        <span className="text-[11px] text-on-surface-variant">
          {result.nights} nights · {result.query.guests} travelers
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {result.candidates.map((c) => {
          const saved = isSaved(c);
          return (
            <div
              key={c.id}
              className="rounded-xl bg-surface-sandstone/40 border border-border-stone/50 p-3.5 flex flex-col justify-between gap-3"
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
                      <ShieldCheck className="w-3 h-3" /> Free cancel until{" "}
                      {c.freeCancellationUntil}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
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
                      <span>Saved to Shortlist</span>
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

function PartnerLinksGrid({
  partnerLinks,
  onOpenCustomLink,
}: {
  partnerLinks: PartnerDeepLink[];
  onOpenCustomLink: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-display text-sm font-bold text-on-surface">
          Compare directly on affiliate partners
        </h3>
        <button
          type="button"
          onClick={onOpenCustomLink}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Paste Airbnb or listing URL</span>
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {partnerLinks.map((link) => (
          <a
            key={link.dealId}
            href={
              link.goPath.startsWith("/api/go/")
                ? `${link.goPath}?src=search_drawer`
                : link.goPath
            }
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-xl bg-surface-sandstone/45 hover:bg-secondary-container/40 border border-border-stone/50 flex flex-col justify-between gap-2 transition-colors group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs font-bold text-on-surface">
                {link.partnerLabel}
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-on-surface-variant group-hover:text-primary" />
            </div>
            <p className="text-[11px] text-on-surface-variant leading-snug">{link.tagline}</p>
          </a>
        ))}
      </div>
      <p className="text-[11px] text-on-surface-variant">
        Partner links open with your dates &amp; crew size prefilled and support Facie at no extra
        cost. Save any listing you like to the shortlist below so the group can review and vote.
      </p>
    </div>
  );
}

export function StaySearchDrawer({
  open,
  trip,
  existingBookings,
  onClose,
  onSearch,
  onSaveCandidate,
  onOpenCustomLink,
}: StaySearchDrawerProps) {
  const defaults = deriveDefaultStaySearchParams(trip);
  const [destination, setDestination] = useState(defaults.destination);
  const [checkIn, setCheckIn] = useState(defaults.checkIn || "");
  const [checkOut, setCheckOut] = useState(defaults.checkOut || "");
  const [guests, setGuests] = useState(String(defaults.guests));
  const [propertyType, setPropertyType] = useState<StayPropertyType>("any");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StaySearchResult | null>(null);

  useEffect(() => {
    setDestination(defaults.destination);
    setCheckIn(defaults.checkIn || "");
    setCheckOut(defaults.checkOut || "");
    setGuests(String(defaults.guests));
    setPropertyType("any");
    setError(null);
    setResult(null);
  }, [trip.slug, defaults.destination, defaults.checkIn, defaults.checkOut, defaults.guests]);

  if (!open) return null;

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
      aria-label="Search stays across partners"
      className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-sm p-5 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-secondary">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multi-Partner Stay Finder</span>
          </div>
          <h2 className="font-display text-lg font-bold text-on-surface mt-0.5">
            Find places to stay for your crew
          </h2>
          <p className="text-xs text-on-surface-variant">
            Prefilled from your trip dates, crew size, and anonymized group budget ceiling.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close stay finder"
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <StaySearchForm
        destination={destination}
        checkIn={checkIn}
        checkOut={checkOut}
        guests={guests}
        propertyType={propertyType}
        loading={loading}
        onDestinationChange={setDestination}
        onCheckInChange={setCheckIn}
        onCheckOutChange={setCheckOut}
        onGuestsChange={setGuests}
        onPropertyTypeChange={setPropertyType}
        onSubmit={handleSubmit}
      />

      {error && (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      )}

      {result && (
        <div className="flex flex-col gap-4 pt-2 border-t border-border-stone/50">
          <LiveCandidatesGrid result={result} isSaved={isSaved} onSave={handleSave} />
          <PartnerLinksGrid
            partnerLinks={result.partnerLinks}
            onOpenCustomLink={onOpenCustomLink}
          />
        </div>
      )}
    </section>
  );
}
