import type { StayCandidate } from "./affiliate/types";
import { isActiveTransportBooking, readTransportMetadata } from "./transport-helpers";
import type { TripBooking, TripRoom } from "./types";

export type StaySortMode = "fit" | "price" | "rating" | "distance";

export interface StayFilterState {
  fitsCapOnly: boolean;
  freeCancelOnly: boolean;
  breakfastOnly: boolean;
  minRating: number | null;
}

export const DEFAULT_STAY_FILTERS: StayFilterState = {
  fitsCapOnly: false,
  freeCancelOnly: false,
  breakfastOnly: false,
  minRating: null,
};

export type StayAnchorKind = "center" | "hub" | "schedule";

export interface StayMapAnchor {
  id: string;
  kind: StayAnchorKind;
  label: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  dayNumber?: number;
}

export interface BudgetHeadroom {
  floorCapPerPerson: number;
  candidatePerPerson: number;
  deltaPerPerson: number;
  currency: string;
  status: "comfortable" | "tight" | "above";
  percentUsed: number;
  label: string;
}

export type SmartPickBadge =
  | "Best Value"
  | "Top Rated"
  | "Most Flexible"
  | "Closest";

export interface RankedStayCandidate {
  candidate: StayCandidate;
  smartPick?: SmartPickBadge;
  distanceToCenterKm?: number;
  headroom?: BudgetHeadroom;
}

interface CityContextEntry {
  aliases: string[];
  center: { label: string; lat: number; lng: number };
  hubs: Array<{ label: string; lat: number; lng: number }>;
  landmarks?: Array<{ keywords: string[]; label: string; lat: number; lng: number }>;
}

