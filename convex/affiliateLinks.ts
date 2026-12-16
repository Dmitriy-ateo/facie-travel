export type AffiliatePartner =
  | "booking"
  | "vrbo"
  | "expedia"
  | "agoda"
  | "hotels"
  | "liteapi"
  | "tripcom"
  | "airbnb"
  | "custom";

export interface AffiliateEnvConfig {
  travelpayoutsMarker?: string;
  useLinksApi?: boolean;
  cjWebsitePid?: string;
  cjAgodaLinkId?: string;
  cjBookingLinkId?: string;
  cjBookingUkLinkId?: string;
  cjBookingDachLinkId?: string;
  bookingAid?: string;
  vrboCamref?: string;
  expediaAffcid?: string;
  agodaCid?: string;
}

export interface StayQueryInput {
  destination: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  rooms?: number;
  currency: string;
  propertyType?: "any" | "apartment_villa" | "hotel" | "boutique" | "hostel";
  maxTotalPerPerson?: number;
  language?: "en" | "uk";
}

const PARTNER_DOMAINS: ReadonlyArray<{ suffix: string; partner: AffiliatePartner; label: string }> =
  [
    { suffix: "booking.com", partner: "booking", label: "Booking.com" },
    { suffix: "vrbo.com", partner: "vrbo", label: "Vrbo" },
    { suffix: "expedia.com", partner: "expedia", label: "Expedia" },
    { suffix: "hotels.com", partner: "hotels", label: "Hotels.com" },
    { suffix: "agoda.com", partner: "agoda", label: "Agoda" },
    { suffix: "trip.com", partner: "tripcom", label: "Trip.com" },
    { suffix: "airbnb.com", partner: "airbnb", label: "Airbnb" },
    { suffix: "airbnb.co.uk", partner: "airbnb", label: "Airbnb" },
    { suffix: "airbnb.de", partner: "airbnb", label: "Airbnb" },
    { suffix: "airbnb.fr", partner: "airbnb", label: "Airbnb" },
    { suffix: "airbnb.it", partner: "airbnb", label: "Airbnb" },
    { suffix: "airbnb.es", partner: "airbnb", label: "Airbnb" },
  ];

export const ALLOWED_REDIRECT_SUFFIXES: readonly string[] = [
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

function hostMatches(host: string, suffix: string): boolean {
  const lower = host.toLowerCase();
  return lower === suffix || lower.endsWith(`.${suffix}`);
}

export function sanitizeHttpUrl(rawUrl: string | undefined): string | undefined {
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

export function isAllowedPartnerRedirect(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    return ALLOWED_REDIRECT_SUFFIXES.some((s) => hostMatches(parsed.hostname, s));
  } catch {
    return false;
  }
}

export function detectPartnerFromUrl(rawUrl: string | undefined): {
  partner: AffiliatePartner;
  label: string;
} {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return { partner: "custom", label: "Direct Site" };
  try {
    const host = new URL(safe).hostname.toLowerCase();
    for (const entry of PARTNER_DOMAINS) {
      if (hostMatches(host, entry.suffix)) {
        return { partner: entry.partner, label: entry.label };
      }
    }
  } catch {
    // ignore
  }
  return { partner: "custom", label: "Direct Site" };
}

export function computeNights(checkIn?: string, checkOut?: string, fallback = 4): number {
  if (!checkIn || !checkOut) return Math.max(1, fallback);
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return Math.max(1, fallback);
  }
  return Math.max(1, Math.min(30, Math.round((end - start) / 86400000)));
}

export function computeBudgetFit(
  perPersonTotal: number,
  floorCapPerPerson: number | undefined
): { fitStatus: "fits" | "close" | "above"; fitLabel: string } {
  if (!floorCapPerPerson || !Number.isFinite(floorCapPerPerson) || floorCapPerPerson <= 0) {
    return { fitStatus: "fits", fitLabel: "Group option" };
  }
  if (perPersonTotal <= floorCapPerPerson * 0.65) {
    return { fitStatus: "fits", fitLabel: "Fits group budget" };
  }
  if (perPersonTotal <= floorCapPerPerson) {
    return { fitStatus: "close", fitLabel: "Within full trip cap" };
  }
  return { fitStatus: "above", fitLabel: "Above group cap" };
}

function wrapCjDeepLink(
  targetUrl: string,
  params: { pid?: string; linkId?: string; clickHost: string; subId?: string }
): string | null {
  const pid = params.pid?.trim() || "";
  const linkId = params.linkId?.trim() || "";
  if (!/^\d+$/.test(pid) || !/^\d+$/.test(linkId)) return null;
  const cj = new URL(`https://${params.clickHost}/click-${pid}-${linkId}`);
  cj.searchParams.set("url", targetUrl);
  const cleanSub = params.subId?.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  if (cleanSub) cj.searchParams.set("sid", cleanSub);
  return cj.toString();
}

function wrapTravelpayouts(targetUrl: string, marker?: string, subId?: string): string {
  const clean = marker?.trim();
  if (!clean) return targetUrl;
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("marker", clean);
  tp.searchParams.set("u", targetUrl);
  if (subId) tp.searchParams.set("subid", subId.slice(0, 48));
  return tp.toString();
}

