import { describe, expect, it } from "vitest";
import { isAllowedPartnerRedirect } from "../convex/affiliateLinks";
import { isAllowedAffiliateRedirectUrl } from "../src/lib/affiliate/deeplinks";
import { TRANSPORT_PARTNER_OFFERS } from "../src/lib/affiliate/transport-partners";
import { extractTripAnchorsForDay } from "../src/lib/schedule-planner";
import { resolveCityContextAnchors } from "../src/lib/stay-decision";
import { findCityTransitGuide } from "../src/lib/transport/city-transit-guide";
import {
  buildVoucherDownloadFilename,
  resolveVoucherQrPayload,
} from "../src/lib/voucher-qr";
import {
  applyAddTransportLeg,
  applyDeleteTransportLeg,
  applyUpdateTransportLeg,
  buildDefaultTransportTitle,
  buildPlannedRouteScheme,
  buildTransportMetadataRecord,
  computeRouteDurationLabel,
  computeTransportSummary,
  formatDurationMinutes,
  inferTransportRouteDirections,
  isActiveTransportBooking,
  isNonTransportBooking,
  isTransportExpenseLogged,
  parseDurationLabelToMinutes,
  partitionTransportBookings,
  readTransportMetadata,
} from "../src/lib/transport-helpers";
import type { TripBooking, TripExpense, TripRoom } from "../src/lib/types";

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
    expect(isNonTransportBooking(bookings[0])).toBe(true);
    expect(isNonTransportBooking(bookings[1])).toBe(false);
    expect(isNonTransportBooking(bookings[2])).toBe(false);
    expect(isNonTransportBooking(bookings[3])).toBe(false);
    expect(isNonTransportBooking(bookings[5])).toBe(false);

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