const CITY_CONTEXT_ENTRIES: CityContextEntry[] = [
  {
    aliases: ["budapest"],
    center: { label: "Budapest City Center", lat: 47.4979, lng: 19.0402 },
    hubs: [
      { label: "Budapest Airport (BUD)", lat: 47.4369, lng: 19.2556 },
      { label: "Keleti Railway Station", lat: 47.5003, lng: 19.0839 },
    ],
    landmarks: [
      { keywords: ["buda castle", "fisherman", "castle hill"], label: "Buda Castle", lat: 47.4962, lng: 19.0396 },
      { keywords: ["szechenyi", "széchenyi", "thermal", "bath"], label: "Széchenyi Baths", lat: 47.5187, lng: 19.0823 },
      { keywords: ["parliament", "danube"], label: "Parliament", lat: 47.5071, lng: 19.0457 },
      { keywords: ["ruin bar", "szimpla", "kazinczy", "jewish quarter"], label: "Kazinczy / Jewish Quarter", lat: 47.497, lng: 19.0631 },
    ],
  },
  {
    aliases: ["rome", "roma"],
    center: { label: "Rome Historic Center", lat: 41.9028, lng: 12.4964 },
    hubs: [
      { label: "Fiumicino Airport (FCO)", lat: 41.8003, lng: 12.2389 },
      { label: "Roma Termini Station", lat: 41.9009, lng: 12.502 },
    ],
    landmarks: [
      { keywords: ["colosseum", "forum"], label: "Colosseum", lat: 41.8902, lng: 12.4922 },
      { keywords: ["vatican", "st. peter", "sistine"], label: "Vatican City", lat: 41.9029, lng: 12.4534 },
      { keywords: ["trevi", "pantheon", "navona"], label: "Pantheon & Trevi", lat: 41.8986, lng: 12.4769 },
    ],
  },
  {
    aliases: ["paris"],
    center: { label: "Paris Center (Châtelet)", lat: 48.8566, lng: 2.3522 },
    hubs: [
      { label: "Charles de Gaulle (CDG)", lat: 49.0097, lng: 2.5479 },
      { label: "Gare du Nord", lat: 48.8809, lng: 2.3553 },
    ],
    landmarks: [
      { keywords: ["eiffel"], label: "Eiffel Tower", lat: 48.8584, lng: 2.2945 },
      { keywords: ["louvre"], label: "Louvre Museum", lat: 48.8606, lng: 2.3376 },
      { keywords: ["montmartre", "sacre"], label: "Montmartre", lat: 48.8867, lng: 2.3431 },
    ],
  },
  {
    aliases: ["barcelona"],
    center: { label: "Plaça de Catalunya", lat: 41.387, lng: 2.17 },
    hubs: [
      { label: "Barcelona El Prat (BCN)", lat: 41.2974, lng: 2.0833 },
      { label: "Barcelona Sants Station", lat: 41.3792, lng: 2.1404 },
    ],
    landmarks: [
      { keywords: ["sagrada", "gaudi"], label: "Sagrada Família", lat: 41.4036, lng: 2.1744 },
      { keywords: ["barceloneta", "beach"], label: "Barceloneta", lat: 41.3782, lng: 2.1925 },
      { keywords: ["gothic", "rambla"], label: "Gothic Quarter", lat: 41.3833, lng: 2.1763 },
    ],
  },
  {
    aliases: ["amsterdam"],
    center: { label: "Dam Square Center", lat: 52.3731, lng: 4.8926 },
    hubs: [
      { label: "Schiphol Airport (AMS)", lat: 52.3105, lng: 4.7683 },
      { label: "Amsterdam Centraal", lat: 52.3791, lng: 4.9003 },
    ],
  },
  {
    aliases: ["lisbon", "lisboa"],
    center: { label: "Baixa / Rossio Center", lat: 38.7139, lng: -9.1394 },
    hubs: [
      { label: "Lisbon Airport (LIS)", lat: 38.7742, lng: -9.1342 },
      { label: "Santa Apolónia", lat: 38.7138, lng: -9.1225 },
    ],
  },
  {
    aliases: ["prague", "praha"],
    center: { label: "Old Town Square", lat: 50.0875, lng: 14.4213 },
    hubs: [
      { label: "Václav Havel Airport (PRG)", lat: 50.1008, lng: 14.26 },
      { label: "Praha hl.n. Station", lat: 50.0831, lng: 14.4352 },
    ],
  },
  {
    aliases: ["vienna", "wien"],
    center: { label: "Stephansplatz Center", lat: 48.2082, lng: 16.3738 },
    hubs: [
      { label: "Vienna Airport (VIE)", lat: 48.1103, lng: 16.5697 },
      { label: "Wien Hauptbahnhof", lat: 48.1852, lng: 16.3761 },
    ],
  },
  {
    aliases: ["berlin"],
    center: { label: "Mitte / Alexanderplatz", lat: 52.52, lng: 13.405 },
    hubs: [
      { label: "Berlin Brandenburg (BER)", lat: 52.3667, lng: 13.5033 },
      { label: "Berlin Hauptbahnhof", lat: 52.5251, lng: 13.3694 },
    ],
  },
  {
    aliases: ["london"],
    center: { label: "Soho / Covent Garden", lat: 51.5115, lng: -0.1235 },
    hubs: [
      { label: "Heathrow Airport (LHR)", lat: 51.47, lng: -0.4543 },
      { label: "St Pancras International", lat: 51.5315, lng: -0.1261 },
    ],
  },
  {
    aliases: ["madrid"],
    center: { label: "Puerta del Sol", lat: 40.4168, lng: -3.7038 },
    hubs: [
      { label: "Madrid-Barajas (MAD)", lat: 40.4983, lng: -3.5676 },
      { label: "Atocha Station", lat: 40.4065, lng: -3.6897 },
    ],
  },
  {
    aliases: ["milan", "milano"],
    center: { label: "Duomo Center", lat: 45.4642, lng: 9.19 },
    hubs: [
      { label: "Malpensa Airport (MXP)", lat: 45.6301, lng: 8.7255 },
      { label: "Milano Centrale", lat: 45.4859, lng: 9.2043 },
    ],
  },
  {
    aliases: ["zermatt"],
    center: { label: "Zermatt Village Center", lat: 46.0207, lng: 7.7491 },
    hubs: [{ label: "Zermatt Bahnhof", lat: 46.0244, lng: 7.748 }],
  },
  {
    aliases: ["chamonix"],
    center: { label: "Chamonix-Mont-Blanc Center", lat: 45.9237, lng: 6.8694 },
    hubs: [{ label: "Geneva Airport (GVA)", lat: 46.237, lng: 6.1092 }],
  },
  {
    aliases: ["st. anton", "st anton", "arlberg"],
    center: { label: "St. Anton Center", lat: 47.1296, lng: 10.2682 },
    hubs: [{ label: "Innsbruck Airport (INN)", lat: 47.2602, lng: 11.344 }],
  },
  {
    aliases: ["munich", "münchen", "munchen"],
    center: { label: "Marienplatz Center", lat: 48.1374, lng: 11.5755 },
    hubs: [
      { label: "Munich Airport (MUC)", lat: 48.3537, lng: 11.775 },
      { label: "München Hauptbahnhof", lat: 48.1402, lng: 11.56 },
    ],
  },
  {
    aliases: ["zurich", "zürich"],
    center: { label: "Zürich Altstadt", lat: 47.3769, lng: 8.5417 },
    hubs: [
      { label: "Zurich Airport (ZRH)", lat: 47.4582, lng: 8.5555 },
      { label: "Zürich HB Station", lat: 47.3779, lng: 8.5402 },
    ],
  },
  {
    aliases: ["warsaw", "warszawa"],
    center: { label: "Warsaw City Center", lat: 52.2297, lng: 21.0122 },
    hubs: [
      { label: "Warsaw Chopin Airport (WAW)", lat: 52.1657, lng: 20.9671 },
      { label: "Warszawa Centralna", lat: 52.2289, lng: 21.0033 },
    ],
  },
  {
    aliases: ["krakow", "kraków"],
    center: { label: "Main Market Square", lat: 50.0619, lng: 19.9368 },
    hubs: [
      { label: "Kraków Airport (KRK)", lat: 50.0777, lng: 19.7848 },
      { label: "Kraków Główny Station", lat: 50.0686, lng: 19.9478 },
    ],
  },
  {
    aliases: ["athens", "athina"],
    center: { label: "Syntagma Square", lat: 37.9755, lng: 23.7348 },
    hubs: [
      { label: "Athens Airport (ATH)", lat: 37.9364, lng: 23.9445 },
      { label: "Piraeus Port / Larissa Station", lat: 37.9922, lng: 23.7208 },
    ],
  },
  {
    aliases: ["tokyo"],
    center: { label: "Shinjuku / Shibuya", lat: 35.6895, lng: 139.6917 },
    hubs: [
      { label: "Haneda Airport (HND)", lat: 35.5494, lng: 139.7798 },
      { label: "Tokyo Station", lat: 35.6812, lng: 139.7671 },
    ],
  },
];

