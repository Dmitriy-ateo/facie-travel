"use client";

import { useTranslations } from "next-intl";
import {
  Car,
  ExternalLink,
  Navigation,
  PlaneTakeoff,
  TrainFront,
  type LucideIcon,
} from "lucide-react";
import type {
  TransportPartnerIcon,
  TransportPartnerOffer,
} from "@/lib/affiliate/transport-partners";

const ICONS: Record<TransportPartnerIcon, LucideIcon> = {
  flight: PlaneTakeoff,
  train_bus: TrainFront,
  transfer: Navigation,
  car: Car,
};

export function TransportPartnersStrip({
  heading,
  offers,
}: {
  heading: string;
  offers: readonly TransportPartnerOffer[];
}) {
  const t = useTranslations("transport");
  const tBookings = useTranslations("bookings");

  return (
    <div className="rounded-2xl bg-surface-container-lowest/85 ring-1 ring-border-stone/60 p-3.5 sm:p-4 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
          {heading}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {offers.map((offer) => {
          const Icon = ICONS[offer.icon];
          return (
            <a
              key={offer.dealId}
              href={`/api/go/${encodeURIComponent(offer.dealId)}?src=transport`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-2.5 rounded-xl bg-surface-sandstone/40 hover:bg-surface-sandstone/80 ring-1 ring-border-stone/55 hover:ring-primary/40 px-3.5 py-2.5 transition-all"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/60 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-xs sm:text-sm font-bold text-on-surface group-hover:text-primary transition-colors">
                      {offer.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-surface-container-lowest ring-1 ring-border-stone/60 text-[10px] font-semibold text-on-surface-variant">
                      {t(offer.categoryKey)}
                    </span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant mt-0.5 leading-snug">
                    {t(offer.taglineKey)}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary shrink-0 mt-0.5">
                {tBookings("open")}
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
