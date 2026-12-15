import { describe, expect, it } from "vitest";
import {
  ALLOWED_AFFILIATE_HOST_SUFFIXES,
  isAllowedAffiliateRedirectUrl,
} from "../src/lib/affiliate/deeplinks";
import {
  ALLOWED_REDIRECT_SUFFIXES,
  buildHotelCompareLinks,
  buildPartnerSearchLinks,
  isAllowedPartnerRedirect,
} from "../convex/affiliateLinks";
import {
  buildTravelpayoutsCreatePayload,
  chunkLinksForTravelpayouts,
  extractMonetizedUrlMap,
  parseTravelpayoutsLinksConfig,
  sanitizeTravelpayoutsSubId,
  shouldAttemptTravelpayoutsMonetization,
} from "../convex/travelpayoutsHelpers";

describe("Travelpayouts Partner Links API helpers", () => {
  it("parses valid positive integer marker & trs with non-empty API token", () => {
    expect(
      parseTravelpayoutsLinksConfig({
        apiToken: "  tp_secret_tok  ",
        marker: " 613072 ",
        trs: " 197987 ",
      })
    ).toEqual({
      apiToken: "tp_secret_tok",
      marker: 613072,
      trs: 197987,
    });

    expect(parseTravelpayoutsLinksConfig({ apiToken: "", marker: "613072", trs: "197987" })).toBeNull();
    expect(parseTravelpayoutsLinksConfig({ apiToken: "tok", marker: "0", trs: "197987" })).toBeNull();
    expect(parseTravelpayoutsLinksConfig({ apiToken: "tok", marker: "613072", trs: "abc" })).toBeNull();
    expect(parseTravelpayoutsLinksConfig({ apiToken: "tok", marker: "613072" })).toBeNull();
  });

  it("chunks links into batches of at most 10 for Links API", () => {
    expect(chunkLinksForTravelpayouts([])).toEqual([]);
    const five = [1, 2, 3, 4, 5];
    expect(chunkLinksForTravelpayouts(five)).toEqual([five]);
    const nineteen = Array.from({ length: 19 }, (_, idx) => idx + 1);
    const batches = chunkLinksForTravelpayouts(nineteen);
    expect(batches).toHaveLength(2);
    expect(batches[0]).toHaveLength(10);
    expect(batches[1]).toHaveLength(9);
  });

  it("sanitizes sub_id and constructs exact Links API request payloads", () => {
    expect(sanitizeTravelpayoutsSubId(" vienna-crew 2026! ")).toBe("vienna-crew2026");
    expect(sanitizeTravelpayoutsSubId("a".repeat(80))).toHaveLength(48);
    expect(sanitizeTravelpayoutsSubId("!!!")).toBeUndefined();

    const payload = buildTravelpayoutsCreatePayload(
      { apiToken: "tok", marker: 613072, trs: 197987, shorten: false },
      [
        { url: "https://www.booking.com/searchresults.html?ss=Vienna", subId: "vienna crew!" },
        { url: "https://www.expedia.com/Hotel-Search?destination=Vienna" },
      ]
    );

    expect(payload).toEqual({
      trs: 197987,
      marker: 613072,
      shorten: false,
      links: [
        {
          url: "https://www.booking.com/searchresults.html?ss=Vienna",
          sub_id: "viennacrew",
        },
        {
          url: "https://www.expedia.com/Hotel-Search?destination=Vienna",
        },
      ],
    });
  });

  it("extracts only valid HTTPS partner_url entries within allowlist and length cap", () => {
    const map = extractMonetizedUrlMap(
      {
        result: {
          links: [
            {
              url: "https://www.booking.com/hotel/at/sacher.html",
              code: "success",
              partner_url: "https://tp.media/r?marker=613072&trs=197987&p=4106&u=https%3A%2F%2Fbooking.com",
            },
            {
              url: "https://www.vrbo.com/123",
              code: "success",
              partner_url: "https://c121.travelpayouts.com/click?shmarker=613072",
            },
            {
              url: "https://www.agoda.com/hotel",
              code: "failed",
              partner_url: "https://tp.media/r?should_be_ignored=1",
            },
            {
              url: "https://www.expedia.com/hotel",
              code: "success",
              partner_url: "https://evil-phish.example/steal",
            },
            {
              url: "https://www.hotels.com/hotel",
              code: "success",
              partner_url: `https://tp.media/r?p=${"x".repeat(1030)}`,
            },
          ],
        },
      },
      isAllowedPartnerRedirect
    );

    expect(map.size).toBe(2);
    expect(map.get("https://www.booking.com/hotel/at/sacher.html")).toContain("tp.media");
    expect(map.get("https://www.vrbo.com/123")).toContain("travelpayouts.com");
    expect(map.has("https://www.agoda.com/hotel")).toBe(false);
    expect(map.has("https://www.expedia.com/hotel")).toBe(false);
    expect(map.has("https://www.hotels.com/hotel")).toBe(false);
  });

  it("skips non-partner domains and already-wrapped Travelpayouts redirect URLs", () => {
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://www.booking.com/searchresults.html?ss=Vienna",
        isAllowedPartnerRedirect
      )
    ).toBe(true);
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://www.expedia.com/Hotel-Search?destination=Vienna",
        isAllowedPartnerRedirect
      )
    ).toBe(true);

    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://tp.media/r?marker=613072&u=https%3A%2F%2Fwww.booking.com",
        isAllowedPartnerRedirect
      )
    ).toBe(false);
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://tp.click/abc123",
        isAllowedPartnerRedirect
      )
    ).toBe(false);
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://c121.travelpayouts.com/click?shmarker=613072",
        isAllowedPartnerRedirect
      )
    ).toBe(false);
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://www.airbnb.com/rooms/12345",
        isAllowedPartnerRedirect
      )
    ).toBe(false);
  });

  it("emits raw partner URLs when useLinksApi is enabled so Links API converts clean destination URLs", () => {
    const query = {
      destination: "Bratislava",
      checkIn: "2026-12-26",
      checkOut: "2026-12-30",
      guests: 2,
      currency: "EUR",
    };

    const searchLinks = buildPartnerSearchLinks(
      query,
      { useLinksApi: true, travelpayoutsMarker: "613072" },
      "bratislava-trip"
    );
    expect(searchLinks.map((l) => new URL(l.targetUrl).hostname)).toEqual([
      "www.booking.com",
      "www.vrbo.com",
      "www.expedia.com",
      "www.agoda.com",
    ]);
    expect(new URL(searchLinks[0].targetUrl).searchParams.get("aid")).toBeNull();

    const compareLinks = buildHotelCompareLinks(
      "Crowne Plaza Bratislava by IHG",
      "Bratislava",
      query,
      { useLinksApi: true },
      "bratislava-trip"
    );
    expect(compareLinks.map((l) => new URL(l.targetUrl).hostname)).toEqual([
      "www.booking.com",
      "www.expedia.com",
      "www.agoda.com",
    ]);
  });

  it("allows Travelpayouts redirect domains in Edge redirect allowlist while blocking lookalikes", () => {
    expect(isAllowedAffiliateRedirectUrl("https://tp.click/s/xyz")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://tp.st/s/xyz")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://tpx.lv/s/xyz")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://c121.travelpayouts.com/click?shmarker=613072")).toBe(
      true
    );
    expect(isAllowedAffiliateRedirectUrl("https://evil-tp.click/phish")).toBe(false);
    expect(isAllowedAffiliateRedirectUrl("https://travelpayouts.com.evil.org/phish")).toBe(false);
  });

  it("accepts Awin, Simbye, tpk.lv, and active Travelpayouts domains while skipping already-wrapped links", () => {
    expect(
      isAllowedPartnerRedirect("https://www.awin1.com/cread.php?awinmid=107814&awinaffid=3180044")
    ).toBe(true);
    expect(isAllowedPartnerRedirect("https://klook.tpk.lv/TXEhNxwt")).toBe(true);
    expect(isAllowedPartnerRedirect("https://simbye.com/esim/spain")).toBe(true);
    expect(isAllowedPartnerRedirect("https://www.kiwi.com/en/")).toBe(true);
    expect(isAllowedPartnerRedirect("https://www.tiqets.com/en/barcelona-attractions-c66342/")).toBe(
      true
    );

    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://www.awin1.com/cread.php?awinmid=107814&awinaffid=3180044",
        isAllowedPartnerRedirect
      )
    ).toBe(false);
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://klook.tpk.lv/TXEhNxwt",
        isAllowedPartnerRedirect
      )
    ).toBe(false);
    expect(
      shouldAttemptTravelpayoutsMonetization(
        "https://www.klook.com/en-US/city/19-rome-things-to-do/",
        isAllowedPartnerRedirect
      )
    ).toBe(true);
  });

  it("keeps Next.js Edge and Convex redirect allowlists in exact parity without stale Stay22 domain", () => {
    expect(ALLOWED_AFFILIATE_HOST_SUFFIXES).not.toContain("stay22.com");
    expect(ALLOWED_REDIRECT_SUFFIXES).not.toContain("stay22.com");
    expect([...ALLOWED_AFFILIATE_HOST_SUFFIXES].sort()).toEqual(
      [...ALLOWED_REDIRECT_SUFFIXES].sort()
    );
  });
});