function formatCurrencySymbol(currency: string): string {
  const upper = currency.toUpperCase();
  if (upper === "EUR") return "€";
  if (upper === "USD") return "$";
  if (upper === "GBP") return "£";
  return `${upper} `;
}

export function computeHaversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function hasFreeCancellation(candidate: StayCandidate): boolean {
  return Boolean(candidate.isRefundable || candidate.freeCancellationUntil);
}

export function hasBreakfastIncluded(candidate: StayCandidate): boolean {
  if (candidate.breakfastIncluded) return true;
  if (candidate.boardName && /breakfast|\bbb\b/i.test(candidate.boardName)) {
    return true;
  }
  return candidate.amenities.some((amenity) => /breakfast/i.test(amenity));
}

export function computeBudgetHeadroom(
  perPersonTotal: number,
  floorCapPerPerson: number | undefined,
  currency: string
): BudgetHeadroom | undefined {
  if (!floorCapPerPerson || floorCapPerPerson <= 0 || !Number.isFinite(perPersonTotal)) {
    return undefined;
  }
  const deltaPerPerson = Math.round(floorCapPerPerson - perPersonTotal);
  const percentUsed = Math.max(0, Math.round((perPersonTotal / floorCapPerPerson) * 100));
  const status: BudgetHeadroom["status"] =
    perPersonTotal <= floorCapPerPerson * 0.85
      ? "comfortable"
      : perPersonTotal <= floorCapPerPerson
        ? "tight"
        : "above";
  const sym = formatCurrencySymbol(currency);
  const label =
    status === "above"
      ? `${sym}${Math.abs(deltaPerPerson)} over cap`
      : deltaPerPerson === 0
        ? "Right at cap"
        : `${sym}${deltaPerPerson} under cap`;

  return {
    floorCapPerPerson,
    candidatePerPerson: perPersonTotal,
    deltaPerPerson,
    currency,
    status,
    percentUsed,
    label,
  };
}