const UK_DESTINATION_RE =
  /\b(united kingdom|uk|england|scotland|wales|northern ireland|london|edinburgh|manchester|liverpool|glasgow|belfast|bristol|oxford|cambridge|bath|york|brighton|cornwall|cotswolds|lake district)\b/i;

const DACH_DESTINATION_RE =
  /\b(germany|deutschland|austria|österreich|osterreich|switzerland|schweiz|suisse|berlin|munich|münchen|munchen|hamburg|frankfurt|cologne|köln|koln|stuttgart|dresden|düsseldorf|dusseldorf|leipzig|nuremberg|heidelberg|bavaria|vienna|wien|salzburg|innsbruck|graz|hallstatt|tyrol|tirol|zurich|zürich|geneva|genf|basel|bern|lucerne|luzern|interlaken|zermatt|st\.?\s*moritz|lausanne)\b/i;

function resolveBookingCjLink(
  query: StayQueryInput,
  config: AffiliateEnvConfig
): { linkId: string; clickHost: string } | null {
  const dest = query.destination || "";
  const currency = (query.currency || "").trim().toUpperCase();
  const ukId = config.cjBookingUkLinkId?.trim();
  const dachId = config.cjBookingDachLinkId?.trim();
  const defaultId = config.cjBookingLinkId?.trim();

  if (UK_DESTINATION_RE.test(dest) && ukId) {
    return { linkId: ukId, clickHost: "www.dpbolvw.net" };
  }
  if (DACH_DESTINATION_RE.test(dest) && dachId) {
    return { linkId: dachId, clickHost: "www.anrdoezrs.net" };
  }
  if (currency === "GBP" && ukId) {
    return { linkId: ukId, clickHost: "www.dpbolvw.net" };
  }
  if (currency === "CHF" && dachId) {
    return { linkId: dachId, clickHost: "www.anrdoezrs.net" };
  }
  if (defaultId) {
    return { linkId: defaultId, clickHost: "www.jdoqocy.com" };
  }
  return null;
}

function buildBookingUrl(
  query: StayQueryInput,
  config: AffiliateEnvConfig,
  subId?: string
): string {
  const url = new URL("https://www.booking.com/searchresults.html");
  url.searchParams.set("ss", query.destination.trim());
  url.searchParams.set("group_adults", String(Math.max(1, Math.round(query.guests))));
  url.searchParams.set("no_rooms", String(Math.max(1, query.rooms ?? Math.ceil(query.guests / 2))));
  url.searchParams.set("selected_currency", (query.currency || "EUR").toUpperCase());
  if (query.language === "uk") url.searchParams.set("lang", "uk");
  if (query.checkIn) url.searchParams.set("checkin", query.checkIn);
  if (query.checkOut) url.searchParams.set("checkout", query.checkOut);
  if (query.propertyType === "apartment_villa") {
    url.searchParams.set("nflt", "ht_id=201;ht_id=213");
  }
  if (config.bookingAid?.trim()) {
    url.searchParams.set("aid", config.bookingAid.trim());
    return url.toString();
  }
  const bookingCj = resolveBookingCjLink(query, config);
  const cjWrapped = bookingCj
    ? wrapCjDeepLink(url.toString(), {
        pid: config.cjWebsitePid,
        linkId: bookingCj.linkId,
        clickHost: bookingCj.clickHost,
        subId,
      })
    : null;
  if (cjWrapped) return cjWrapped;
  if (config.useLinksApi) {
    return url.toString();
  }
  if (config.travelpayoutsMarker?.trim()) {
    return wrapTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
  }
  url.searchParams.set("aid", "facie_partner");
  return url.toString();
}

function buildVrboUrl(
  query: StayQueryInput,
  config: AffiliateEnvConfig,
  subId?: string
): string {
  const url = new URL("https://www.vrbo.com/search");
  url.searchParams.set("destination", query.destination.trim());
  url.searchParams.set("adults", String(Math.max(1, Math.round(query.guests))));
  if (query.checkIn) url.searchParams.set("startDate", query.checkIn);
  if (query.checkOut) url.searchParams.set("endDate", query.checkOut);
  if (config.vrboCamref?.trim()) {
    url.searchParams.set("camref", config.vrboCamref.trim());
    return url.toString();
  }
  if (config.useLinksApi) return url.toString();
  return wrapTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
}

function buildExpediaUrl(
  query: StayQueryInput,
  config: AffiliateEnvConfig,
  subId?: string
): string {
  const url = new URL("https://www.expedia.com/Hotel-Search");
  url.searchParams.set("destination", query.destination.trim());
  url.searchParams.set("adults", String(Math.max(1, Math.round(query.guests))));
  if (query.checkIn) url.searchParams.set("startDate", query.checkIn);
  if (query.checkOut) url.searchParams.set("endDate", query.checkOut);
  if (config.expediaAffcid?.trim()) {
    url.searchParams.set("affcid", config.expediaAffcid.trim());
    return url.toString();
  }
  if (config.useLinksApi) return url.toString();
  return wrapTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
}

