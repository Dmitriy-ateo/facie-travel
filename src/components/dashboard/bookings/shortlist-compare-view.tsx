"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrendingDown,
} from "lucide-react";
import {
  formatCleanProviderLabel,
  formatCompactCurrency,
  getProviderCoverGradient,
  getStayFitBadgeClass,
} from "@/components/dashboard/bookings/booking-ui-tokens";
import { computeStayBudgetFit } from "@/lib/affiliate/deeplinks";
import type { ShortlistLeaderSummary, ShortlistSortMode } from "@/lib/stay-shortlist";
import type { TripBooking } from "@/lib/types";

function formatLeaderCopy(leaders: ShortlistLeaderSummary): {
  hasSoleLeader: boolean;
  headline: string;
  metric: string;
} {
  const hasSoleLeader = Boolean(leaders.soleLeaderId && leaders.topVotedStay);
  if (hasSoleLeader) {
    const votes = leaders.topVoteScore;
    return {
      hasSoleLeader: true,
      headline: leaders.topVotedStay!.title,
      metric: `+${votes} ${votes === 1 ? "vote" : "votes"}`,
    };
  }
  if (leaders.topVoteScore <= 0) {
    return { hasSoleLeader: false, headline: "No votes yet", metric: "0 votes" };
  }
  return {
    hasSoleLeader: false,
    headline: `${leaders.tiedAtTopCount} options tied — vote to decide`,
    metric: `Tied (+${leaders.topVoteScore})`,
  };
}

export function ShortlistHighlightsStrip({
  shortlist,
  leaders,
  currency,
  activeSort,
  onSelectSort,
}: {
  shortlist: TripBooking[];
  leaders: ShortlistLeaderSummary;
  currency: string;
  activeSort: ShortlistSortMode;
  onSelectSort: (mode: ShortlistSortMode) => void;
}) {
  if (shortlist.length < 2) return null;

  const { hasSoleLeader, headline: leaderHeadline, metric: leaderMetric } =
    formatLeaderCopy(leaders);

  return (
    <div
      className={`grid grid-cols-1 gap-2 ${leaders.highestRatedStay ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
    >
      <button
        type="button"
        aria-pressed={activeSort === "votes"}
        onClick={() => onSelectSort("votes")}
        className={`text-left rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 transition-all ${
          hasSoleLeader
            ? "bg-secondary-container/45 hover:ring-secondary/60"
            : "bg-surface-container-lowest hover:ring-border-stone"
        } ${
          activeSort === "votes"
            ? "ring-2 ring-secondary/50 shadow-2xs"
            : hasSoleLeader
              ? "ring-1 ring-secondary/35"
              : "ring-1 ring-border-stone/60"
        }`}
      >
        <div className="min-w-0">
          <div
            className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
              hasSoleLeader ? "text-secondary" : "text-on-surface-variant"
            }`}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span>Crew Leader</span>
          </div>
          <div className="text-xs font-bold text-on-surface truncate mt-0.5">{leaderHeadline}</div>
        </div>
        <span
          className={`text-[11px] font-bold shrink-0 tabular-nums ${
            hasSoleLeader ? "text-secondary" : "text-on-surface-variant"
          }`}
        >
          {leaderMetric}
        </span>
      </button>

      {leaders.bestValueStay && (
        <button
          type="button"
          aria-pressed={activeSort === "price_asc"}
          onClick={() => onSelectSort("price_asc")}
          className={`text-left rounded-xl bg-surface-container-lowest px-3.5 py-2.5 flex items-center justify-between gap-2 transition-all ${
            activeSort === "price_asc"
              ? "ring-2 ring-primary/45 shadow-2xs"
              : "ring-1 ring-border-stone/60 hover:ring-primary/35"
          }`}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-primary flex items-center gap-1">
              <TrendingDown className="w-3 h-3 shrink-0" />
              <span>Best Value</span>
            </div>
            <div className="text-xs font-bold text-on-surface truncate mt-0.5">
              {leaders.bestValueStay.title}
            </div>
          </div>
          <span className="text-xs font-bold text-primary shrink-0 tabular-nums">
            {formatCompactCurrency(
              leaders.bestValueStay.perPersonCost,
              leaders.bestValueStay.currency || currency
            )}
            /pp
          </span>
        </button>
      )}

      {leaders.highestRatedStay && (
        <button
          type="button"
          aria-pressed={activeSort === "rating"}
          onClick={() => onSelectSort("rating")}
          className={`text-left rounded-xl bg-surface-container-lowest px-3.5 py-2.5 flex items-center justify-between gap-2 transition-all ${
            activeSort === "rating"
              ? "ring-2 ring-warning-ochre/55 shadow-2xs"
              : "ring-1 ring-border-stone/60 hover:ring-warning-ochre/45"
          }`}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
              <Star className="w-3 h-3 text-warning-ochre fill-warning-ochre shrink-0" />
              <span>Top Rated</span>
            </div>
            <div className="text-xs font-bold text-on-surface truncate mt-0.5">
              {leaders.highestRatedStay.title}
            </div>
          </div>
          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-on-surface shrink-0 tabular-nums">
            <Star className="w-3 h-3 text-warning-ochre fill-warning-ochre" />
            {leaders.highestRatedStay.rating?.toFixed(1)}
          </span>
        </button>
      )}
    </div>
  );
}