describe("transport cross-tab sync and route legs", () => {
  it("extracts confirmed train, bus, transfer, and vehicle bookings as transport anchors on arrival/return days", () => {
    const trip: Pick<TripRoom, "bookings" | "transportLegs" | "nightsCount"> = {
      nightsCount: 3,
      transportLegs: [],
      bookings: [
        makeBooking({
          id: "tr_1",
          category: "train",
          title: "Railjet Vienna → Budapest",
          provider: "ÖBB",
          startDateIso: "2026-12-26",
          endDateIso: "2026-12-29",
          locationLabel: "Budapest Keleti",
          metadata: {
            originLabel: "Vienna Hbf",
            destinationLabel: "Budapest Keleti",
            carrierNumber: "RJX 63",
            departureTimeLocal: "09:40",
            arrivalTimeLocal: "12:19",
          },
        }),
        makeBooking({
          id: "tf_1",
          category: "transfer",
          title: "Airport Pickup",
          provider: "Welcome Pickups",
          startDateIso: "2026-12-26",
          locationLabel: "Budapest Airport (BUD)",
          metadata: {
            departureTimeLocal: "13:00",
          },
        }),
        makeBooking({
          id: "veh_1",
          category: "vehicle",
          title: "Sixt 7-Seater",
          provider: "Sixt",
          startDateIso: "2026-12-27",
          endDateIso: "2026-12-29",
          locationLabel: "BUD Terminal 2",
        }),
      ],
    };

    const day1 = extractTripAnchorsForDay(trip, 1, "2026-12-26", 4);
    expect(day1).toHaveLength(2);
    expect(day1.every((a) => a.kind === "transport")).toBe(true);
    expect(day1[0]?.label).toContain("Vienna Hbf → Budapest Keleti (RJX 63)");
    expect(day1[0]?.detail).toContain("09:40 → 12:19");
    expect(day1[1]?.label).toBe("Airport Pickup");
    expect(day1[1]?.detail).toContain("13:00");

    const day4 = extractTripAnchorsForDay(trip, 4, "2026-12-29", 4);
    expect(day4.some((a) => a.kind === "transport" && a.label.startsWith("Return:"))).toBe(true);
    expect(day4.some((a) => a.kind === "transport" && a.label === "Drop-off: Sixt 7-Seater")).toBe(
      true
    );
  });

  it("syncs logged transport booking hubs into Bookings Trip Context Map anchors", () => {
    const anchors = resolveCityContextAnchors(
      {
        locationSummary: "Budapest",
        regionLabel: "Hungary",
        transportLegs: [],
        itinerary: [],
        bookings: [
          makeBooking({
            id: "tr_keleti",
            category: "train",
            title: "Vienna → Budapest Keleti",
            provider: "ÖBB",
            metadata: {
              originLabel: "Vienna Hbf",
              destinationLabel: "Budapest Keleti",
              carrierNumber: "RJX 63",
              departureTimeLocal: "09:40",
              arrivalTimeLocal: "12:19",
            },
          }),
        ],
      },
      "Budapest",
      []
    );

    const hubs = anchors.filter((a) => a.kind === "hub");
    expect(hubs[0]?.label).toBe("Keleti Railway Station");
    expect(hubs[0]?.subtitle).toContain("Booked Train");
    expect(hubs[0]?.subtitle).toContain("RJX 63");
    expect(hubs[0]?.subtitle).toContain("09:40 → 12:19");
  });

  it("supports organizer-only route leg CRUD with PAN redaction, duration formatting, and re-sequencing", () => {
    expect(formatDurationMinutes(45)).toBe("45 min");
    expect(formatDurationMinutes(120)).toBe("2h");
    expect(formatDurationMinutes(135)).toBe("2h 15m");
    expect(computeRouteDurationLabel("15:00", "19:40")).toBe("4h 40m");
    expect(computeRouteDurationLabel("22:30", "01:10")).toBe("2h 40m");
    expect(computeRouteDurationLabel("3:00 PM", "7:40 PM")).toBe("4h 40m");
    expect(computeRouteDurationLabel("10:00", "10:00")).toBe("");
    expect(computeRouteDurationLabel("", "19:40")).toBe("");
    expect(parseDurationLabelToMinutes("2h 15m")).toBe(135);
    expect(parseDurationLabelToMinutes("45 min")).toBe(45);

    const baseTrip = {
      organizerId: "org_1",
      participants: [{ userId: "org_1", role: "organizer" as const }],
      transportLegs: [],
    } as unknown as TripRoom;

    // Non-organizer cannot add
    const blocked = applyAddTransportLeg(
      baseTrip,
      { fromLabel: "A", toLabel: "B", distanceKm: 10, durationMinutes: 20 },
      "member_2",
      100
    );
    expect(blocked.transportLegs).toHaveLength(0);

    // Organizer adds two legs (with PAN string redacted)
    const afterFirst = applyAddTransportLeg(
      baseTrip,
      {
        fromLabel: "BUD Airport",
        toLabel: "Hotel",
        distanceKm: 22,
        durationMinutes: 35,
        routeNotes: "Card 4532 1234 5678 9012 for toll",
        tollOrParkingNote: "€16 vignette",
      },
      "org_1",
      100
    );
    expect(afterFirst.transportLegs).toHaveLength(1);
    expect(afterFirst.transportLegs[0]?.order).toBe(1);
    expect(afterFirst.transportLegs[0]?.routeNotes).not.toContain("4532 1234 5678 9012");

    const afterSecond = applyAddTransportLeg(
      afterFirst,
      { fromLabel: "Hotel", toLabel: "Lake Balaton", distanceKm: 110, durationMinutes: 90 },
      "org_1",
      200
    );
    expect(afterSecond.transportLegs).toHaveLength(2);
    expect(afterSecond.transportLegs[1]?.durationLabel).toBe("1h 30m");

    // Organizer updates leg 2
    const updated = applyUpdateTransportLeg(
      afterSecond,
      "leg_200",
      { distanceKm: 115, durationMinutes: 105 },
      "org_1"
    );
    expect(updated.transportLegs[1]?.distanceKm).toBe(115);
    expect(updated.transportLegs[1]?.durationLabel).toBe("1h 45m");

    // Organizer deletes leg 1 and leg 2 re-sequences to order 1
    const afterDelete = applyDeleteTransportLeg(updated, "leg_100", "org_1");
    expect(afterDelete.transportLegs).toHaveLength(1);
    expect(afterDelete.transportLegs[0]?.id).toBe("leg_200");
    expect(afterDelete.transportLegs[0]?.order).toBe(1);
  });

  it("resolves scannable QR voucher payloads and safe PNG download filenames", () => {
    const withExternal = resolveVoucherQrPayload(
      makeBooking({
        bookingRef: "5801218463",
        qrCodeData: "FACIE-VOUCHER:5801218463:DANUBIUS",
        externalUrl: "https://booking.com/confirmation/5801218463",
      })
    );
    expect(withExternal.payload).toBe("https://booking.com/confirmation/5801218463");
    expect(withExternal.copyValue).toBe("5801218463");
    expect(withExternal.isUrl).toBe(true);

    const refOnly = resolveVoucherQrPayload(
      makeBooking({
        bookingRef: "5801218463",
        qrCodeData: "FACIE-VOUCHER:5801218463:DANUBIUS",
      })
    );
    expect(refOnly.payload).toBe("5801218463");
    expect(refOnly.isUrl).toBe(false);

    const panRef = resolveVoucherQrPayload(
      makeBooking({
        bookingRef: "Card 4532 1234 5678 9012",
        qrCodeData: "FACIE-VOUCHER:TEST",
      })
    );
    expect(panRef.payload).not.toContain("4532 1234 5678 9012");

    expect(
      buildVoucherDownloadFilename({ title: "Danubius Hotel Arena", bookingRef: "5801218463" })
    ).toBe("facie-voucher-5801218463.png");
  });
});