function findMatchingCityContext(
  destination: string,
  trip: Pick<TripRoom, "locationSummary" | "regionLabel">
): CityContextEntry | undefined {
  const haystack = `${destination} ${trip.locationSummary} ${trip.regionLabel}`.toLowerCase();
  return CITY_CONTEXT_ENTRIES.find((entry) =>
    entry.aliases.some((alias) => haystack.includes(alias))
  );
}

function resolveTransportHint(trip: Pick<TripRoom, "transportLegs">, hubLabel: string): string | undefined {
  const firstToken = hubLabel.toLowerCase().split(/[\s(/]+/)[0];
  if (!firstToken) return undefined;
  const match = trip.transportLegs.find((leg) =>
    `${leg.fromLabel} ${leg.toLabel} ${leg.routeNotes}`.toLowerCase().includes(firstToken)
  );
  return match ? `In transport plan (${match.fromLabel} → ${match.toLabel})` : undefined;
}

const RAIL_HUB_PATTERN =
  /station|bahnhof|hauptbahnhof|centraal|centrale|centralna|główny|gare|pancras|termini|atocha|apolónia|hb\b/i;

const GENERIC_HUB_TOKENS = new Set([
  "airport",
  "station",
  "international",
  "railway",
  "central",
  "main",
]);

function bookingMatchesHub(
  booking: TripBooking,
  hubLabel: string,
  cityAliases: readonly string[]
): boolean {
  const meta = readTransportMetadata(booking);
  const haystack = [
    booking.title,
    booking.locationLabel,
    meta.originLabel,
    meta.destinationLabel,
    meta.notes,
  ]
    .join(" ")
    .toLowerCase();

  const isAirportHub = /airport|\([A-Z]{3}\)/.test(hubLabel);
  const isRailHub = RAIL_HUB_PATTERN.test(hubLabel);

  const iataMatch = hubLabel.match(/\(([A-Z]{3})\)/);
  if (iataMatch) {
    const code = iataMatch[1].toLowerCase();
    if (new RegExp(`\\b${code}\\b`, "i").test(haystack)) return true;
  }

  const cityAliasSet = new Set(cityAliases.map((a) => a.toLowerCase()));
  const hubTokens = hubLabel
    .toLowerCase()
    .replaceAll(/\([^)]*\)/g, "")
    .split(/[\s/,-]+/)
    .filter(
      (token) =>
        token.length >= 4 && !GENERIC_HUB_TOKENS.has(token) && !cityAliasSet.has(token)
    );
  if (hubTokens.some((token) => haystack.includes(token))) return true;

  if (booking.category === "flight" && isAirportHub) return true;
  if (booking.category === "train" && isRailHub) return true;
  return false;
}

function formatBookingHubSubtitle(booking: TripBooking): string {
  const meta = readTransportMetadata(booking);
  const timePart =
    meta.departureTimeLocal && meta.arrivalTimeLocal
      ? `${meta.departureTimeLocal} → ${meta.arrivalTimeLocal}`
      : meta.arrivalTimeLocal || meta.departureTimeLocal;
  const descriptor = meta.carrierNumber
    ? `${booking.provider ? `${booking.provider} ` : ""}${meta.carrierNumber}`.trim()
    : booking.title;
  const modeLabel = booking.category.charAt(0).toUpperCase() + booking.category.slice(1);
  return timePart
    ? `Booked ${modeLabel}: ${descriptor} (${timePart})`
    : `Booked ${modeLabel}: ${descriptor}`;
}

function resolveBookingHubHint(
  bookings: readonly TripBooking[] | undefined,
  hubLabel: string,
  cityAliases: readonly string[]
): string | undefined {
  if (!bookings || bookings.length === 0) return undefined;
  const activeTransport = bookings.filter(isActiveTransportBooking);
  const match = activeTransport.find((booking) =>
    bookingMatchesHub(booking, hubLabel, cityAliases)
  );
  return match ? formatBookingHubSubtitle(match) : undefined;
}