describe("CJ Affiliate Evergreen Deep Links", () => {
  it("wraps Agoda and Booking.com with CJ Evergreen deep links and skips Travelpayouts double-wrapping", () => {
    const links = buildPartnerSearchLinks(
      {
        destination: "Budapest",
        checkIn: "2026-12-26",
        checkOut: "2026-12-30",
        guests: 2,
        rooms: 1,
        currency: "EUR",
      },
      {
        useLinksApi: true,
        cjWebsitePid: "101952823",
        cjAgodaLinkId: "15735402",
        cjBookingLinkId: "15734352",
      },
      "budapest-winter"
    );

    const agoda = links.find((l) => l.partner === "agoda");
    const booking = links.find((l) => l.partner === "booking");
    const expedia = links.find((l) => l.partner === "expedia");

    expect(agoda?.targetUrl).toMatch(/^https:\/\/www\.anrdoezrs\.net\/click-101952823-15735402\?/);
    expect(agoda?.targetUrl).toContain("sid=budapest-winter");
    expect(isAllowedPartnerRedirect(agoda!.targetUrl)).toBe(true);
    expect(
      shouldAttemptTravelpayoutsMonetization(agoda!.targetUrl, isAllowedPartnerRedirect)
    ).toBe(false);

    expect(booking?.targetUrl).toMatch(/^https:\/\/www\.jdoqocy\.com\/click-101952823-15734352\?/);
    expect(booking?.targetUrl).toContain("sid=budapest-winter");
    expect(isAllowedPartnerRedirect(booking!.targetUrl)).toBe(true);
    expect(
      shouldAttemptTravelpayoutsMonetization(booking!.targetUrl, isAllowedPartnerRedirect)
    ).toBe(false);

    expect(expedia?.targetUrl).toMatch(/^https:\/\/www\.expedia\.com\/Hotel-Search\?/);
  });

  it("routes Booking.com CJ Evergreen links regionally for UK, DACH, currency fallbacks, and default EU", () => {
    const config = {
      useLinksApi: true,
      cjWebsitePid: "101952823",
      cjBookingLinkId: "15734352",
      cjBookingUkLinkId: "15734754",
      cjBookingDachLinkId: "15734849",
    };

    const pickBooking = (destination: string, currency: string) =>
      buildPartnerSearchLinks(
        { destination, guests: 2, currency },
        config,
        "regional-test"
      ).find((l) => l.partner === "booking")!.targetUrl;

    const ukUrl = pickBooking("London, United Kingdom", "EUR");
    expect(ukUrl).toMatch(/^https:\/\/www\.dpbolvw\.net\/click-101952823-15734754\?/);
    expect(isAllowedPartnerRedirect(ukUrl)).toBe(true);

    const dachUrl = pickBooking("Vienna, Austria", "GBP");
    expect(dachUrl).toMatch(/^https:\/\/www\.anrdoezrs\.net\/click-101952823-15734849\?/);
    expect(isAllowedPartnerRedirect(dachUrl)).toBe(true);

    const gbpFallback = pickBooking("Lisbon", "GBP");
    expect(gbpFallback).toMatch(/^https:\/\/www\.dpbolvw\.net\/click-101952823-15734754\?/);

    const chfFallback = pickBooking("Lisbon", "CHF");
    expect(chfFallback).toMatch(/^https:\/\/www\.anrdoezrs\.net\/click-101952823-15734849\?/);

    const euDefault = pickBooking("Madrid", "EUR");
    expect(euDefault).toMatch(/^https:\/\/www\.jdoqocy\.com\/click-101952823-15734352\?/);
  });
});
