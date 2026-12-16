import type {
  AffiliateConfig,
  AffiliatePartnerId,
  PartnerDeepLink,
  StaySearchParams,
} from "./types";

export const ALLOWED_AFFILIATE_HOST_SUFFIXES: readonly string[] = [
  "booking.com",
  "vrbo.com",
  "expedia.com",
  "hotels.com",
  "agoda.com",
  "trip.com",
  "tp.media",
  "tp.click",
  "tp.st",
  "tpx.lv",
  "tpk.lv",
  "travelpayouts.com",
  "awin1.com",
  "anrdoezrs.net",
  "jdoqocy.com",
  "dpbolvw.net",
  "tkqlhce.com",
  "kqzyfj.com",
  "simbye.com",
  "skyscanner.net",
  "discovercars.com",
  "getyourguide.com",
  "viator.com",
  "klook.com",
  "tiqets.com",
  "gocity.com",
  "wegotrip.com",
  "kkday.com",
  "kiwi.com",
  "aviasales.com",
  "airalo.com",
  "yesim.app",
  "saily.com",
  "gigsky.com",
  "drimsim.com",
  "radicalstorage.com",
  "airhelp.com",
  "compensair.com",
  "localrent.com",
  "getrentacar.com",
  "economybookings.com",
  "bikesbooking.com",
  "qeeq.com",
  "autoeurope.com",
  "autoeurope.eu",
  "welcomepickups.com",
  "kiwitaxi.com",
  "gettransfer.com",
  "intui.travel",
  "flixbus.com",
  "omio.com",
  "thetrainline.com",
  "liteapi.travel",
  "nuitee.link",
  "stays.facie.name",
];

const PARTNER_DISPLAY_NAMES: Record<AffiliatePartnerId, string> = {
  booking: "Booking.com",
  vrbo: "Vrbo",
  expedia: "Expedia",
  agoda: "Agoda",
  hotels: "Hotels.com",
  liteapi: "Facie Stays",
  tripcom: "Trip.com",
  getyourguide: "GetYourGuide",
  discovercars: "DiscoverCars",
  duffel: "Skyscanner",
  airbnb: "Airbnb",
  custom: "Direct Site",
};

const PARTNER_DOMAIN_MAP: ReadonlyArray<{ suffix: string; partner: AffiliatePartnerId }> = [
  { suffix: "booking.com", partner: "booking" },
  { suffix: "vrbo.com", partner: "vrbo" },
  { suffix: "expedia.com", partner: "expedia" },
  { suffix: "hotels.com", partner: "hotels" },
  { suffix: "agoda.com", partner: "agoda" },
  { suffix: "stays.facie.name", partner: "liteapi" },
  { suffix: "trip.com", partner: "tripcom" },
  { suffix: "airbnb.com", partner: "airbnb" },
  { suffix: "airbnb.co.uk", partner: "airbnb" },
  { suffix: "airbnb.de", partner: "airbnb" },
  { suffix: "airbnb.fr", partner: "airbnb" },
  { suffix: "airbnb.it", partner: "airbnb" },
  { suffix: "airbnb.es", partner: "airbnb" },
  { suffix: "getyourguide.com", partner: "getyourguide" },
  { suffix: "discovercars.com", partner: "discovercars" },
  { suffix: "skyscanner.net", partner: "duffel" },
];

export function getPartnerLabel(partner: AffiliatePartnerId | string): string {
  if (Object.hasOwn(PARTNER_DISPLAY_NAMES, partner)) {
    return PARTNER_DISPLAY_NAMES[partner as AffiliatePartnerId];
  }
  return partner || "Direct Site";
}

function hostnameMatchesSuffix(hostname: string, suffix: string): boolean {
  const host = hostname.toLowerCase();
  return host === suffix || host.endsWith(`.${suffix}`);
}

/**
 * Validates that a URL is an HTTPS redirect to an approved affiliate partner domain.
 * Prevents open-redirect and XSS attacks on `facie.to/go/:dealId`.
 */
export function isAllowedAffiliateRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    return ALLOWED_AFFILIATE_HOST_SUFFIXES.some((suffix) =>
      hostnameMatchesSuffix(parsed.hostname, suffix)
    );
  } catch {
    return false;
  }
}

