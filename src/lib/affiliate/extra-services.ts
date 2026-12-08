export interface ExtraTravelService {
  dealId: string;
  partner: string;
  name: string;
  categoryLabel: string;
  tagline: string;
  highlight: string;
  targetUrl: string;
  icon: "esim" | "activities";
}

/**
 * Active extra travel essentials and partner services curated for group trips.
 * All outbound clicks route via Edge `facie.to/go/:dealId` so partner attribution cookies stay intact.
 */
export const EXTRA_TRAVEL_SERVICES: readonly ExtraTravelService[] = [
  {
    dealId: "simbye-esim",
    partner: "simbye",
    name: "Simbye eSIM",
    categoryLabel: "Travel eSIM",
    tagline: "Instant data plans & virtual numbers in 190+ countries.",
    highlight: "190+ destinations",
    targetUrl: "https://www.awin1.com/cread.php?awinmid=107814&awinaffid=3180044",
    icon: "esim",
  },
  {
    dealId: "klook-activities",
    partner: "klook",
    name: "Klook",
    categoryLabel: "Tours & Tickets",
    tagline: "Skip-the-line attractions, day trips & group experiences.",
    highlight: "Instant mobile vouchers",
    targetUrl: "https://klook.tpk.lv/TXEhNxwt",
    icon: "activities",
  },
];

export const EXTRA_SERVICE_STATIC_DEALS: Record<string, { partner: string; url: string }> =
  Object.fromEntries(
    EXTRA_TRAVEL_SERVICES.map((service) => [
      service.dealId,
      { partner: service.partner, url: service.targetUrl },
    ])
  );
