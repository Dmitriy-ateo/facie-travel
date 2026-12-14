"use client";

import { ExternalLink, Smartphone, Sparkles, Ticket, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { EXTRA_TRAVEL_SERVICES, type ExtraTravelService } from "@/lib/affiliate/extra-services";

interface ExtraServicesStripProps {
  destination?: string;
}

const SERVICE_ICONS: Record<ExtraTravelService["icon"], LucideIcon> = {
  esim: Smartphone,
  activities: Ticket,
};

/**
 * Compact horizontal shelf for trip add-ons (travel eSIMs, tours & essentials)
 * routing through Edge `/api/go/:dealId` for reliable affiliate attribution.
 */
export function ExtraServicesStrip({ destination }: ExtraServicesStripProps) {
  const t = useTranslations("bookings");
  const cleanDest = destination?.trim();

  return (
    <section
      aria-label={t("extrasTitle")}
      className="rounded-3xl bg-surface-container-lowest/90 ring-1 ring-border-stone/70 p-4 sm:p-5 shadow-2xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-surface-sandstone flex items-center justify-center text-primary">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-sm sm:text-base font-bold text-on-surface">
            {t("extrasTitle")}
          </h2>
        </div>
        <p className="text-xs text-on-surface-variant">
          {cleanDest
            ? t("extrasSubtitleDest", { destination: cleanDest })
            : t("extrasSubtitleDefault")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {EXTRA_TRAVEL_SERVICES.map((service) => {
          const Icon = SERVICE_ICONS[service.icon];
          const categoryLabel =
            service.icon === "esim"
              ? t("extraEsimCategory")
              : t("extraActivitiesCategory");
          const tagline =
            service.icon === "esim"
              ? t("extraEsimTagline")
              : t("extraActivitiesTagline");
          const highlight =
            service.icon === "esim"
              ? t("extraEsimHighlight")
              : t("extraActivitiesHighlight");
          return (
            <a
              key={service.dealId}
              href={`/api/go/${encodeURIComponent(service.dealId)}?src=bookings_extras`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-3 rounded-2xl bg-surface-sandstone/45 hover:bg-surface-sandstone/80 ring-1 ring-border-stone/65 hover:ring-primary/40 px-4 py-3.5 transition-all"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-on-surface group-hover:text-primary transition-colors">
                      {service.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest ring-1 ring-border-stone/70 text-[10px] font-semibold text-on-surface-variant">
                      {categoryLabel}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    {tagline}
                  </p>
                  <p className="text-[11px] font-semibold text-primary mt-1.5">
                    {highlight}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary shrink-0 mt-0.5">
                {t("open")}
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