/**
 * Sanitizes any user-pasted external listing URL (e.g. Airbnb, boutique hotel).
 * Strictly allows only http(s) URLs and rejects javascript:, data:, or malformed strings.
 */
export function sanitizeExternalHttpUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return undefined;
    if (!parsed.hostname.includes(".")) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function detectPartnerFromUrl(rawUrl: string | undefined): {
  partner: AffiliatePartnerId;
  label: string;
  monetized: boolean;
} {
  const safe = sanitizeExternalHttpUrl(rawUrl);
  if (!safe) {
    return { partner: "custom", label: "Direct Site", monetized: false };
  }
  try {
    const host = new URL(safe).hostname.toLowerCase();
    for (const entry of PARTNER_DOMAIN_MAP) {
      if (hostnameMatchesSuffix(host, entry.suffix)) {
        return {
          partner: entry.partner,
          label: getPartnerLabel(entry.partner),
          monetized: entry.partner !== "airbnb" && entry.partner !== "custom",
        };
      }
    }
  } catch {
    // Fall through to custom
  }
  return { partner: "custom", label: "Direct Site", monetized: false };
}

export function computeStayNights(checkIn?: string, checkOut?: string, fallback = 4): number {
  if (!checkIn || !checkOut) return Math.max(1, fallback);
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return Math.max(1, fallback);
  }
  return Math.max(1, Math.min(30, Math.round((end - start) / 86400000)));
}

export function computeStayBudgetFit(
  perPersonTotal: number,
  floorCapPerPerson: number | undefined
): { fitStatus: "fits" | "close" | "above"; fitLabel: string } {
  if (!floorCapPerPerson || !Number.isFinite(floorCapPerPerson) || floorCapPerPerson <= 0) {
    return { fitStatus: "fits", fitLabel: "Group option" };
  }
  // Typical accommodation share is ~45-55% of full trip budget; compare against total cap cleanly
  const stayCap = floorCapPerPerson * 0.65;
  if (perPersonTotal <= stayCap) {
    return { fitStatus: "fits", fitLabel: "Fits group budget" };
  }
  if (perPersonTotal <= floorCapPerPerson) {
    return { fitStatus: "close", fitLabel: "Within full trip cap" };
  }
  return { fitStatus: "above", fitLabel: "Above group cap" };
}

function wrapWithTravelpayouts(targetUrl: string, marker?: string, subId?: string): string {
  const cleanMarker = marker?.trim();
  if (!cleanMarker) return targetUrl;
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("marker", cleanMarker);
  tp.searchParams.set("u", targetUrl);
  if (subId) tp.searchParams.set("subid", subId.slice(0, 48));
  return tp.toString();
}

export function buildBookingDeepLink(
  params: StaySearchParams,
  config: AffiliateConfig = {},
  subId?: string
): string {
  const url = new URL("https://www.booking.com/searchresults.html");
  url.searchParams.set("ss", params.destination.trim());
  url.searchParams.set("group_adults", String(Math.max(1, Math.round(params.guests))));
  url.searchParams.set(
    "no_rooms",
    String(Math.max(1, params.rooms ?? Math.ceil(params.guests / 2)))
  );
  url.searchParams.set("selected_currency", (params.currency || "EUR").toUpperCase());
  if (params.language === "uk") url.searchParams.set("lang", "uk");
  if (params.checkIn) url.searchParams.set("checkin", params.checkIn);
  if (params.checkOut) url.searchParams.set("checkout", params.checkOut);
  if (params.propertyType === "apartment_villa") {
    url.searchParams.set("nflt", "ht_id=201;ht_id=213");
  }
  if (config.bookingAid?.trim()) {
    url.searchParams.set("aid", config.bookingAid.trim());
    return url.toString();
  }
  if (config.travelpayoutsMarker?.trim()) {
    return wrapWithTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
  }
  url.searchParams.set("aid", "facie_partner");
  return url.toString();
}

export function buildVrboDeepLink(
  params: StaySearchParams,
  config: AffiliateConfig = {},
  subId?: string
): string {
  const url = new URL("https://www.vrbo.com/search");
  url.searchParams.set("destination", params.destination.trim());
  url.searchParams.set("adults", String(Math.max(1, Math.round(params.guests))));
  if (params.checkIn) url.searchParams.set("startDate", params.checkIn);
  if (params.checkOut) url.searchParams.set("endDate", params.checkOut);
  if (config.vrboCamref?.trim()) {
    url.searchParams.set("camref", config.vrboCamref.trim());
    return url.toString();
  }
  return wrapWithTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
}

