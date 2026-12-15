"use node";

import { createHmac } from "node:crypto";
import { actionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import {
  buildHotelCompareLinks,
  buildNuiteeWhitelabelHotelUrl,
  buildPartnerSearchLinks,
  computeBudgetFit,
  computeNights,
  createDealId,
  isAllowedPartnerRedirect,
  resolveSafeWhitelabelOrigin,
  type AffiliateEnvConfig,
  type AffiliatePartner,
  type StayQueryInput,
} from "./affiliateLinks";
import { buildNuiteeSsoRequestBody, sanitizeSafeGoFallbackPath } from "./staysSsoHelpers";
import { monetizeUrlsWithTravelpayouts, readTravelpayoutsLinksConfig } from "./travelpayouts";

export interface NormalizedCompareLink {
  partner: AffiliatePartner;
  partnerLabel: string;
  dealId: string;
  goPath: string;
}

export interface NormalizedStayCandidate {
  id: string;
  title: string;
  provider: AffiliatePartner;
  providerLabel: string;
  propertyType: string;
  locationLabel: string;
  imageUrl?: string;
  rating?: number;
  reviewCount?: number;
  totalCost: number;
  pricePerNight: number;
  perPersonTotal: number;
  nights: number;
  currency: string;
  guestCapacity: number;
  freeCancellationUntil?: string;
  amenities: string[];
  latitude?: number;
  longitude?: number;
  boardName?: string;
  breakfastIncluded?: boolean;
  isRefundable?: boolean;
  fitStatus: "fits" | "close" | "above";
  fitLabel: string;
  dealId: string;
  goPath: string;
  compareLinks: NormalizedCompareLink[];
  externalUrl?: string;
  isLivePrice: boolean;
  priceCheckedAt: number;
}

export interface NormalizedPartnerLink {
  partner: AffiliatePartner;
  partnerLabel: string;
  tagline: string;
  dealId: string;
  goPath: string;
  targetUrl: string;
  monetized: boolean;
}

export interface StaySearchOutput {
  query: StayQueryInput;
  nights: number;
  sourceMode: "live_api" | "affiliate_deeplinks";
  isSandbox: boolean;
  candidates: NormalizedStayCandidate[];
  partnerLinks: NormalizedPartnerLink[];
  checkedAt: number;
}

export interface DealToPersist {
  dealId: string;
  tripId?: string;
  tripSlug?: string;
  partner: string;
  targetUrl: string;
  searchSummary?: string;
  expiresAt: number;
}

export interface RoomContextForSearch {
  tripSlug: string;
  title: string;
  currency: string;
  floorCapPerPerson: number;
  activeMemberCount: number;
  expectedGroupSize: number;
  confirmedDestination?: string;
  confirmedDateRange?: { start: string; end: string };
  destinations: Array<{ name: string; votes: number; estimatedCostPerPerson: number }>;
  windows: Array<{ label: string; start?: string; end?: string; locked: boolean }>;
}

const getAnonymizedRoomContextRef = makeFunctionReference<
  "query",
  { tripId: string },
  RoomContextForSearch
>("aiHelpers:getAnonymizedRoomContext");

const getMeRef = makeFunctionReference<
  "query",
  Record<string, never>,
  { userId: string; email: string | null; name: string | null; locale?: "en" | "uk" | null } | null
>("users:getMe");

export const createAffiliateDealsRef = makeFunctionReference<
  "mutation",
  { deals: DealToPersist[] },
  void
>("telemetry:createAffiliateDeals");

interface LiteApiHotelSummary {
  id: string;
  name: string;
  address?: string;
  city?: string;
  main_photo?: string;
  stars?: number;
  rating?: number;
  reviewCount?: number;
  latitude?: number;
  longitude?: number;
}

interface LiteApiRateItem {
  hotelId?: string;
  roomTypes?: Array<{
    offerRetailRate?: { amount?: number; currency?: string };
    rates?: Array<{
      boardName?: string;
      boardType?: string;
      retailRate?: { total?: Array<{ amount?: number; currency?: string }> };
      cancellationPolicies?: {
        refundableTag?: string;
        cancelPolicyInfos?: Array<{ cancelTime?: string }>;
      };
    }>;
  }>;
}

function readAffiliateEnvConfig(): AffiliateEnvConfig {
  return {
    travelpayoutsMarker: process.env.TRAVELPAYOUTS_MARKER,
    useLinksApi: Boolean(readTravelpayoutsLinksConfig()),
    cjWebsitePid: process.env.CJ_WEBSITE_PID,
    cjAgodaLinkId: process.env.CJ_AGODA_LINK_ID,
    cjBookingLinkId: process.env.CJ_BOOKING_LINK_ID,
    cjBookingUkLinkId: process.env.CJ_BOOKING_UK_LINK_ID,
    cjBookingDachLinkId: process.env.CJ_BOOKING_DACH_LINK_ID,
    bookingAid: process.env.BOOKING_AFFILIATE_AID,
    vrboCamref: process.env.VRBO_CAMREF,
    expediaAffcid: process.env.EXPEDIA_AFFCID,
    agodaCid: process.env.AGODA_CID,
  };
}

async function resolveLiteApiPlaceId(apiKey: string, queryText: string): Promise<string | null> {
  const url = new URL("https://api.liteapi.travel/v3.0/data/places");
  url.searchParams.set("textQuery", queryText);
  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { "X-API-Key": apiKey, accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    console.warn("[staysSearch] LiteAPI places lookup failed:", res.status);
    return null;
  }
  const json = (await res.json()) as { data?: Array<{ placeId?: string }> };
  return json.data?.find((p) => typeof p.placeId === "string" && p.placeId)?.placeId ?? null;
}

async function fetchLiteApiHotels(apiKey: string, destination: string): Promise<LiteApiHotelSummary[]> {
  const placeId = await resolveLiteApiPlaceId(apiKey, destination);
  if (!placeId) return [];

  const listUrl = new URL("https://api.liteapi.travel/v3.0/data/hotels");
  listUrl.searchParams.set("placeId", placeId);
  listUrl.searchParams.set("limit", "25");
  const res = await fetch(listUrl.toString(), {
    method: "GET",
    headers: { "X-API-Key": apiKey, accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) {
    console.warn("[staysSearch] LiteAPI hotels lookup failed:", res.status);
    return [];
  }
  const json = (await res.json()) as { data?: LiteApiHotelSummary[] };
  return (json.data ?? []).filter((h) => h.id && h.name).slice(0, 20);
}

async function fetchLiteApiRates(
  apiKey: string,
  hotelIds: string[],
  query: StayQueryInput,
  roomsCount: number
): Promise<LiteApiRateItem[]> {
  const baseAdults = Math.floor(query.guests / roomsCount);
  const extraAdults = query.guests % roomsCount;
  const occupancies = Array.from({ length: roomsCount }, (_, idx) => ({
    adults: Math.max(1, baseAdults + (idx < extraAdults ? 1 : 0)),
  }));
  const res = await fetch("https://api.liteapi.travel/v3.0/hotels/rates", {
    method: "POST",
    headers: {
      "X-API-Key": apiKey,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      hotelIds,
      checkin: query.checkIn,
      checkout: query.checkOut,
      currency: (query.currency || "EUR").toUpperCase(),
      guestNationality: "DE",
      occupancies,
      maxRatesPerHotel: 1,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    console.warn("[staysSearch] LiteAPI rates lookup failed:", res.status);
    return [];
  }
  const json = (await res.json()) as { data?: LiteApiRateItem[] };
  return json.data ?? [];
}

function isBreakfastBoard(boardType?: string, boardName?: string): boolean {
  if (boardType && /^(BB|HB|FB|AI)$/i.test(boardType)) return true;
  return Boolean(boardName && /breakfast|half board|full board|all inclusive/i.test(boardName));
}

function extractCancellationPolicy(
  policies: { refundableTag?: string; cancelPolicyInfos?: Array<{ cancelTime?: string }> } | undefined
) {
  if (!policies) return { cancelTime: undefined, isRefundable: false };
  const infos = policies.cancelPolicyInfos;
  return {
    cancelTime: infos && infos.length > 0 ? infos[0].cancelTime : undefined,
    isRefundable: policies.refundableTag === "RFN",
  };
}

function extractLiteRateDetails(item: LiteApiRateItem) {
  const firstRoom = item.roomTypes && item.roomTypes.length > 0 ? item.roomTypes[0] : undefined;
  const firstRate =
    firstRoom && firstRoom.rates && firstRoom.rates.length > 0 ? firstRoom.rates[0] : undefined;
  const totalArr = firstRate && firstRate.retailRate ? firstRate.retailRate.total : undefined;
  const fallbackAmount = totalArr && totalArr.length > 0 ? totalArr[0].amount : undefined;
  const rawAmount =
    firstRoom && firstRoom.offerRetailRate ? firstRoom.offerRetailRate.amount : fallbackAmount;
  const { cancelTime, isRefundable } = extractCancellationPolicy(
    firstRate ? firstRate.cancellationPolicies : undefined
  );
  const boardName = firstRate ? firstRate.boardName : undefined;
  const breakfastIncluded = isBreakfastBoard(
    firstRate ? firstRate.boardType : undefined,
    boardName
  );
  return { rawAmount, cancelTime, isRefundable, boardName, breakfastIncluded };
}

interface MappedLiteCandidate {
  candidate: NormalizedStayCandidate;
  deals: Array<{ dealId: string; partner: string; targetUrl: string; summary: string }>;
}

function mapLiteRateToCandidate(params: {
  item: LiteApiRateItem;
  meta: LiteApiHotelSummary;
  query: StayQueryInput;
  nights: number;
  roomsCount: number;
  cityName: string;
  floorCapPerPerson: number;
  config: AffiliateEnvConfig;
  tripSlug: string;
  isSandbox: boolean;
  now: number;
}): MappedLiteCandidate | null {
  const { rawAmount, cancelTime, isRefundable, boardName, breakfastIncluded } =
    extractLiteRateDetails(params.item);
  if (typeof rawAmount !== "number" || !Number.isFinite(rawAmount) || rawAmount <= 0) {
    return null;
  }

  const totalCost = Math.round(rawAmount * 100) / 100;
  const perPersonTotal = Math.round((totalCost / Math.max(1, params.query.guests)) * 100) / 100;
  const fit = computeBudgetFit(perPersonTotal, params.floorCapPerPerson);
  const roomLabel = `${params.roomsCount} ${params.roomsCount === 1 ? "room" : "rooms"}`;
  const rawCompare = buildHotelCompareLinks(
    params.meta.name,
    params.cityName,
    params.query,
    params.config,
    params.tripSlug
  );
  const linksWithWhitelabel = !params.isSandbox
    ? [
        {
          partner: "liteapi" as const,
          partnerLabel: "Facie Stays",
          targetUrl: buildNuiteeWhitelabelHotelUrl({
            hotelId: params.meta.id,
            checkIn: params.query.checkIn,
            checkOut: params.query.checkOut,
            guests: params.query.guests,
            roomsCount: params.roomsCount,
            whitelabelOrigin: process.env.LITEAPI_WHITELABEL_URL,
          }),
        },
        ...rawCompare,
      ]
    : rawCompare;
  const deals = linksWithWhitelabel.map((link) => ({
    dealId: createDealId(link.partner),
    partner: link.partner,
    targetUrl: link.targetUrl,
    summary: params.meta.name,
  }));
  const compareLinks: NormalizedCompareLink[] = linksWithWhitelabel.map((link, idx) => ({
    partner: link.partner,
    partnerLabel: link.partnerLabel,
    dealId: deals[idx].dealId,
    goPath: `/api/go/${deals[idx].dealId}`,
  }));
  const primaryDealId = deals[0].dealId;
  const stars = params.meta.stars ?? 0;

  return {
    deals,
    candidate: {
      id: `lite_${params.meta.id}`,
      title: params.meta.name,
      provider: "liteapi",
      providerLabel: params.isSandbox ? "LiteAPI · Sandbox Rate" : "Facie Stays · Live Rate",
      propertyType: stars >= 4 ? "Boutique Hotel" : "Hotel & Suites",
      locationLabel: params.meta.address || params.meta.city || params.query.destination,
      imageUrl: params.meta.main_photo,
      rating: typeof params.meta.rating === "number" ? Math.round(params.meta.rating * 10) / 10 : undefined,
      reviewCount: params.meta.reviewCount,
      totalCost,
      pricePerNight: Math.round((totalCost / params.nights) * 100) / 100,
      perPersonTotal,
      nights: params.nights,
      currency: params.query.currency.toUpperCase(),
      guestCapacity: params.query.guests,
      freeCancellationUntil: cancelTime ? cancelTime.slice(0, 10) : undefined,
      amenities: [
        ...(isRefundable ? ["Free cancellation"] : []),
        ...(breakfastIncluded ? ["Breakfast included"] : []),
        roomLabel,
      ],
      latitude: typeof params.meta.latitude === "number" ? params.meta.latitude : undefined,
      longitude: typeof params.meta.longitude === "number" ? params.meta.longitude : undefined,
      boardName,
      breakfastIncluded,
      isRefundable,
      fitStatus: fit.fitStatus,
      fitLabel: fit.fitLabel,
      dealId: primaryDealId,
      goPath: `/api/go/${primaryDealId}`,
      compareLinks,
      isLivePrice: true,
      priceCheckedAt: params.now,
    },
  };
}

async function queryLiteApiStays(
  query: StayQueryInput,
  nights: number,
  floorCapPerPerson: number,
  config: AffiliateEnvConfig,
  tripSlug: string
): Promise<{ items: MappedLiteCandidate[]; isSandbox: boolean }> {
  const apiKey = process.env.LITEAPI_API_KEY?.trim();
  const isSandbox = Boolean(apiKey?.startsWith("sand_"));
  if (!apiKey || !query.checkIn || !query.checkOut) return { items: [], isSandbox };
  try {
    const cityName = query.destination.split(",")[0]?.trim() || query.destination.trim();
    const hotels = await fetchLiteApiHotels(apiKey, query.destination.trim());
    if (hotels.length === 0) return { items: [], isSandbox };

    const roomsCount = Math.max(1, query.rooms ?? Math.ceil(query.guests / 2));
    const rateItems = await fetchLiteApiRates(
      apiKey,
      hotels.map((h) => h.id),
      query,
      roomsCount
    );
    const byId = new Map(hotels.map((h) => [h.id, h]));
    const now = Date.now();
    const mapped: MappedLiteCandidate[] = [];

    for (const item of rateItems) {
      const meta = item.hotelId ? byId.get(item.hotelId) : undefined;
      if (!meta) continue;
      const entry = mapLiteRateToCandidate({
        item,
        meta,
        query,
        nights,
        roomsCount,
        cityName,
        floorCapPerPerson,
        config,
        tripSlug,
        isSandbox,
        now,
      });
      if (entry) mapped.push(entry);
    }

    return {
      isSandbox,
      items: mapped.sort((a, b) => a.candidate.perPersonTotal - b.candidate.perPersonTotal).slice(0, 15),
    };
  } catch (err) {
    console.warn("[staysSearch] LiteAPI error:", err instanceof Error ? err.message : "unknown");
    return { items: [], isSandbox };
  }
}

function pickRoomDefaults(room: RoomContextForSearch) {
  const lockedWindow = room.windows.find((w) => w.locked) ?? room.windows[0];
  const topDestination = [...room.destinations].sort((a, b) => b.votes - a.votes)[0]?.name;
  return {
    destination: room.confirmedDestination || topDestination || room.title,
    checkIn: room.confirmedDateRange?.start ?? lockedWindow?.start,
    checkOut: room.confirmedDateRange?.end ?? lockedWindow?.end,
    guests: Math.max(room.activeMemberCount, room.expectedGroupSize, 2),
    currency: (room.currency || "EUR").toUpperCase(),
  };
}

function resolveStayQuery(
  room: RoomContextForSearch,
  overrides: Partial<StayQueryInput>
): { query: StayQueryInput; nights: number } {
  const defaults = pickRoomDefaults(room);
  const checkIn = overrides.checkIn?.trim() || defaults.checkIn;
  const checkOut = overrides.checkOut?.trim() || defaults.checkOut;
  const guests = Math.max(1, Math.min(30, Math.round(overrides.guests ?? defaults.guests)));
  const nights = computeNights(checkIn, checkOut, 4);

  return {
    nights,
    query: {
      destination: overrides.destination?.trim() || defaults.destination,
      checkIn,
      checkOut,
      guests,
      rooms: Math.max(
        1,
        Math.min(10, guests, Math.round(overrides.rooms ?? Math.max(1, Math.ceil(guests / 2))))
      ),
      currency: (overrides.currency || defaults.currency).toUpperCase(),
      propertyType: overrides.propertyType ?? "any",
      maxTotalPerPerson: overrides.maxTotalPerPerson ?? room.floorCapPerPerson,
      language: overrides.language,
    },
  };
}

export async function runStaySearchForRoom(
  persistDeals: (deals: DealToPersist[]) => Promise<void>,
  tripId: string,
  room: RoomContextForSearch,
  overrides: Partial<StayQueryInput>
): Promise<StaySearchOutput> {
  const { query, nights } = resolveStayQuery(room, overrides);
  const config = readAffiliateEnvConfig();
  const now = Date.now();
  const expiresAt = now + 90 * 86400000;
  const searchSummary = `${query.destination}${query.checkIn ? ` · ${query.checkIn}` : ""} · ${query.guests} guests`;

  const dealsToStore: DealToPersist[] = [];
  const partnerLinks: NormalizedPartnerLink[] = buildPartnerSearchLinks(
    query,
    config,
    room.tripSlug
  ).map((link) => {
    const dealId = createDealId(link.partner);
    dealsToStore.push({
      dealId,
      tripId,
      tripSlug: room.tripSlug,
      partner: link.partner,
      targetUrl: link.targetUrl,
      searchSummary,
      expiresAt,
    });
    return { ...link, dealId, goPath: `/api/go/${dealId}` };
  });

  const { items: liveResults, isSandbox } = await queryLiteApiStays(
    query,
    nights,
    room.floorCapPerPerson,
    config,
    room.tripSlug
  );
  for (const item of liveResults) {
    for (const deal of item.deals) {
      dealsToStore.push({
        dealId: deal.dealId,
        tripId,
        tripSlug: room.tripSlug,
        partner: deal.partner,
        targetUrl: deal.targetUrl,
        searchSummary: deal.summary,
        expiresAt,
      });
    }
  }

  if (dealsToStore.length > 0) {
    const affiliateCandidates = dealsToStore.filter((d) => d.partner !== "liteapi");
    const monetizedMap =
      affiliateCandidates.length > 0
        ? await monetizeUrlsWithTravelpayouts(
            affiliateCandidates.map((d) => ({ url: d.targetUrl, subId: room.tripSlug }))
          )
        : new Map<string, string>();
    if (monetizedMap.size > 0) {
      for (const deal of dealsToStore) {
        if (deal.partner !== "liteapi") {
          deal.targetUrl = monetizedMap.get(deal.targetUrl) ?? deal.targetUrl;
        }
      }
      for (const link of partnerLinks) {
        const nextUrl = monetizedMap.get(link.targetUrl);
        if (nextUrl) {
          link.targetUrl = nextUrl;
          link.monetized = true;
        }
      }
    }
    await persistDeals(dealsToStore);
  }

  return {
    query,
    nights,
    sourceMode: liveResults.length > 0 ? "live_api" : "affiliate_deeplinks",
    isSandbox,
    candidates: liveResults.map((r) => r.candidate),
    partnerLinks,
    checkedAt: now,
  };
}

/**
 * Direct stay search action invoked from the Bookings tab "Find Stays" drawer.
 * Uses only anonymized room context (NEVER individual budgetMaxPrivate).
 */
export const searchStays = actionGeneric({
  args: {
    tripId: v.id("trips"),
    destination: v.optional(v.string()),
    checkIn: v.optional(v.string()),
    checkOut: v.optional(v.string()),
    guests: v.optional(v.number()),
    rooms: v.optional(v.number()),
    propertyType: v.optional(
      v.union(
        v.literal("any"),
        v.literal("apartment_villa"),
        v.literal("hotel"),
        v.literal("boutique"),
        v.literal("hostel")
      )
    ),
  },
  handler: async (ctx, args): Promise<StaySearchOutput> => {
    const tripId = args.tripId as unknown as string;
    const [room, me] = await Promise.all([
      ctx.runQuery(getAnonymizedRoomContextRef, { tripId }),
      ctx.runQuery(getMeRef, {}),
    ]);
    return runStaySearchForRoom(
      (deals) => ctx.runMutation(createAffiliateDealsRef, { deals }),
      tripId,
      room,
      {
        destination: args.destination,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        guests: args.guests,
        rooms: args.rooms,
        propertyType: args.propertyType,
        language: me?.locale === "uk" ? "uk" : "en",
      }
    );
  },
});

/**
 * Generates a one-time Nuitée Whitelabel SSO login URL for an authenticated room member
 * so stays.facie.name unlocks CUG member pricing without a second sign-in prompt.
 */
export const createWhitelabelSsoUrl = actionGeneric({
  args: {
    tripId: v.id("trips"),
    fallbackPath: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ url: string; sso: boolean }> => {
    const tripId = args.tripId as unknown as string;
    const origin = resolveSafeWhitelabelOrigin(process.env.LITEAPI_WHITELABEL_URL);
    const fallbackUrl = sanitizeSafeGoFallbackPath(args.fallbackPath, origin);

    const [me] = await Promise.all([
      ctx.runQuery(getMeRef, {}),
      ctx.runQuery(getAnonymizedRoomContextRef, { tripId }),
    ]);

    const apiKey = process.env.LITEAPI_API_KEY?.trim();
    if (!apiKey || apiKey.startsWith("sand_") || !me?.email) {
      return { url: fallbackUrl, sso: false };
    }

    const body = buildNuiteeSsoRequestBody({
      email: me.email,
      name: me.name,
      externalUserId: me.userId,
      nowSeconds: Math.floor(Date.now() / 1000),
      signHex: (payload) => createHmac("sha256", apiKey).update(payload).digest("hex"),
    });

    try {
      const res = await fetch(`${origin}/v1/guest/auth/external-auth`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Liteapi-Key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        console.warn("[staysSearch] Nuitee SSO HTTP error:", res.status);
        return { url: fallbackUrl, sso: false };
      }
      const data = (await res.json()) as { loginUrl?: unknown };
      if (typeof data.loginUrl === "string" && isAllowedPartnerRedirect(data.loginUrl)) {
        return { url: data.loginUrl, sso: true };
      }
      console.warn("[staysSearch] Nuitee SSO missing or disallowed loginUrl");
      return { url: fallbackUrl, sso: false };
    } catch (err) {
      console.warn(
        "[staysSearch] Nuitee SSO request failed:",
        err instanceof Error ? err.message : "unknown"
      );
      return { url: fallbackUrl, sso: false };
    }
  },
});