function CompareThumb({
  imageUrl,
  title,
  providerLabel,
}: {
  imageUrl?: string;
  title: string;
  providerLabel: string;
}) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-11 h-11 rounded-lg object-cover shrink-0 bg-surface-sandstone"
      />
    );
  }
  return (
    <div
      className={`w-11 h-11 rounded-lg bg-gradient-to-br ${getProviderCoverGradient(providerLabel)} text-white flex items-center justify-center shrink-0`}
    >
      <Building2 className="w-4 h-4" />
    </div>
  );
}

export function ShortlistCompareTable({
  stays,
  leaders,
  floorCapPerPerson,
  currentUserId,
  onVote,
  onConfirm,
}: {
  stays: TripBooking[];
  leaders: ShortlistLeaderSummary;
  floorCapPerPerson: number;
  currentUserId: string;
  onVote: (stayId: string, vote: "up" | "down" | "clear") => void;
  onConfirm: (stay: TripBooking) => void;
}) {
  return (
    <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/65 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border-stone/50 bg-surface-container-low/60 text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              <th className="py-2.5 pl-4 pr-3">Stay</th>
              <th className="py-2.5 px-3 text-right">Per person</th>
              <th className="py-2.5 px-3">Rating &amp; Policy</th>
              <th className="py-2.5 px-3 text-center">Crew Votes</th>
              <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-stone/40 text-xs">
            {stays.map((stay) => {
              const upvoters = stay.upvoterIds ?? [];
              const downvoters = stay.downvoterIds ?? [];
              const hasUpvoted = upvoters.includes(currentUserId);
              const hasDownvoted = downvoters.includes(currentUserId);
              const isSoleLeader = leaders.soleLeaderId === stay.id;
              const isBestValue =
                leaders.lowestPerPerson >= 0 && stay.perPersonCost === leaders.lowestPerPerson;
              const fit = computeStayBudgetFit(stay.perPersonCost, floorCapPerPerson);
              const providerLabel = formatCleanProviderLabel(stay.provider);
              const bookingHref = stay.affiliateDealId
                ? `/api/go/${stay.affiliateDealId}?src=shortlist_compare`
                : stay.externalUrl;
              const perNight = stay.nights && stay.nights > 0 ? stay.totalCost / stay.nights : null;

              return (
                <tr
                  key={stay.id}
                  className={`transition-colors hover:bg-surface-container-low/45 ${
                    isSoleLeader ? "bg-secondary-container/15" : ""
                  }`}
                >
                  <td className="py-3 pl-4 pr-3 min-w-[210px]">
                    <div className="flex items-center gap-2.5">
                      <CompareThumb
                        key={stay.imageUrl || "none"}
                        imageUrl={stay.imageUrl}
                        title={stay.title}
                        providerLabel={providerLabel}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display font-bold text-on-surface truncate max-w-[200px]">
                            {stay.title}
                          </span>
                          {isSoleLeader && (
                            <span className="px-1.5 py-0.5 rounded-full bg-secondary text-white text-[9px] font-bold uppercase">
                              Favorite
                            </span>
                          )}
                          {isBestValue && (
                            <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[9px] font-bold">
                              Best Value
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-on-surface-variant truncate max-w-[220px]">
                          {stay.locationLabel} · {providerLabel}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    <div className="font-display text-sm font-bold text-on-surface">
                      {formatCompactCurrency(stay.perPersonCost, stay.currency)}
                      <span className="text-[10px] font-medium text-on-surface-variant">/pp</span>
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      {formatCompactCurrency(stay.totalCost, stay.currency)} total
                      {perNight ? ` · ${formatCompactCurrency(perNight, stay.currency)}/nt` : ""}
                    </div>
                    <span
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${getStayFitBadgeClass(fit.fitStatus)}`}
                    >
                      {fit.fitLabel}
                    </span>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      {typeof stay.rating === "number" ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-on-surface tabular-nums">
                          <Star className="w-3 h-3 text-warning-ochre fill-warning-ochre" />
                          {stay.rating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-on-surface-variant text-[11px]">Unrated</span>
                      )}
                      {stay.freeCancellationUntil ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-secondary">
                          <ShieldCheck className="w-3 h-3" />
                          Free cancel
                        </span>
                      ) : (
                        <span className="text-[10px] text-on-surface-variant">Standard policy</span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <div className="inline-flex items-center rounded-lg ring-1 ring-border-stone/65 overflow-hidden bg-surface-container-lowest">
                      <button
                        type="button"
                        onClick={() => onVote(stay.id, hasUpvoted ? "clear" : "up")}
                        aria-pressed={hasUpvoted}
                        aria-label={`Upvote ${stay.title}`}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold transition-colors ${
                          hasUpvoted
                            ? "bg-secondary text-white"
                            : "text-on-surface hover:bg-secondary-container/50"
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span className="tabular-nums">{upvoters.length}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onVote(stay.id, hasDownvoted ? "clear" : "down")}
                        aria-pressed={hasDownvoted}
                        aria-label={`Downvote ${stay.title}`}
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold border-l border-border-stone/50 transition-colors ${
                          hasDownvoted
                            ? "bg-error/15 text-error"
                            : "text-on-surface-variant hover:bg-surface-container-high"
                        }`}
                      >
                        <ThumbsDown className="w-3 h-3" />
                        <span className="tabular-nums">{downvoters.length}</span>
                      </button>
                    </div>
                  </td>

                  <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {bookingHref && (
                        <a
                          href={bookingHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-sandstone/85 text-on-surface hover:bg-surface-container-high text-[11px] font-semibold transition-colors"
                        >
                          <span>Check</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onConfirm(stay)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                          isSoleLeader
                            ? "bg-primary text-white hover:bg-on-primary-fixed-variant"
                            : "ring-1 ring-primary/35 text-primary hover:bg-primary hover:text-white"
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Book</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