describe("overview transport directions and planned route scheme", () => {
  it("classifies outbound/return transport routes and builds the planned route scheme with activity counts", () => {
    const bookings: TripBooking[] = [
      makeBooking({
        id: "bus_out",
        category: "bus",
        title: "Maribor → Budapest (Route 977)",
        locationLabel: "Maribor → Budapest",
        startDateIso: "2026-12-27",
      }),
      makeBooking({
        id: "bus_back",
        category: "bus",
        title: "Budapest → Maribor (route 977)",
        locationLabel: "Budapest → Maribor",
        startDateIso: "2026-12-30",
      }),
      makeBooking({
        id: "tf_local",
        category: "transfer",
        title: "Station Pickup",
        locationLabel: "Keleti",
        startDateIso: "2026-12-27",
      }),
    ];

    const classified = inferTransportRouteDirections(bookings, "Budapest");
    expect(classified.find((c) => c.booking.id === "bus_out")?.direction).toBe("outbound");
    expect(classified.find((c) => c.booking.id === "bus_back")?.direction).toBe("return");
    expect(classified.find((c) => c.booking.id === "tf_local")?.direction).toBe("local");

    const scheme = buildPlannedRouteScheme({
      locationSummary: "Budapest",
      bookings,
      itinerary: [
        {
          day: 1,
          dateLabel: "Dec 27",
          isoDate: "2026-12-27",
          title: "Arrival",
          status: "voting",
          statusBadge: "Open",
          locationTag: "",
          activities: [
            {
              id: "a1",
              icon: "food",
              time: "19:00",
              title: "Dinner",
              description: "",
              location: "",
              verifiedAt: 1,
              freshnessStatus: "unverified",
            },
          ],
        },
        {
          day: 2,
          dateLabel: "Dec 28",
          isoDate: "2026-12-28",
          title: "Explore",
          status: "voting",
          statusBadge: "Open",
          locationTag: "",
          activities: [
            {
              id: "a2",
              icon: "sightseeing",
              time: "10:00",
              title: "Parliament",
              description: "",
              location: "",
              verifiedAt: 1,
              freshnessStatus: "unverified",
            },
            {
              id: "a3",
              icon: "activity",
              time: "14:00",
              title: "Baths",
              description: "",
              location: "",
              verifiedAt: 1,
              freshnessStatus: "unverified",
            },
          ],
        },
      ],
    });

    expect(scheme.totalActivities).toBe(3);
    expect(
      scheme.nodes.map((n) => ({ kind: n.kind, label: n.label, count: n.activityCount }))
    ).toEqual([
      { kind: "start", label: "Maribor", count: undefined },
      { kind: "destination", label: "Budapest", count: 3 },
      { kind: "return", label: "Maribor", count: undefined },
    ]);

    // Mixed tagged + untagged days and day:0 ideas backlog must not drop activities or count ideas
    const mixed = buildPlannedRouteScheme({
      locationSummary: "Budapest",
      bookings: [],
      itinerary: [
        {
          day: 0,
          dateLabel: "Ideas",
          isoDate: "",
          title: "Ideas",
          status: "voting",
          statusBadge: "Ideas",
          locationTag: "Budapest",
          activities: [
            { id: "idea", icon: "food", time: "Any", title: "Idea", description: "", location: "", verifiedAt: 1, freshnessStatus: "unverified" },
          ],
        },
        {
          day: 1,
          dateLabel: "Dec 27",
          isoDate: "2026-12-27",
          title: "Day 1",
          status: "voting",
          statusBadge: "Open",
          locationTag: "",
          activities: [
            { id: "d1", icon: "food", time: "19:00", title: "Dinner", description: "", location: "", verifiedAt: 1, freshnessStatus: "unverified" },
          ],
        },
        {
          day: 2,
          dateLabel: "Dec 28",
          isoDate: "2026-12-28",
          title: "Day 2",
          status: "voting",
          statusBadge: "Open",
          locationTag: "Budapest",
          activities: [
            { id: "d2", icon: "activity", time: "10:00", title: "Baths", description: "", location: "", verifiedAt: 1, freshnessStatus: "unverified" },
          ],
        },
      ],
    });
    expect(mixed.totalActivities).toBe(2);
    expect(mixed.nodes).toEqual([
      { id: "route_dest_0", kind: "destination", label: "Budapest", activityCount: 2 },
    ]);
  });
});
