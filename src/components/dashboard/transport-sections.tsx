"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Info, Pencil, Plus, Route, Trash2 } from "lucide-react";
import type { TransportLeg } from "@/lib/types";

export function RouteLegsMatrix({
  legs,
  locationSummary,
  isOrganizer = false,
  onAddLeg,
  onEditLeg,
  onDeleteLeg,
}: {
  legs: TransportLeg[];
  locationSummary: string;
  isOrganizer?: boolean;
  onAddLeg?: () => void;
  onEditLeg?: (leg: TransportLeg) => void;
  onDeleteLeg?: (legId: string) => void;
}) {
  const t = useTranslations("transport");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-on-surface-variant hidden sm:inline">
            {t("routeMatrixOffline")}
          </span>
          {isOrganizer && onAddLeg && (
            <button
              type="button"
              onClick={onAddLeg}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-sandstone/70 hover:bg-surface-sandstone text-xs font-semibold text-on-surface transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>{t("addRouteLeg")}</span>
            </button>
          )}
        </div>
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
                    {leg.distanceKm} km
                    {leg.routeNotes ? ` · ${leg.routeNotes}` : ""}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <div className="font-display text-sm font-bold text-tertiary">
                    {leg.durationLabel}
                  </div>
                  {leg.tollOrParkingNote && (
                    <div className="text-[10px] text-on-surface-variant">
                      {leg.tollOrParkingNote}
                    </div>
                  )}
                </div>
                {isOrganizer && (onEditLeg || onDeleteLeg) && (
                  <div className="flex items-center gap-0.5 pl-1 border-l border-border-stone/60">
                    {onEditLeg && (
                      <button
                        type="button"
                        onClick={() => onEditLeg(leg)}
                        aria-label={t("editLegAria", {
                          from: leg.fromLabel,
                          to: leg.toLabel,
                        })}
                        className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-lowest transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {onDeleteLeg &&
                      (confirmDeleteId === leg.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteLeg(leg.id);
                          }}
                          onBlur={() => setConfirmDeleteId(null)}
                          aria-label={t("deleteLegAria", {
                            from: leg.fromLabel,
                            to: leg.toLabel,
                          })}
                          className="p-1.5 rounded-lg bg-error text-white hover:opacity-90 transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(leg.id)}
                          aria-label={t("deleteLegAria", {
                            from: leg.fromLabel,
                            to: leg.toLabel,
                          })}
                          className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-container-lowest transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ))}
                  </div>
                )}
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
