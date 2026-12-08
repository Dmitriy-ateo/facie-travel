import { describe, expect, it } from "vitest";
import {
  buildAgodaDeepLink,
  buildBookingDeepLink,
  buildCleanHotelSearchQuery,
  buildExpediaDeepLink,
  buildMultiPartnerStayLinks,
  buildVrboDeepLink,
  computeStayBudgetFit,
  computeStayNights,
  detectPartnerFromUrl,
  isAllowedAffiliateRedirectUrl,
  sanitizeExternalHttpUrl,
} from "../src/lib/affiliate/deeplinks";
import { EXTRA_TRAVEL_SERVICES } from "../src/lib/affiliate/extra-services";
import {
  buildNuiteeWhitelabelHotelUrl,
  isAllowedPartnerRedirect,
} from "../convex/affiliateLinks";

describe("affiliate deep-link builders & security validators", () => {
  it("builds parameter-exact Booking.com, Vrbo, Expedia, and Agoda deep links", () => {
    const params = {
      destination: "Prague Old Town",
      checkIn: "2026-12-12",
      checkOut: "2026-12-16",
      guests: 5,
      currency: "EUR",
      propertyType: "apartment_villa" as const,
    };

    const booking = new URL(buildBookingDeepLink(params, { bookingAid: "123456" }));
    expect(booking.hostname).toBe("www.booking.com");
    expect(booking.searchParams.get("ss")).toBe("Prague Old Town");
    expect(booking.searchParams.get("group_adults")).toBe("5");
    expect(booking.searchParams.get("no_rooms")).toBe("3");
    expect(booking.searchParams.get("checkin")).toBe("2026-12-12");
    expect(booking.searchParams.get("checkout")).toBe("2026-12-16");
    expect(booking.searchParams.get("aid")).toBe("123456");
    expect(booking.searchParams.get("nflt")).toContain("ht_id=201");

    const vrbo = new URL(buildVrboDeepLink(params, { vrboCamref: "vrbo_test" }));
    expect(vrbo.hostname).toBe("www.vrbo.com");
    expect(vrbo.searchParams.get("destination")).toBe("Prague Old Town");
    expect(vrbo.searchParams.get("adults")).toBe("5");
    expect(vrbo.searchParams.get("camref")).toBe("vrbo_test");

    const expedia = new URL(buildExpediaDeepLink(params, { expediaAffcid: "exp_test" }));
    expect(expedia.hostname).toBe("www.expedia.com");
    expect(expedia.searchParams.get("affcid")).toBe("exp_test");

    const agoda = new URL(buildAgodaDeepLink(params, { agodaCid: "9988" }));
    expect(agoda.hostname).toBe("www.agoda.com");
    expect(agoda.searchParams.get("los")).toBe("4");
    expect(agoda.searchParams.get("cid")).toBe("9988");
  });

  it("wraps partner URLs with Travelpayouts marker when direct partner IDs are absent", () => {
    const links = buildMultiPartnerStayLinks(
      {
        destination: "Vienna",
        checkIn: "2026-12-10",
        checkOut: "2026-12-14",
        guests: 4,
        currency: "EUR",
      },
      { travelpayoutsMarker: "tp_98765" },
      "vienna-crew"
    );

    expect(links).toHaveLength(4);
    for (const link of links) {
      expect(isAllowedAffiliateRedirectUrl(link.targetUrl)).toBe(true);
      const parsed = new URL(link.targetUrl);
      expect(parsed.hostname).toBe("tp.media");
      expect(parsed.searchParams.get("marker")).toBe("tp_98765");
      expect(parsed.searchParams.get("subid")).toBe("vienna-crew");
    }
  });

  it("strictly blocks open-redirect, non-HTTPS, and javascript: URLs", () => {
    expect(isAllowedAffiliateRedirectUrl("https://www.booking.com/hotel/cz/test.html")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://tp.media/r?marker=123&u=https://vrbo.com")).toBe(
      true
    );
    expect(isAllowedAffiliateRedirectUrl("http://www.booking.com/hotel/cz/test.html")).toBe(false);
    expect(isAllowedAffiliateRedirectUrl("https://evil-booking.com/phish")).toBe(false);
    expect(isAllowedAffiliateRedirectUrl("https://booking.com.evil.org/phish")).toBe(false);
    expect(isAllowedAffiliateRedirectUrl("javascript:alert(1)")).toBe(false);

    expect(sanitizeExternalHttpUrl("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeExternalHttpUrl("data:text/html,<script>alert(1)</script>")).toBeUndefined();
    expect(sanitizeExternalHttpUrl("https://www.airbnb.com/rooms/12345")).toBe(
      "https://www.airbnb.com/rooms/12345"
    );
  });

  it("detects partner labels including Airbnb (non-monetized custom link) and Booking/Vrbo", () => {
    const airbnb = detectPartnerFromUrl("https://www.airbnb.com/rooms/991122");
    expect(airbnb.partner).toBe("airbnb");
    expect(airbnb.label).toBe("Airbnb");
    expect(airbnb.monetized).toBe(false);

    const vrbo = detectPartnerFromUrl("https://www.vrbo.com/123456");
    expect(vrbo.partner).toBe("vrbo");
    expect(vrbo.monetized).toBe(true);

    const unknown = detectPartnerFromUrl("https://boutique-villa-prague.example/rooms");
    expect(unknown.partner).toBe("custom");
    expect(unknown.monetized).toBe(false);
  });

  it("computes stay nights and anonymized floor-bound budget fit safely", () => {
    expect(computeStayNights("2026-12-10", "2026-12-15")).toBe(5);
    expect(computeStayNights("2026-12-15", "2026-12-10", 3)).toBe(3);

    expect(computeStayBudgetFit(250, 500).fitStatus).toBe("fits");
    expect(computeStayBudgetFit(420, 500).fitStatus).toBe("close");
    expect(computeStayBudgetFit(600, 500).fitStatus).toBe("above");
  });

  it("cleans hotel search queries without duplicating city names or noisy brand suffixes", () => {
    expect(
      buildCleanHotelSearchQuery(
        "Grand Hotel River Park, a Luxury Collection Hotel, Bratislava",
        "Bratislava"
      )
    ).toBe("Grand Hotel River Park, Bratislava");
    expect(buildCleanHotelSearchQuery("Crowne Plaza Bratislava by IHG", "Bratislava")).toBe(
      "Crowne Plaza Bratislava"
    );
    expect(buildCleanHotelSearchQuery("Hotel Sacher", "Vienna")).toBe("Hotel Sacher, Vienna");
  });

  it("allows Extra Services (Simbye Awin + Klook tpk.lv) and active Travelpayouts brand domains while blocking spoofs", () => {
    expect(EXTRA_TRAVEL_SERVICES.length).toBeGreaterThanOrEqual(2);
    for (const service of EXTRA_TRAVEL_SERVICES) {
      expect(isAllowedAffiliateRedirectUrl(service.targetUrl)).toBe(true);
    }

    expect(isAllowedAffiliateRedirectUrl("https://simbye.com/esim/italy")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://www.klook.com/en-US/city/19-rome-things-to-do/")).toBe(
      true
    );
    expect(isAllowedAffiliateRedirectUrl("https://www.welcomepickups.com/rome/")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://www.airalo.com/europe-esim")).toBe(true);
    expect(isAllowedAffiliateRedirectUrl("https://www.localrent.com/en/croatia/")).toBe(true);

    expect(isAllowedAffiliateRedirectUrl("https://evil-awin1.com/cread.php")).toBe(false);
    expect(isAllowedAffiliateRedirectUrl("https://tpk.lv.evil.org/TXEhNxwt")).toBe(false);
  });

  it("allows stays.facie.name Whitelabel domain and builds Base64 occupancy hotel deep links", () => {
    const sampleUrl = buildNuiteeWhitelabelHotelUrl({
      hotelId: "lp4aa75",
      checkIn: "2026-12-26",
      checkOut: "2026-12-30",
      guests: 3,
      roomsCount: 2,
    });
    expect(isAllowedAffiliateRedirectUrl(sampleUrl)).toBe(true);
    expect(isAllowedPartnerRedirect(sampleUrl)).toBe(true);

    const parsed = new URL(sampleUrl);
    expect(parsed.origin).toBe("https://stays.facie.name");
    expect(parsed.pathname).toBe("/hotels/lp4aa75");
    expect(parsed.searchParams.get("checkin")).toBe("2026-12-26");
    expect(parsed.searchParams.get("checkout")).toBe("2026-12-30");
    const encodedOcc = parsed.searchParams.get("occupancies") ?? "";
    expect(JSON.parse(atob(encodedOcc))).toEqual([{ adults: 2 }, { adults: 1 }]);

    const malformed = new URL(
      buildNuiteeWhitelabelHotelUrl({
        hotelId: "lp4aa75",
        guests: 2,
        roomsCount: 1,
        whitelabelOrigin: "not a url",
      })
    );
    expect(malformed.origin).toBe("https://stays.facie.name");

    const disallowed = new URL(
      buildNuiteeWhitelabelHotelUrl({
        hotelId: "lp4aa75",
        guests: 2,
        roomsCount: 1,
        whitelabelOrigin: "https://evil.example/steal",
      })
    );
    expect(disallowed.origin).toBe("https://stays.facie.name");

    const schemeLess = new URL(
      buildNuiteeWhitelabelHotelUrl({
        hotelId: "lp4aa75",
        guests: 2,
        roomsCount: 1,
        whitelabelOrigin: "stays.facie.name",
      })
    );
    expect(schemeLess.origin).toBe("https://stays.facie.name");
  });
});