export function resolveCityContextAnchors(
  trip: Pick<TripRoom, "locationSummary" | "regionLabel" | "transportLegs" | "itinerary"> &
    Partial<Pick<TripRoom, "bookings">>,
  destination: string,
  candidates: StayCandidate[]
): StayMapAnchor[] {
  const anchors: StayMapAnchor[] = [];
  const city = findMatchingCityContext(destination, trip);

  if (city) {
    anchors.push({
      id: "anchor-center",
      kind: "center",
      label: city.center.label,
      subtitle: "Trip center reference",
      latitude: city.center.lat,
      longitude: city.center.lng,
    });
    const hubAnchors = city.hubs.map((hub, idx) => {
      const bookingHint = resolveBookingHubHint(trip.bookings, hub.label, city.aliases);
      return {
        matchedBooking: Boolean(bookingHint),
        anchor: {
          id: `anchor-hub-${idx}`,
          kind: "hub" as const,
          label: hub.label,
          subtitle:
            bookingHint ?? resolveTransportHint(trip, hub.label) ?? "Arrival / departure hub",
          latitude: hub.lat,
          longitude: hub.lng,
        },
      };
    });
    hubAnchors
      .sort((a, b) => Number(b.matchedBooking) - Number(a.matchedBooking))
      .forEach((entry) => anchors.push(entry.anchor));

    const addedLandmarkIds = new Set<string>();
    for (const day of trip.itinerary) {
      for (const activity of day.activities) {
        const text = `${activity.title} ${activity.location}`.toLowerCase();
        const landmark = city.landmarks?.find((lm) =>
          lm.keywords.some((kw) => text.includes(kw))
        );
        if (landmark && !addedLandmarkIds.has(landmark.label) && addedLandmarkIds.size < 4) {
          addedLandmarkIds.add(landmark.label);
          anchors.push({
            id: `anchor-schedule-${day.day}-${addedLandmarkIds.size}`,
            kind: "schedule",
            label: activity.title || landmark.label,
            subtitle: `Day ${day.day} plan`,
            latitude: landmark.lat,
            longitude: landmark.lng,
            dayNumber: day.day,
          });
        }
      }
    }
    return anchors;
  }

  const withCoords = candidates.filter(
    (c) => typeof c.latitude === "number" && typeof c.longitude === "number"
  );
  if (withCoords.length > 0) {
    const avgLat =
      withCoords.reduce((sum, c) => sum + (c.latitude ?? 0), 0) / withCoords.length;
    const avgLng =
      withCoords.reduce((sum, c) => sum + (c.longitude ?? 0), 0) / withCoords.length;
    anchors.push({
      id: "anchor-center",
      kind: "center",
      label: `${destination || trip.locationSummary || "Destination"} center`,
      subtitle: "Derived from stay results",
      latitude: avgLat,
      longitude: avgLng,
    });
  }

  return anchors;
}

function computeSmartFitScore(
  candidate: StayCandidate,
  floorCap: number | undefined,
  distanceKm: number | undefined
): number {
  const fitPoints =
    candidate.fitStatus === "fits" ? 45 : candidate.fitStatus === "close" ? 20 : -25;
  const ratingPoints = (candidate.rating ?? 7.5) * 4;
  const flexPoints = (hasFreeCancellation(candidate) ? 8 : 0) + (hasBreakfastIncluded(candidate) ? 5 : 0);
  const distPoints = distanceKm !== undefined ? Math.max(0, 12 - distanceKm * 2) : 0;
  const headroomPoints =
    floorCap && floorCap > 0 && candidate.perPersonTotal <= floorCap
      ? ((floorCap - candidate.perPersonTotal) / floorCap) * 14
      : 0;
  return fitPoints + ratingPoints + flexPoints + distPoints + headroomPoints;
}

