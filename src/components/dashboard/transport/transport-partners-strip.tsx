"use client";

import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import type { TransportPartnerOffer } from "@/lib/affiliate/transport-partners";

export function TransportPartnersStrip({
  heading,
  subtitle,
  offers,
}: {
  heading: string;
  subtitle?: string;
  offers: readonly TransportPartnerOffer[];
}) {
  const t = useTranslations("transport");

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-lg font-bold text-on-surface">{heading}</h2>
        {subtitle && <p className="text-xs text-on-surface-variant mt-0.5">{subtitle}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {offers.map((offer) => (
          <a
            key={offer.dealId}
            href={`/api/go/${encodeURIComponent(offer.dealId)}?src=transport`}
            target="_blank"
            rel="noopener noreferrer"
            className="group bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex items-center justify-between gap-3 hover:border-primary hover:bg-surface-container-low transition-colors"
          >
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-on-surface group-hover:text-primary transition-colors">
                {offer.name}{" "}
                <span className="font-sans text-xs font-normal text-on-surface-variant ml-1">
                  {t(offer.categoryKey)}
                </span>
              </h3>
              <p className="text-xs text-on-surface-variant mt-1 leading-snug">
                {t(offer.taglineKey)}
              </p>
            </div>
            <ExternalLink
              className="w-4 h-4 text-primary shrink-0"
              aria-hidden="true"
            />
          </a>
        ))}
      </div>
    </section>
  );
}
