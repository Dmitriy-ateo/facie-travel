"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  Compass,
  ExternalLink,
  Info,
  Sparkles,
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
      <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-on-surface">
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-container transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("askAiTransitButton")}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {["Google Maps", "Citymapper", "Rome2Rio", "Uber", "Bolt"].map((app) => (
            <span
              key={app}
              className="px-2.5 py-1 rounded-lg bg-surface-container-low border border-outline-variant text-on-surface font-bold"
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
    <article
      aria-label={t("localGuideTitle", { destination: guide.cityName })}
      className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 flex flex-col gap-4"
    >
      <header className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="font-display text-lg font-bold text-on-surface">
            {t("localGuideTitle", { destination: guide.cityName })}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">{t("localGuideSubtitle")}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-xs font-bold">
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          {t("offlineReadyBadge")}
        </span>
      </header>

      {/* Top Row: Official Public Transit App + Ride-Hailing Apps */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="rounded-xl bg-surface-container-low p-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
              {t("publicTransitAppLabel")}
            </span>
            <a
              href={guide.publicTransitApp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              <span>{t("officialAppLink")}</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
          <h3 className="font-display text-sm font-bold text-on-surface">
            {guide.publicTransitApp.name}
          </h3>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {pick(guide.publicTransitApp.note)}
          </p>
        </div>

        <div className="rounded-xl bg-surface-container-low p-4 flex flex-col gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
            {t("rideHailingAppsLabel")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {guide.rideHailingApps.map((app) => (
              <span
                key={app}
                className="px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-bold text-on-surface"
              >
                {app}
              </span>
            ))}
          </div>
          <p className="text-xs text-on-surface-variant mt-auto">{t("rideHailingHint")}</p>
        </div>
      </div>

      {/* Practical Arrival, Passes, and Driving Tips */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
        <div className="p-4 rounded-xl bg-surface-container-low flex flex-col gap-1">
          <h4 className="font-bold text-on-surface">{t("airportToCenterLabel")}</h4>
          <p className="text-on-surface-variant leading-relaxed">{pick(guide.airportToCenter)}</p>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-low flex flex-col gap-1">
          <h4 className="font-bold text-on-surface">{t("ticketsPassLabel")}</h4>
          <p className="text-on-surface-variant leading-relaxed">{pick(guide.ticketPassTip)}</p>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-low flex flex-col gap-1">
          <h4 className="font-bold text-on-surface">{t("drivingParkingLabel")}</h4>
          <p className="text-on-surface-variant leading-relaxed">{pick(guide.drivingTip)}</p>
        </div>
      </div>

      {/* Tolls & Parking Advisory */}
      <div className="p-4 rounded-xl bg-surface-container-low flex items-start gap-2.5">
        <Info className="w-4 h-4 text-on-surface-variant shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-on-surface-variant leading-relaxed">
          <strong className="text-on-surface font-bold block mb-0.5">
            {t("tollsAdvisoryTitle")}
          </strong>
          {t("tollsAdvisoryBody")}
        </div>
      </div>
    </article>
  );
}