function assignBadgesMap(
  entries: RankedStayCandidate[],
  floorCap: number | undefined
): Map<string, SmartPickBadge> {
  const badgeMap = new Map<string, SmartPickBadge>();
  if (entries.length === 0) return badgeMap;

  const bestValue = [...entries]
    .filter((item) => item.candidate.fitStatus !== "above")
    .sort((a, b) => {
      const scoreDiff =
        computeSmartFitScore(b.candidate, floorCap, b.distanceToCenterKm) -
        computeSmartFitScore(a.candidate, floorCap, a.distanceToCenterKm);
      return scoreDiff;
    })[0];
  if (bestValue) badgeMap.set(bestValue.candidate.id, "Best Value");

  const topRated = [...entries]
    .filter(
      (item) => !badgeMap.has(item.candidate.id) && (item.candidate.rating ?? 0) >= 8.5
    )
    .sort((a, b) => (b.candidate.rating ?? 0) - (a.candidate.rating ?? 0))[0];
  if (topRated) badgeMap.set(topRated.candidate.id, "Top Rated");

  const mostFlexible = [...entries].find(
    (item) =>
      !badgeMap.has(item.candidate.id) &&
      hasFreeCancellation(item.candidate) &&
      hasBreakfastIncluded(item.candidate)
  ) ??
    entries.find(
      (item) => !badgeMap.has(item.candidate.id) && hasFreeCancellation(item.candidate)
    );
  if (mostFlexible) badgeMap.set(mostFlexible.candidate.id, "Most Flexible");

  const closest = [...entries]
    .filter(
      (item) =>
        !badgeMap.has(item.candidate.id) &&
        typeof item.distanceToCenterKm === "number" &&
        item.distanceToCenterKm <= 4
    )
    .sort((a, b) => (a.distanceToCenterKm ?? 999) - (b.distanceToCenterKm ?? 999))[0];
  if (closest) badgeMap.set(closest.candidate.id, "Closest");

  return badgeMap;
}

export function scoreAndFilterStayCandidates(
  candidates: StayCandidate[],
  options: {
    sortMode: StaySortMode;
    filters: StayFilterState;
    floorCapPerPerson?: number;
    anchors?: StayMapAnchor[];
  }
): RankedStayCandidate[] {
  const center = options.anchors?.find((anchor) => anchor.kind === "center");
  const enriched: RankedStayCandidate[] = candidates.map((candidate) => {
    const distanceToCenterKm =
      center && typeof candidate.latitude === "number" && typeof candidate.longitude === "number"
        ? computeHaversineKm(
            candidate.latitude,
            candidate.longitude,
            center.latitude,
            center.longitude
          )
        : undefined;
    const headroom = computeBudgetHeadroom(
      candidate.perPersonTotal,
      options.floorCapPerPerson,
      candidate.currency
    );
    return { candidate, distanceToCenterKm, headroom };
  });

  const badgeMap = assignBadgesMap(enriched, options.floorCapPerPerson);

  const filtered = enriched
    .map((entry) => ({
      ...entry,
      smartPick: badgeMap.get(entry.candidate.id),
    }))
    .filter(({ candidate }) => {
      if (options.filters.fitsCapOnly && candidate.fitStatus !== "fits") return false;
      if (options.filters.freeCancelOnly && !hasFreeCancellation(candidate)) return false;
      if (options.filters.breakfastOnly && !hasBreakfastIncluded(candidate)) return false;
      if (
        options.filters.minRating !== null &&
        (candidate.rating ?? 0) < options.filters.minRating
      ) {
        return false;
      }
      return true;
    });

  return filtered.sort((a, b) => {
    if (options.sortMode === "price") {
      return a.candidate.perPersonTotal - b.candidate.perPersonTotal;
    }
    if (options.sortMode === "rating") {
      return (b.candidate.rating ?? 0) - (a.candidate.rating ?? 0);
    }
    if (options.sortMode === "distance") {
      return (a.distanceToCenterKm ?? 999) - (b.distanceToCenterKm ?? 999);
    }
    return (
      computeSmartFitScore(
        b.candidate,
        options.floorCapPerPerson,
        b.distanceToCenterKm
      ) -
      computeSmartFitScore(
        a.candidate,
        options.floorCapPerPerson,
        a.distanceToCenterKm
      )
    );
  });
}
