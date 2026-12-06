"use client";

import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  ExternalLink,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import {
  getPartnerBrandStyle,
  getStayFitBadgeClass,
} from "@/components/dashboard/bookings/booking-ui-tokens";
import type { StayCandidate, StaySearchCardPayload } from "@/lib/affiliate/types";
import type { StayOptionInput } from "@/lib/stay-shortlist";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

function isSafeGoPath(path: unknown): path is string {
  return typeof path === "string" && path.startsWith("/api/go/");
}

function parseStaySearchPayload(raw: Record<string, unknown> | undefined): StaySearchCardPayload | null {
  if (!raw || typeof raw.destination !== "string") return null;
  const rawCandidates = Array.isArray(raw.candidates) ? (raw.candidates as StayCandidate[]) : [];
  const rawPartnerLinks = Array.isArray(raw.partnerLinks)
    ? (raw.partnerLinks as StaySearchCardPayload["partnerLinks"])
    : [];
  const candidates = rawCandidates.filter(
    (c) => c && typeof c.title === "string" && isSafeGoPath(c.goPath)
  );
  const partnerLinks = rawPartnerLinks.filter(
    (l) => l && typeof l.partnerLabel === "string" && isSafeGoPath(l.goPath)
  );
  if (candidates.length === 0 && partnerLinks.length === 0) return null;
  return {
    destination: raw.destination,
    checkIn: typeof raw.checkIn === "string" ? raw.checkIn : undefined,
    checkOut: typeof raw.checkOut === "string" ? raw.checkOut : undefined,
    guests: typeof raw.guests === "number" ? raw.guests : 2,
    nights: typeof raw.nights === "number" ? raw.nights : 4,
    currency: typeof raw.currency === "string" ? raw.currency : "EUR",
    sourceMode: raw.sourceMode === "live_api" ? "live_api" : "affiliate_deeplinks",
    isSandbox: raw.isSandbox === true,
    candidates,
    partnerLinks,
    checkedAt: typeof raw.checkedAt === "number" ? raw.checkedAt : 0,
  };
}

interface ChatStayResultsCardProps {
  tripSlug: string;
  rawPayload?: Record<string, unknown>;
  existingBookings: TripBooking[];
  onSaveCandidate: (input: StayOptionInput) => void;
}

export function ChatStayResultsCard({
  tripSlug,
  rawPayload,
  existingBookings,
  onSaveCandidate,
}: ChatStayResultsCardProps) {
  const payload = parseStaySearchPayload(rawPayload);
  if (!payload) return null;

  const isAlreadySaved = (c: StayCandidate) =>
    existingBookings.some(
      (b) =>
        b.status !== "cancelled" &&
        ((c.dealId && b.affiliateDealId === c.dealId) ||
          b.title.trim().toLowerCase() === c.title.trim().toLowerCase())
    );

  const handleSave = (c: StayCandidate) => {
    onSaveCandidate({
      category: "accommodation",
      title: c.title,
      provider: c.compareLinks?.[0]?.partnerLabel || "Booking.com",
      status: "proposed",
      startDateIso: payload.checkIn,
      endDateIso: payload.checkOut,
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
      sourceType: "ai_search",
    });
  };

  return (
    <div className="mt-2 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 p-3 flex flex-col gap-2.5 shadow-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="text-[11px] font-bold text-on-surface truncate">
            Stays in {payload.destination}
          </span>
        </div>
        <Link
          href={`/dashboard/rooms/${tripSlug}/bookings`}
          className="text-[10px] font-semibold text-primary hover:underline shrink-0"
        >
          Open Shortlist →
        </Link>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap text-[10px] text-on-surface-variant">
        {payload.checkIn && payload.checkOut && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {payload.checkIn} → {payload.checkOut} ({payload.nights}n)
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Users className="w-3 h-3" />
          {payload.guests} travelers
        </span>
      </div>

      {payload.candidates.length > 0 && (
        <div className="flex flex-col gap-2">
          {payload.isSandbox && (
            <p className="text-[10px] leading-snug text-on-surface-variant bg-surface-sandstone/55 rounded-lg px-2.5 py-1.5">
              Sandbox preview prices — check live dates on Booking, Expedia, or Agoda.
            </p>
          )}
          {payload.candidates.slice(0, 4).map((c) => {
            const saved = isAlreadySaved(c);
            return (
              <div
                key={c.id}
                className="rounded-lg bg-surface-sandstone/40 border border-border-stone/50 p-2.5 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-on-surface truncate">{c.title}</div>
                    <div className="text-[10px] text-on-surface-variant truncate">
                      {c.propertyType} · {c.locationLabel}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-xs font-bold text-primary">
                      {formatCurrencyExact(c.perPersonTotal, c.currency)}/pp
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      {formatCurrencyExact(c.totalCost, c.currency)} total
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStayFitBadgeClass(c.fitStatus)}`}
                  >
                    {c.fitLabel}
                  </span>
                  {typeof c.rating === "number" && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-surface-container-lowest text-[10px] font-semibold text-on-surface">
                      <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
                      {c.rating.toFixed(1)}
                    </span>
                  )}
                  {c.freeCancellationUntil && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-secondary font-medium">
                      <ShieldCheck className="w-3 h-3" /> Free cancel
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 pt-0.5">
                  <button
                    type="button"
                    disabled={saved}
                    onClick={() => handleSave(c)}
                    className={`w-full inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                      saved
                        ? "bg-secondary-container/70 text-on-secondary-container cursor-default"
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
                  <div className="flex items-center gap-1 flex-wrap">
                    {(c.compareLinks?.length
                      ? c.compareLinks.filter((l) => isSafeGoPath(l.goPath))
                      : [{ partner: c.provider, partnerLabel: "Booking", dealId: c.dealId, goPath: c.goPath }]
                    ).map((l) => (
                      <a
                        key={l.dealId}
                        href={`${l.goPath}?src=chat_card`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 py-0.5 px-2 rounded-md bg-surface-container-lowest ring-1 ring-border-stone/70 text-[10px] font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${getPartnerBrandStyle(l.partner).dotBg}`}
                        />
                        <span>{l.partnerLabel.replace(".com", "")}</span>
                        <ExternalLink className="w-2.5 h-2.5 text-on-surface-variant" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {payload.partnerLinks.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1 border-t border-border-stone/40">
          <div className="text-[10px] font-semibold text-on-surface-variant">
            Browse prefilled options:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {payload.partnerLinks.map((link) => (
              <a
                key={link.dealId}
                href={`${link.goPath}?src=chat_card`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-sandstone/75 hover:bg-secondary-container/60 text-[11px] font-semibold text-on-surface transition-colors"
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${getPartnerBrandStyle(link.partner).dotBg}`}
                />
                <span>{link.partnerLabel}</span>
                <ExternalLink className="w-2.5 h-2.5 text-on-surface-variant" />
              </a>
            ))}
          </div>
          <p className="text-[9px] text-on-surface-variant/85">
            Partner links may earn a small commission. Paste any Airbnb link in Bookings to compare
            &amp; vote.
          </p>
        </div>
      )}
    </div>
  );
}
