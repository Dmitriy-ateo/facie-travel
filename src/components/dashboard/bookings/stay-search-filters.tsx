"use client";

import { ArrowUpDown, Columns2, List, Map as MapIcon, RotateCcw } from "lucide-react";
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
  viewMode: "list" | "map";
  onViewModeChange: (mode: "list" | "map") => void;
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
  viewMode,
  onViewModeChange,
  hasMapData,
  hasDistanceData,
}: StaySearchFiltersProps) {
  const sortOptions: Array<{ id: StaySortMode; label: string; hidden?: boolean }> = [
    { id: "fit", label: "Best Fit" },
    { id: "price", label: "Lowest Price" },
    { id: "rating", label: "Top Rated" },
    { id: "distance", label: "Closest", hidden: !hasDistanceData },
  ];

  const hasActiveFilters =
    filters.fitsCapOnly ||
    filters.freeCancelOnly ||
    filters.breakfastOnly ||
    filters.minRating !== null;

  return (
    <div className="space-y-2.5 rounded-2xl border border-[#e8e3d9] bg-[#f8f6f1] px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#6e7b77]">
            <ArrowUpDown className="h-3 w-3" />
            Sort
          </span>
          {sortOptions
            .filter((opt) => !opt.hidden)
            .map((opt) => {
              const active = sortMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSortChange(opt.id)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-[#1f302c] text-[#fdfcf9] shadow-xs"
                      : "border border-[#e2dcd1] bg-white text-[#4f5d59] hover:border-[#3e8a7e]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#5c6a66]">
            Showing <strong className="text-[#1f302c]">{visibleCount}</strong> of {totalCount}
          </span>
          {hasMapData && (
            <div className="inline-flex rounded-full border border-[#dfd8cc] bg-white p-0.5">
              <button
                type="button"
                onClick={() => onViewModeChange("list")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  viewMode === "list"
                    ? "bg-[#1f302c] text-[#fdfcf9]"
                    : "text-[#5c6a66] hover:text-[#1f302c]"
                }`}
              >
                <List className="h-3 w-3" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("map")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  viewMode === "map"
                    ? "bg-[#1f302c] text-[#fdfcf9]"
                    : "text-[#5c6a66] hover:text-[#1f302c]"
                }`}
              >
                <Columns2 className="hidden h-3 w-3 lg:inline" />
                <MapIcon className="h-3 w-3 lg:hidden" />
                <span className="hidden lg:inline">Split Map</span>
                <span className="lg:hidden">Map</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            onFiltersChange({ ...filters, fitsCapOnly: !filters.fitsCapOnly })
          }
          className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
            filters.fitsCapOnly
              ? "border border-[#184f44] bg-[#edf6f4] text-[#184f44]"
              : "border border-[#e2dcd1] bg-white text-[#4f5d59] hover:border-[#3e8a7e]"
          }`}
        >
          Within group cap
        </button>

        <button
          type="button"
          onClick={() =>
            onFiltersChange({ ...filters, freeCancelOnly: !filters.freeCancelOnly })
          }
          className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
            filters.freeCancelOnly
              ? "border border-[#184f44] bg-[#edf6f4] text-[#184f44]"
              : "border border-[#e2dcd1] bg-white text-[#4f5d59] hover:border-[#3e8a7e]"
          }`}
        >
          Free cancellation
        </button>

        <button
          type="button"
          onClick={() =>
            onFiltersChange({ ...filters, breakfastOnly: !filters.breakfastOnly })
          }
          className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
            filters.breakfastOnly
              ? "border border-[#184f44] bg-[#edf6f4] text-[#184f44]"
              : "border border-[#e2dcd1] bg-white text-[#4f5d59] hover:border-[#3e8a7e]"
          }`}
        >
          Breakfast included
        </button>

        <button
          type="button"
          onClick={() =>
            onFiltersChange({
              ...filters,
              minRating: filters.minRating === 8.5 ? null : 8.5,
            })
          }
          className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
            filters.minRating === 8.5
              ? "border border-[#184f44] bg-[#edf6f4] text-[#184f44]"
              : "border border-[#e2dcd1] bg-white text-[#4f5d59] hover:border-[#3e8a7e]"
          }`}
        >
          8.5+ rated
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => onFiltersChange(DEFAULT_STAY_FILTERS)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-[#9c3b1e] hover:bg-[#f4ece6]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