export function buildExpediaDeepLink(
  params: StaySearchParams,
  config: AffiliateConfig = {},
  subId?: string
): string {
  const url = new URL("https://www.expedia.com/Hotel-Search");
  url.searchParams.set("destination", params.destination.trim());
  url.searchParams.set("adults", String(Math.max(1, Math.round(params.guests))));
  if (params.checkIn) url.searchParams.set("startDate", params.checkIn);
  if (params.checkOut) url.searchParams.set("endDate", params.checkOut);
  if (config.expediaAffcid?.trim()) {
    url.searchParams.set("affcid", config.expediaAffcid.trim());
    return url.toString();
  }
  return wrapWithTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
}

export function buildAgodaDeepLink(
  params: StaySearchParams,
  config: AffiliateConfig = {},
  subId?: string
): string {
  const url = new URL("https://www.agoda.com/search");
  url.searchParams.set("textToSearch", params.destination.trim());
  url.searchParams.set("adults", String(Math.max(1, Math.round(params.guests))));
  url.searchParams.set(
    "rooms",
    String(Math.max(1, params.rooms ?? Math.ceil(params.guests / 2)))
  );
  if (params.checkIn) url.searchParams.set("checkIn", params.checkIn);
  if (params.checkOut) {
    url.searchParams.set("los", String(computeStayNights(params.checkIn, params.checkOut)));
  }
  if (config.agodaCid?.trim()) {
    url.searchParams.set("cid", config.agodaCid.trim());
    return url.toString();
  }
  return wrapWithTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
}

export function buildMultiPartnerStayLinks(
  params: StaySearchParams,
  config: AffiliateConfig = {},
  subId?: string
): Omit<PartnerDeepLink, "dealId" | "goPath">[] {
  const bookingUrl = buildBookingDeepLink(params, config, subId);
  const vrboUrl = buildVrboDeepLink(params, config, subId);
  const expediaUrl = buildExpediaDeepLink(params, config, subId);
  const agodaUrl = buildAgodaDeepLink(params, config, subId);

  return [
    {
      partner: "booking",
      partnerLabel: "Booking.com",
      tagline: "Hotels, apartments & free cancellation",
      targetUrl: bookingUrl,
      monetized: true,
    },
    {
      partner: "vrbo",
      partnerLabel: "Vrbo",
      tagline: "Whole villas & group homes (Airbnb alternative)",
      targetUrl: vrboUrl,
      monetized: true,
    },
    {
      partner: "expedia",
      partnerLabel: "Expedia",
      tagline: "Boutique stays & flexible rates",
      targetUrl: expediaUrl,
      monetized: true,
    },
    {
      partner: "agoda",
      partnerLabel: "Agoda",
      tagline: "Competitive multi-room group deals",
      targetUrl: agodaUrl,
      monetized: true,
    },
  ];
}

export function buildCleanHotelSearchQuery(propertyTitle: string, cityName: string): string {
  const cleanedTitle = propertyTitle
    .replace(/,\s*a\s+[^,]+?\s+hotel/gi, "")
    .replace(/\s+by\s+(?:ihg|marriott|hilton|wyndham)\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/,\s*$/, "")
    .trim();
  const cleanCity = cityName.trim();
  if (!cleanCity) return cleanedTitle;
  if (cleanedTitle.toLowerCase().includes(cleanCity.toLowerCase())) {
    return cleanedTitle;
  }
  return `${cleanedTitle}, ${cleanCity}`;
}

export function buildPropertySearchDeepLink(
  propertyTitle: string,
  destination: string,
  params: StaySearchParams,
  config: AffiliateConfig = {},
  subId?: string
): string {
  const query = buildCleanHotelSearchQuery(propertyTitle, destination);
  return buildBookingDeepLink({ ...params, destination: query }, config, subId);
}

export function createOpaqueDealId(partner: AffiliatePartnerId): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36).slice(-4);
  return `dl_${partner.slice(0, 4)}_${stamp}${rand}`;
}
