import type { AffiliatePartnerId, StayCandidate } from "@/lib/affiliate/types";

export interface PartnerBrandStyle {
  badgeBg: string;
  badgeText: string;
  dotBg: string;
  monogram: string;
  shortNote: string;
}

const PARTNER_BRAND_MAP: Record<string, PartnerBrandStyle> = {
  booking: {
    badgeBg: "bg-[#003B95]",
    badgeText: "text-white",
    dotBg: "bg-[#003B95]",
    monogram: "B.",
    shortNote: "Hotels, apartments & free cancel",
  },
  vrbo: {
    badgeBg: "bg-[#153E5C]",
    badgeText: "text-white",
    dotBg: "bg-[#153E5C]",
    monogram: "V",
    shortNote: "Whole villas & group homes",
  },
  expedia: {
    badgeBg: "bg-[#1F2A56]",
    badgeText: "text-[#FFD140]",
    dotBg: "bg-[#1F2A56]",
    monogram: "E",
    shortNote: "Boutique stays & flexible rates",
  },
  agoda: {
    badgeBg: "bg-[#C9443A]",
    badgeText: "text-white",
    dotBg: "bg-[#C9443A]",
    monogram: "A",
    shortNote: "Multi-room group deals",
  },
  liteapi: {
    badgeBg: "bg-primary",
    badgeText: "text-white",
    dotBg: "bg-primary",
    monogram: "F",
    shortNote: "Member-only CUG rates",
  },
};

const DEFAULT_PARTNER_STYLE: PartnerBrandStyle = {
  badgeBg: "bg-primary",
  badgeText: "text-white",
  dotBg: "bg-primary",
  monogram: "S",
  shortNote: "Compare live rates",
};

export function getPartnerBrandStyle(partner: AffiliatePartnerId | string): PartnerBrandStyle {
  return PARTNER_BRAND_MAP[partner] ?? DEFAULT_PARTNER_STYLE;
}

export function getStayFitBadgeClass(status: StayCandidate["fitStatus"]): string {
  if (status === "fits") return "bg-secondary-container/80 text-on-secondary-container";
  if (status === "close") return "bg-surface-sandstone text-on-surface";
  return "bg-warning-ochre/15 text-warning-ochre";
}

export function getProviderCoverGradient(provider: string): string {
  const p = provider.toLowerCase();
  if (p.includes("booking")) return "from-[#003B95]/90 to-[#0A53C2]/80";
  if (p.includes("vrbo")) return "from-[#153E5C]/90 to-[#27668F]/80";
  if (p.includes("airbnb")) return "from-[#E04F5F]/90 to-[#C83E52]/80";
  if (p.includes("expedia")) return "from-[#1F2A56]/90 to-[#36488A]/80";
  if (p.includes("agoda")) return "from-[#C9443A]/90 to-[#E06458]/80";
  return "from-primary/85 to-on-primary-fixed-variant/85";
}

/**
 * Normalizes legacy persisted provider strings like "Booking.com · Live Rate"
 * or "LiteAPI · Sandbox Rate" into a clean customer-facing partner name.
 */
export function formatCleanProviderLabel(provider: string | undefined): string {
  const raw = (provider || "").trim();
  if (!raw) return "Partner";
  const base = raw.split("·")[0]?.trim() || raw;
  if (/^liteapi$/i.test(base)) return "Facie Stays";
  return base;
}

/**
 * Formats currency without trailing `.00` on whole amounts while keeping exact cents
 * when fractional (e.g. `€1,050` instead of `€1,050.00`, but `€251.03` stays exact).
 */
export function formatCompactCurrency(amount: number, currency: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.005;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "EUR",
      minimumFractionDigits: isWhole ? 0 : 2,
      maximumFractionDigits: isWhole ? 0 : 2,
    }).format(isWhole ? Math.round(safe) : safe);
  } catch {
    return `${currency || "EUR"} ${isWhole ? Math.round(safe) : safe.toFixed(2)}`;
  }
}
