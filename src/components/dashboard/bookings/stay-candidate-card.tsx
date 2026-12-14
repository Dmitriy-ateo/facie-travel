"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  ChevronDown,
  Coffee,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import {
  formatCompactCurrency,
  getPartnerBrandStyle,
  getStayFitBadgeClass,
} from "@/components/dashboard/bookings/booking-ui-tokens";
import { useDismissibleMenu } from "@/components/dashboard/schedule/use-dismissible-menu";
import type { CandidateCompareLink, StayCandidate } from "@/lib/affiliate/types";
import {
  hasBreakfastIncluded,
  hasFreeCancellation,
  type RankedStayCandidate,
} from "@/lib/stay-decision";

function SearchResultThumb({ candidate }: { candidate: StayCandidate }) {
  const [failed, setFailed] = useState(false);

  if (candidate.imageUrl && !failed) {
    return (
      <div className="relative w-full sm:w-32 h-36 sm:h-28 rounded-xl overflow-hidden shrink-0 bg-surface-sandstone">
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
          <span className="absolute top-2 left-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-surface-container-lowest/95 text-on-surface text-[10px] font-bold shadow-2xs tabular-nums">
            <Star className="w-2.5 h-2.5 text-warning-ochre fill-warning-ochre" />
            {candidate.rating.toFixed(1)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full sm:w-32 h-24 sm:h-28 rounded-xl bg-surface-sandstone/85 text-primary flex flex-col items-center justify-center gap-1 shrink-0">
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

function StayBookMenu({
  links,
  ssoSynced,
  ssoPending,
  onOpenWithSso,
}: {
  links: CandidateCompareLink[];
  ssoSynced: boolean;
  ssoPending: boolean;
  onOpenWithSso: (fallbackHref: string) => void;
}) {
  const t = useTranslations("bookings");
  const { open, setOpen, containerRef } = useDismissibleMenu();

  if (links.length === 1) {
    const only = links[0];
    const href = `${only.goPath}?src=search_drawer`;
    if (only.partner === "liteapi" && !ssoSynced) {
      return (
        <button
          type="button"
          disabled={ssoPending}
          onClick={(e) => {
            e.stopPropagation();
            onOpenWithSso(href);
          }}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/75 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/70 transition-colors disabled:opacity-55 whitespace-nowrap"
        >
          <span>{t("bookAction")}</span>
          <ExternalLink className="w-3 h-3 text-on-surface-variant" aria-hidden="true" />
        </button>
      );
    }
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/75 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/70 transition-colors whitespace-nowrap"
      >
        <span>{t("bookAction")}</span>
        <ExternalLink className="w-3 h-3 text-on-surface-variant" aria-hidden="true" />
      </a>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/75 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/70 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>{t("bookAction")}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-on-surface-variant transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-lg p-1.5 z-30 flex flex-col gap-0.5 text-xs"
        >
          <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            {t("checkLiveRates")}
          </span>
          {links.map((l) => {
            const href = `${l.goPath}?src=search_drawer`;
            const needsSso = l.partner === "liteapi" && !ssoSynced;
            const dotBg = getPartnerBrandStyle(l.partner).dotBg;
            const isMemberRate = l.partner === "liteapi";
            const itemClass =
              "w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-sandstone/70 font-medium text-on-surface flex items-center justify-between gap-2 transition-colors disabled:opacity-55";

            if (needsSso) {
              return (
                <button
                  key={l.dealId}
                  type="button"
                  role="menuitem"
                  disabled={ssoPending}
                  onClick={() => {
                    setOpen(false);
                    onOpenWithSso(href);
                  }}
                  className={itemClass}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dotBg}`} />
                    <span className="truncate font-semibold">{l.partnerLabel}</span>
                  </span>
                  <ExternalLink className="w-3 h-3 text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              );
            }

            return (
              <a
                key={l.dealId}
                href={href}
                role="menuitem"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className={itemClass}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${dotBg}`} />
                  <span className={`truncate ${isMemberRate ? "font-semibold" : ""}`}>
                    {l.partnerLabel}
                  </span>
                </span>
                <ExternalLink className="w-3 h-3 text-on-surface-variant shrink-0" aria-hidden="true" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StayCandidateCard({
  ranked,
  saved,
  selected,
  hovered,
  ssoSynced,
  ssoPending,
  cardRef,
  onSelect,
  onHover,
  onSave,
  onOpenWithSso,
}: {
  ranked: RankedStayCandidate;
  saved: boolean;
  selected: boolean;
  hovered: boolean;
  ssoSynced: boolean;
  ssoPending: boolean;
  cardRef?: (el: HTMLDivElement | null) => void;
  onSelect?: () => void;
  onHover?: (over: boolean) => void;
  onSave: (c: StayCandidate) => void;
  onOpenWithSso: (fallbackHref: string) => void;
}) {
  const t = useTranslations("bookings");
  const { candidate: c, smartPick, distanceToCenterKm, headroom } = ranked;
  const breakfast = hasBreakfastIncluded(c);
  const links: CandidateCompareLink[] = c.compareLinks?.length
    ? c.compareLinks
    : [{ partner: c.provider, partnerLabel: "Booking.com", dealId: c.dealId, goPath: c.goPath }];

  return (
    <div
      ref={cardRef}
      onClick={onSelect}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className={`rounded-2xl p-3.5 flex flex-col sm:flex-row gap-3.5 transition-all cursor-pointer ${
        selected
          ? "bg-surface-container-lowest ring-2 ring-secondary shadow-sm"
          : hovered
            ? "bg-surface-container-lowest ring-1 ring-secondary/60 shadow-2xs"
            : saved
              ? "bg-surface-container-low/55 ring-1 ring-border-stone/50"
              : "bg-surface-container-lowest ring-1 ring-border-stone/60 hover:ring-border-stone"
      }`}
    >
      <SearchResultThumb candidate={c} />

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-display text-sm sm:text-[15px] font-bold text-on-surface leading-snug">
              {c.title}
            </h4>
            {smartPick && (
              <span className="inline-flex items-center gap-1 rounded-full bg-on-surface px-2 py-0.5 text-[10px] font-semibold text-surface-container-lowest shrink-0">
                <Sparkles className="h-2.5 w-2.5 text-[#f2c46d]" aria-hidden="true" />
                {smartPick}
              </span>
            )}
          </div>

          <p className="text-xs text-on-surface-variant truncate">
            {c.propertyType} · {c.locationLabel}
            {typeof distanceToCenterKm === "number" ? ` · ${distanceToCenterKm} km to center` : ""}
          </p>

          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStayFitBadgeClass(c.fitStatus)}`}
            >
              {headroom ? `${c.fitLabel} · ${headroom.label}` : c.fitLabel}
            </span>
            {hasFreeCancellation(c) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container/45 text-[11px] font-semibold text-secondary">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                {c.freeCancellationUntil ? `Free cancel until ${c.freeCancellationUntil}` : "Free cancel"}
              </span>
            )}
            {breakfast && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#f5efe3] px-2 py-0.5 text-[11px] font-semibold text-[#6b4f1d]">
                <Coffee className="h-3 w-3" aria-hidden="true" />
                Breakfast
              </span>
            )}
          </div>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-stone/40">
          <div className="sm:text-right tabular-nums">
            <div className="font-display text-base font-bold text-on-surface leading-tight">
              {formatCompactCurrency(c.perPersonTotal, c.currency)}
              <span className="text-[11px] font-medium text-on-surface-variant">/pp</span>
            </div>
            <div className="text-[11px] text-on-surface-variant">
              {formatCompactCurrency(c.totalCost, c.currency)} total
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={saved}
              onClick={(e) => {
                e.stopPropagation();
                onSave(c);
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                saved
                  ? "bg-secondary-container/65 text-on-secondary-container cursor-default"
                  : "bg-primary text-white hover:bg-on-primary-fixed-variant shadow-2xs cursor-pointer"
              }`}
            >
              {saved ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("shortlistedAction")}</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t("shortlistAction")}</span>
                </>
              )}
            </button>

            <StayBookMenu
              links={links}
              ssoSynced={ssoSynced}
              ssoPending={ssoPending}
              onOpenWithSso={onOpenWithSso}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