function buildAgodaUrl(
  query: StayQueryInput,
  config: AffiliateEnvConfig,
  subId?: string
): string {
  const url = new URL("https://www.agoda.com/search");
  url.searchParams.set("textToSearch", query.destination.trim());
  url.searchParams.set("adults", String(Math.max(1, Math.round(query.guests))));
  url.searchParams.set("rooms", String(Math.max(1, query.rooms ?? Math.ceil(query.guests / 2))));
  if (query.checkIn) url.searchParams.set("checkIn", query.checkIn);
  if (query.checkOut) url.searchParams.set("los", String(computeNights(query.checkIn, query.checkOut)));
  if (config.agodaCid?.trim()) {
    url.searchParams.set("cid", config.agodaCid.trim());
    return url.toString();
  }
  const cjWrapped = wrapCjDeepLink(url.toString(), {
    pid: config.cjWebsitePid,
    linkId: config.cjAgodaLinkId,
    clickHost: "www.anrdoezrs.net",
    subId,
  });
  if (cjWrapped) return cjWrapped;
  if (config.useLinksApi) return url.toString();
  return wrapTravelpayouts(url.toString(), config.travelpayoutsMarker, subId);
}

export function buildPartnerSearchLinks(
  query: StayQueryInput,
  config: AffiliateEnvConfig,
  subId?: string
): Array<{
  partner: AffiliatePartner;
  partnerLabel: string;
  tagline: string;
  targetUrl: string;
  monetized: boolean;
}> {
  return [
    {
      partner: "booking",
      partnerLabel: "Booking.com",
      tagline: "Hotels, apartments & free cancellation",
      targetUrl: buildBookingUrl(query, config, subId),
      monetized: true,
    },
    {
      partner: "vrbo",
      partnerLabel: "Vrbo",
      tagline: "Whole villas & group homes (Airbnb alternative)",
      targetUrl: buildVrboUrl(query, config, subId),
      monetized: true,
    },
    {
      partner: "expedia",
      partnerLabel: "Expedia",
      tagline: "Boutique stays & flexible rates",
      targetUrl: buildExpediaUrl(query, config, subId),
      monetized: true,
    },
    {
      partner: "agoda",
      partnerLabel: "Agoda",
      tagline: "Competitive multi-room group deals",
      targetUrl: buildAgodaUrl(query, config, subId),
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

export function buildHotelCompareLinks(
  propertyTitle: string,
  cityName: string,
  query: StayQueryInput,
  config: AffiliateEnvConfig,
  subId?: string
): Array<{ partner: AffiliatePartner; partnerLabel: string; targetUrl: string }> {
  const cleanDest = buildCleanHotelSearchQuery(propertyTitle, cityName);
  const scopedQuery: StayQueryInput = { ...query, destination: cleanDest, propertyType: "any" };
  return [
    {
      partner: "booking",
      partnerLabel: "Booking.com",
      targetUrl: buildBookingUrl(scopedQuery, config, subId),
    },
    {
      partner: "expedia",
      partnerLabel: "Expedia",
      targetUrl: buildExpediaUrl(scopedQuery, config, subId),
    },
    {
      partner: "agoda",
      partnerLabel: "Agoda",
      targetUrl: buildAgodaUrl(scopedQuery, config, subId),
    },
  ];
}

const DEFAULT_NUITEE_WHITELABEL_ORIGIN = "https://stays.facie.name";

export function resolveSafeWhitelabelOrigin(raw: string | undefined): string {
  const trimmed = raw?.trim();
  if (!trimmed) return DEFAULT_NUITEE_WHITELABEL_ORIGIN;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" && isAllowedPartnerRedirect(parsed.origin)) {
      return parsed.origin;
    }
  } catch {
    // Fall back to default Facie Stays Whitelabel origin on malformed input
  }
  return DEFAULT_NUITEE_WHITELABEL_ORIGIN;
}

export function buildNuiteeWhitelabelHotelUrl(params: {
  hotelId: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  roomsCount: number;
  whitelabelOrigin?: string;
}): string {
  const origin = resolveSafeWhitelabelOrigin(params.whitelabelOrigin);
  const safeGuests = Math.max(1, Math.round(params.guests || 1));
  const safeRooms = Math.max(1, Math.min(safeGuests, Math.round(params.roomsCount || 1)));
  const baseAdults = Math.floor(safeGuests / safeRooms);
  const remainder = safeGuests % safeRooms;
  const occupancies = Array.from({ length: safeRooms }, (_, idx) => ({
    adults: baseAdults + (idx < remainder ? 1 : 0),
  }));

  const url = new URL(`${origin}/hotels/${encodeURIComponent(params.hotelId)}`);
  if (params.checkIn) url.searchParams.set("checkin", params.checkIn);
  if (params.checkOut) url.searchParams.set("checkout", params.checkOut);
  url.searchParams.set("occupancies", btoa(JSON.stringify(occupancies)));
  return url.toString();
}

export function createDealId(partner: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36).slice(-4);
  return `dl_${partner.slice(0, 4)}_${stamp}${rand}`;
}
