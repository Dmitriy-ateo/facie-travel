"use client";

import { useTranslations } from "next-intl";
import { Info, Route } from "lucide-react";
import type { TransportLeg } from "@/lib/types";

export function RouteLegsMatrix({
  legs,
  locationSummary,
}: {
  legs: TransportLeg[];
  locationSummary: string;
}) {
  const t = useTranslations("transport");

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-2xs ring-1 ring-border-stone/60 flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-surface-sandstone flex items-center justify-center text-primary">
            <Route className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-on-surface">
              {t("routeMatrixTitle")}
            </h2>
            <span className="text-xs text-on-surface-variant">
              {t("routeMatrixSubtitle", { destination: locationSummary })}
            </span>
          </div>
        </div>
        <span className="text-[11px] text-on-surface-variant">{t("routeMatrixOffline")}</span>
      </div>

      {legs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {legs.map((leg) => (
            <div
              key={leg.id}
              className="p-3.5 rounded-xl bg-surface-sandstone/50 flex items-center justify-between gap-3 hover:bg-surface-sandstone/80 transition-colors"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-full bg-primary-container text-white flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5">
                  {leg.order}
                </span>
                <div className="min-w-0">
                  <div className="font-display text-sm font-semibold text-on-surface">
                    {leg.fromLabel} → {leg.toLabel}
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    {leg.distanceKm} km · {leg.routeNotes}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display text-sm font-bold text-tertiary">
                  {leg.durationLabel}
                </div>
                <div className="text-[10px] text-on-surface-variant">{leg.tollOrParkingNote}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-on-surface-variant">{t("routeMatrixEmpty")}</p>
      )}

      <div className="p-3.5 rounded-xl bg-surface-container-high/55 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-warning-ochre shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-on-surface-variant leading-relaxed">
          <strong className="text-on-surface block mb-0.5">{t("tollsAdvisoryTitle")}</strong>
          {t("tollsAdvisoryBody")}
        </div>
      </div>
    </section>
  );
}
