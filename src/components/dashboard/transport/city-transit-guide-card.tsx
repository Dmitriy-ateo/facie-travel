"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  Car,
  Compass,
  ExternalLink,
  PlaneLanding,
  Smartphone,
  Sparkles,
  Ticket,
  WifiOff,
} from "lucide-react";
import { findCityTransitGuide } from "@/lib/transport/city-transit-guide";

export function CityTransitGuideCard({
  destination,
  onAskAiForTransit,
}: {
  destination: string;
  onAskAiForTransit?: (prompt: string) => void;
}) {
  const t = useTranslations("transport");
  const locale = useLocale();
  const isUk = locale === "uk";
  const guide = findCityTransitGuide(destination);

  if (!guide) {
    return (
      <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-2xs ring-1 ring-border-stone/60 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-surface-sandstone text-primary flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-on-surface">
                {t("localGuideTitle", { destination })}
              </h2>
              <p className="text-xs text-on-surface-variant">{t("localGuideFallbackSubtitle")}</p>
            </div>
          </div>

          {onAskAiForTransit && (
            <button
              type="button"
              onClick={() => {
                onAskAiForTransit(t("askAiTransitPrompt", { destination }));
                window.dispatchEvent(new Event("facie:open-coorganizer"));
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary-container/70 text-on-secondary-container text-xs font-semibold hover:bg-secondary-container transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("askAiTransitButton")}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {["Google Maps", "Citymapper", "Rome2Rio", "Uber", "Bolt"].map((app) => (
            <span
              key={app}
              className="px-2.5 py-1 rounded-full bg-surface-sandstone/70 text-on-surface font-medium"
            >
              {app}
            </span>
          ))}
        </div>
      </section>
    );
  }

  const pick = (copy: { en: string; uk: string }) => (isUk ? copy.uk : copy.en);

  return (
    <section
      aria-label={t("localGuideTitle", { destination: guide.cityName })}
      className="rounded-2xl bg-surface-container-lowest p-5 shadow-2xs ring-1 ring-border-stone/60 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-on-surface">
              {t("localGuideTitle", { destination: guide.cityName })}
            </h2>
            <p className="text-xs text-on-surface-variant">{t("localGuideSubtitle")}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-sandstone/70 text-on-surface-variant text-[11px] font-semibold">
          <WifiOff className="w-3 h-3 text-secondary" aria-hidden="true" />
          {t("offlineReadyBadge")}
        </span>
      </div>

      {/* Top Row: Official Public Transit App + Ride-Hailing Apps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-sandstone/45 p-3.5 flex flex-col justify-between gap-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                {t("publicTransitAppLabel")}
              </span>
              <a
                href={guide.publicTransitApp.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <span>{t("officialAppLink")}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
            <div className="font-display text-sm font-bold text-on-surface mt-1">
              {guide.publicTransitApp.name}
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
              {pick(guide.publicTransitApp.note)}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-surface-sandstone/45 p-3.5 flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
            {t("rideHailingAppsLabel")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {guide.rideHailingApps.map((app) => (
              <span
                key={app}
                className="px-2.5 py-1 rounded-full bg-surface-container-lowest ring-1 ring-border-stone/70 text-xs font-semibold text-on-surface"
              >
                {app}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-on-surface-variant mt-auto">{t("rideHailingHint")}</p>
        </div>
      </div>

      {/* Practical Arrival, Passes, and Driving Tips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        <div className="p-3 rounded-xl bg-surface-container-low/80 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-on-surface">
            <PlaneLanding className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            {t("airportToCenterLabel")}
          </span>
          <p className="text-on-surface-variant leading-relaxed">{pick(guide.airportToCenter)}</p>
        </div>

        <div className="p-3 rounded-xl bg-surface-container-low/80 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-on-surface">
            <Ticket className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
            {t("ticketsPassLabel")}
          </span>
          <p className="text-on-surface-variant leading-relaxed">{pick(guide.ticketPassTip)}</p>
        </div>

        <div className="p-3 rounded-xl bg-surface-container-low/80 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 font-bold text-on-surface">
            <Car className="w-3.5 h-3.5 text-warning-ochre shrink-0" aria-hidden="true" />
            {t("drivingParkingLabel")}
          </span>
          <p className="text-on-surface-variant leading-relaxed">{pick(guide.drivingTip)}</p>
        </div>
      </div>
    </section>
  );
}
