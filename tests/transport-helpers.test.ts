import { describe, expect, it } from "vitest";
import { isAllowedPartnerRedirect } from "../convex/affiliateLinks";
import { isAllowedAffiliateRedirectUrl } from "../src/lib/affiliate/deeplinks";
import { TRANSPORT_PARTNER_OFFERS } from "../src/lib/affiliate/transport-partners";
import { findCityTransitGuide } from "../src/lib/transport/city-transit-guide";
import {
  buildDefaultTransportTitle,
  buildTransportMetadataRecord,
  computeTransportSummary,
  isActiveTransportBooking,
  isTransportExpenseLogged,
  partitionTransportBookings,
  readTransportMetadata,
} from "../src/lib/transport-helpers";
import type { TripBooking, TripExpense } from "../src/lib/types";

function makeBooking(overrides: Partial<TripBooking>): TripBooking {
  return {
    id: "bk_1",
    category: "flight",
    title: "Vienna → Budapest",
    provider: "ÖBB",
    bookingRef: "ABC123",
    status: "confirmed",
    checkInLabel: "Dec 27",
    locationLabel: "Budapest",
    totalCost: 120,
    perPersonCost: 60,
    currency: "EUR",
    paidByUserId: "u1",
    paidByName: "Dmytro",
    ...overrides,
  };
}

describe("transport helpers", () => {
  it("partitions intercity and local transport bookings while excluding stays and cancelled rows", () => {
    const bookings: TripBooking[] = [
      makeBooking({ id: "b1", category: "accommodation", title: "Hotel" }),
      makeBooking({ id: "b2", category: "flight", title: "Flight" }),
      makeBooking({ id: "b3", category: "train", title: "Railjet" }),
      makeBooking({ id: "b4", category: "bus", title: "FlixBus", status: "cancelled" }),
      makeBooking({ id: "b5", category: "vehicle", title: "Sixt Van" }),
      makeBooking({ id: "b6", category: "transfer", title: "Airport Pickup" }),
    ];

    expect(isActiveTransportBooking(bookings[0])).toBe(false);
    expect(isActiveTransportBooking(bookings[3])).toBe(false);
    expect(isActiveTransportBooking(bookings[2])).toBe(true);

    const { intercity, local, all } = partitionTransportBookings(bookings);
    expect(intercity.map((b) => b.id)).toEqual(["b2", "b3"]);
    expect(local.map((b) => b.id)).toEqual(["b5", "b6"]);
    expect(all).toHaveLength(4);
  });

  it("computes transport totals, per-person share, and distance accurately", () => {
    const bookings: TripBooking[] = [
      makeBooking({ id: "b1", category: "train", totalCost: 90 }),
      makeBooking({ id: "b2", category: "transfer", totalCost: 45 }),
      makeBooking({ id: "b3", category: "accommodation", totalCost: 650 }),
    ];
    const summary = computeTransportSummary(
      bookings,
      [
        {
          id: "l1",
          order: 1,
          fromLabel: "BUD",
          toLabel: "Center",
          distanceKm: 22,
          durationLabel: "35 min",
          routeNotes: "M4",
          tollOrParkingNote: "None",
        },
      ],
      3
    );

    expect(summary).toEqual({
      count: 2,
      totalCost: 135,
      perPersonCost: 45,
      totalKm: 22,
    });
  });

  it("builds default titles and round-trips transport metadata cleanly", () => {
    expect(
      buildDefaultTransportTitle({
        category: "train",
        originLabel: "Vienna Hbf",
        destinationLabel: "Budapest Keleti",
        carrierNumber: "RJX 63",
      })
    ).toBe("Vienna Hbf → Budapest Keleti (RJX 63)");

    const record = buildTransportMetadataRecord({
      originLabel: " Vienna Hbf ",
      destinationLabel: "Budapest Keleti",
      departureTimeLocal: "09:40",
      arrivalTimeLocal: "12:19",
      notes: "Coach 25, Seats 41-42",
    });
    expect(record).toEqual({
      originLabel: "Vienna Hbf",
      destinationLabel: "Budapest Keleti",
      departureTimeLocal: "09:40",
      arrivalTimeLocal: "12:19",
      notes: "Coach 25, Seats 41-42",
    });

    const parsed = readTransportMetadata(makeBooking({ metadata: record }));
    expect(parsed.originLabel).toBe("Vienna Hbf");
    expect(parsed.departureTimeLocal).toBe("09:40");
    expect(parsed.notes).toBe("Coach 25, Seats 41-42");
  });

  it("detects when a transport booking is already synced to Shared Expenses", () => {
    const bk = makeBooking({ id: "b1", title: "ÖBB Railjet", totalCost: 84, linkedExpenseId: "exp_1" });
    const expenses: TripExpense[] = [
      {
        id: "exp_1",
        payerId: "u1",
        payerName: "Dmytro",
        amount: 84,
        currency: "EUR",
        description: "ÖBB Railjet",
        splitType: "equal",
        taggedParticipantIds: ["u1", "u2"],
        status: "logged",
        incurredAt: Date.now(),
      },
    ];
    expect(isTransportExpenseLogged(bk, expenses)).toBe(true);
    expect(isTransportExpenseLogged(makeBooking({ title: "Taxi", totalCost: 30 }), expenses)).toBe(
      false
    );
  });

  it("ensures every transport partner offer URL passes both Edge and Convex redirect allowlists", () => {
    expect(TRANSPORT_PARTNER_OFFERS.length).toBeGreaterThanOrEqual(8);
    for (const offer of TRANSPORT_PARTNER_OFFERS) {
      expect(isAllowedAffiliateRedirectUrl(offer.targetUrl)).toBe(true);
      expect(isAllowedPartnerRedirect(offer.targetUrl)).toBe(true);
    }
  });

  it("matches curated city local transit guides in English and Ukrainian and returns null for unknown cities", () => {
    const budapest = findCityTransitGuide("Budapest, Hungary");
    expect(budapest?.publicTransitApp.name).toBe("BudapestGO");
    expect(budapest?.rideHailingApps).toContain("Bolt");

    const viennaUk = findCityTransitGuide("Відень, Австрія");
    expect(viennaUk?.publicTransitApp.name).toBe("WienMobil");

    expect(findCityTransitGuide("Small Remote Village")).toBeNull();
  });
});
