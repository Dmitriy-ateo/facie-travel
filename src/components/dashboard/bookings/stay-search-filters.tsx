"use client";

import { ChevronDown, Map as MapIcon, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  DEFAULT_STAY_FILTERS,
  type StayFilterState,
  type StaySortMode,
} from "@/lib/stay-decision";

interface StaySearchFiltersProps {
  sortMode: StaySortMode;
  onSortChange: (mode: StaySortMode) => void;
  filters: StayFilterState;
  onFiltersChange: (next: StayFilterState) => void;
  totalCount: number;
  visibleCount: number;
  showMap: boolean;
  onToggleMap: () => void;
  hasMapData: boolean;
  hasDistanceData: boolean;
}

export function StaySearchFilters({
  sortMode,
  onSortChange,
  filters,
  onFiltersChange,
  totalCount,
  visibleCount,
  showMap,
  onToggleMap,
  hasMapData,
  hasDistanceData,
}: StaySearchFiltersProps) {
  const t = useTranslations("bookings");
  const hasActiveFilters =
    filters.fitsCapOnly ||
    filters.freeCancelOnly ||
    filters.breakfastOnly ||
    filters.minRating !== null;

  const chipClass = (active: boolean) =>
    `rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? "bg-secondary-container text-on-secondary-container ring-1 ring-secondary/40"
        : "bg-surface-container-lowest text-on-surface-variant ring-1 ring-border-stone/70 hover:text-on-surface hover:bg-surface-sandstone/50"
    }`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-sandstone/45 ring-1 ring-border-stone/50 px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative">
          <select
            aria-label="Sort stays"
            value={sortMode}
            onChange={(e) => onSortChange(e.target.value as StaySortMode)}
            className="appearance-none pl-2.5 pr-7 py-1 rounded-full bg-on-surface text-surface-container-lowest text-[11px] font-semibold cursor-pointer focus:outline-none"
          >
            <option value="fit">{t("sortBestFit")}</option>
            <option value="price">{t("sortLowestPrice")}</option>
            <option value="rating">{t("sortTopRated")}</option>
            {hasDistanceData && <option value="distance">{t("sortClosest")}</option>}
          </select>
          <ChevronDown
            className="w-3 h-3 text-surface-container-lowest/80 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>

        <button
          type="button"
          onClick={() => onFiltersChange({ ...filters, fitsCapOnly: !filters.fitsCapOnly })}
          className={chipClass(filters.fitsCapOnly)}
        >
          {t("filterWithinCap")}
        </button>

        <button
          type="button"
          onClick={() =>
            onFiltersChange({ ...filters, freeCancelOnly: !filters.freeCancelOnly })
          }
          className={chipClass(filters.freeCancelOnly)}
        >
          {t("filterFreeCancel")}
        </button>

        <button
          type="button"
          onClick={() =>
            onFiltersChange({ ...filters, breakfastOnly: !filters.breakfastOnly })
          }
          className={chipClass(filters.breakfastOnly)}
        >
          {t("filterBreakfast")}
        </button>

        <button
          type="button"
          onClick={() =>
            onFiltersChange({
              ...filters,
              minRating: filters.minRating === 8.5 ? null : 8.5,
            })
          }
          className={chipClass(filters.minRating === 8.5)}
        >
          {t("filterTopRated")}
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => onFiltersChange(DEFAULT_STAY_FILTERS)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10 transition-colors"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {t("resetFilters")}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <span className="text-[11px] text-on-surface-variant tabular-nums">
          <strong className="text-on-surface">{visibleCount}</strong>
          {visibleCount !== totalCount ? ` / ${totalCount}` : ""} {t("staysCount")}
        </span>

        {hasMapData && (
          <button
            type="button"
            onClick={onToggleMap}
            aria-pressed={showMap}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              showMap
                ? "bg-on-surface text-surface-container-lowest"
                : "bg-surface-container-lowest text-on-surface ring-1 ring-border-stone/70 hover:bg-surface-sandstone/60"
            }`}
          >
            <MapIcon className="h-3 w-3" aria-hidden="true" />
            <span>{showMap ? t("hideMap") : t("showMap")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
