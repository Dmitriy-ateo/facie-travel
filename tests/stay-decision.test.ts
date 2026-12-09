import { describe, expect, it } from "vitest";
import type { StayCandidate } from "../src/lib/affiliate/types";
import {
  computeBudgetHeadroom,
  computeHaversineKm,
  DEFAULT_STAY_FILTERS,
  hasBreakfastIncluded,
  hasFreeCancellation,
  resolveCityContextAnchors,
  scoreAndFilterStayCandidates,
} from "../src/lib/stay-decision";
import type { TripRoom } from "../src/lib/types";

function makeCandidate(overrides: Partial<StayCandidate>): StayCandidate {
  return {
    id: "c_default",
    title: "Hotel Default",
    provider: "liteapi",
    providerLabel: "Facie Stays",
    propertyType: "Boutique Hotel",
    locationLabel: "Andrássy út 8",
    totalCost: 900,
    pricePerNight: 225,
    perPersonTotal: 450,
    nights: 4,
    currency: "EUR",
    guestCapacity: 2,
    amenities: ["2 guests"],
    fitStatus: "fits",
    fitLabel: "Fits group budget",
    dealId: "deal_1",
    goPath: "/api/go/deal_1",
    isLivePrice: true,
    priceCheckedAt: 1_700_000_000_000,
    ...overrides,
  };
}

function makeRoomContext(): Pick<
  TripRoom,
  "locationSummary" | "regionLabel" | "transportLegs" | "itinerary"
> {
  return {
    locationSummary: "Budapest",
    regionLabel: "Hungary",
    transportLegs: [
      {
        id: "leg_1",
        order: 1,
        fromLabel: "Budapest Airport (BUD)",
        toLabel: "District V Center",
        distanceKm: 21,
        durationLabel: "30m",
        routeNotes: "Airport Shuttle",
        tollOrParkingNote: "",
      },
    ],
    itinerary: [
      {
        day: 1,
        dateLabel: "Dec 26",
        isoDate: "2026-12-26",
        title: "Arrival & Castle Hill",
        status: "voting",
        statusBadge: "Proposed",
        locationTag: "Budapest",
        activities: [
          {
            id: "act_1",
            time: "15:00",
            icon: "castle",
            title: "Walk up to Buda Castle",
            description: "Sunset views over Danube",
            location: "Buda Castle",
            verifiedAt: 1,
            freshnessStatus: "verified",
          },
        ],
      },
    ],
  };
}

describe("stay-decision engine", () => {
  it("computes haversine distances in km accurately", () => {
    expect(computeHaversineKm(47.4979, 19.0402, 47.4979, 19.0402)).toBe(0);
    const budToCenter = computeHaversineKm(47.4979, 19.0402, 47.4369, 19.2556);
    expect(budToCenter).toBeGreaterThan(15);
    expect(budToCenter).toBeLessThan(20);
  });

  it("computes budget headroom status and labels cleanly", () => {
    expect(computeBudgetHeadroom(400, 0, "EUR")).toBeUndefined();

    const comfortable = computeBudgetHeadroom(475, 800, "EUR");
    expect(comfortable?.status).toBe("comfortable");
    expect(comfortable?.deltaPerPerson).toBe(325);
    expect(comfortable?.label).toBe("€325 under cap");

    const tight = computeBudgetHeadroom(740, 800, "EUR");
    expect(tight?.status).toBe("tight");
    expect(tight?.label).toBe("€60 under cap");

    const atCap = computeBudgetHeadroom(800, 800, "USD");
    expect(atCap?.status).toBe("tight");
    expect(atCap?.label).toBe("Right at cap");

    const over = computeBudgetHeadroom(920, 800, "EUR");
    expect(over?.status).toBe("above");
    expect(over?.label).toBe("€120 over cap");
  });

  it("detects free cancellation and breakfast metadata", () => {
    const basic = makeCandidate({});
    expect(hasFreeCancellation(basic)).toBe(false);
    expect(hasBreakfastIncluded(basic)).toBe(false);

    const flex = makeCandidate({
      isRefundable: true,
      breakfastIncluded: true,
      boardName: "Bed and Breakfast",
    });
    expect(hasFreeCancellation(flex)).toBe(true);
    expect(hasBreakfastIncluded(flex)).toBe(true);

    const boardOnly = makeCandidate({ boardName: "BB Rate" });
    expect(hasBreakfastIncluded(boardOnly)).toBe(true);
  });

  it("resolves city context anchors from curated city data, transport legs, and schedule", () => {
    const anchors = resolveCityContextAnchors(makeRoomContext(), "Budapest", []);
    const center = anchors.find((a) => a.kind === "center");
    const budHub = anchors.find(
      (a) => a.kind === "hub" && a.label.includes("Budapest Airport")
    );
    const castle = anchors.find((a) => a.kind === "schedule");

    expect(center?.label).toContain("Budapest");
    expect(budHub?.subtitle).toContain("In transport plan");
    expect(castle?.dayNumber).toBe(1);
    expect(castle?.label).toContain("Buda Castle");
  });

  it("falls back to candidate centroid anchor for unlisted destinations", () => {
    const emptyRoom = {
      locationSummary: "Small Alpine Village",
      regionLabel: "Austria",
      transportLegs: [],
      itinerary: [],
    };
    const anchors = resolveCityContextAnchors(emptyRoom, "Hallstatt", [
      makeCandidate({ id: "a", latitude: 47.56, longitude: 13.64 }),
      makeCandidate({ id: "b", latitude: 47.58, longitude: 13.66 }),
    ]);

    expect(anchors).toHaveLength(1);
    expect(anchors[0]?.kind).toBe("center");
    expect(anchors[0]?.latitude).toBeCloseTo(47.57, 4);
    expect(anchors[0]?.longitude).toBeCloseTo(13.65, 4);
  });

  it("filters, sorts, computes distance, and assigns unique Smart Pick badges", () => {
    const anchors = resolveCityContextAnchors(makeRoomContext(), "Budapest", []);
    const candidates: StayCandidate[] = [
      makeCandidate({
        id: "price_leader",
        title: "Budget Gem",
        perPersonTotal: 320,
        rating: 8.2,
        latitude: 47.498,
        longitude: 19.041,
        fitStatus: "fits",
      }),
      makeCandidate({
        id: "luxury_pick",
        title: "Grand Riverside",
        perPersonTotal: 780,
        rating: 9.6,
        latitude: 47.501,
        longitude: 19.048,
        fitStatus: "close",
      }),
      makeCandidate({
        id: "flex_pick",
        title: "Morning Terrace Hotel",
        perPersonTotal: 540,
        rating: 8.8,
        isRefundable: true,
        freeCancellationUntil: "2026-12-20",
        breakfastIncluded: true,
        latitude: 47.515,
        longitude: 19.08,
        fitStatus: "fits",
      }),
      makeCandidate({
        id: "above_cap",
        title: "Palace Over Cap",
        perPersonTotal: 990,
        rating: 9.1,
        latitude: 47.4979,
        longitude: 19.0402,
        fitStatus: "above",
      }),
    ];

    const byFit = scoreAndFilterStayCandidates(candidates, {
      sortMode: "fit",
      filters: DEFAULT_STAY_FILTERS,
      floorCapPerPerson: 800,
      anchors,
    });
    expect(byFit).toHaveLength(4);
    const assignedBadges = byFit.map((entry) => entry.smartPick).filter(Boolean);
    expect(assignedBadges.length).toBeGreaterThanOrEqual(3);
    expect(new Set(assignedBadges).size).toBe(assignedBadges.length);

    const byPrice = scoreAndFilterStayCandidates(candidates, {
      sortMode: "price",
      filters: DEFAULT_STAY_FILTERS,
      floorCapPerPerson: 800,
      anchors,
    });
    expect(byPrice[0]?.candidate.id).toBe("price_leader");

    const byDistance = scoreAndFilterStayCandidates(candidates, {
      sortMode: "distance",
      filters: DEFAULT_STAY_FILTERS,
      floorCapPerPerson: 800,
      anchors,
    });
    expect(byDistance[0]?.candidate.id).toBe("above_cap");
    expect(byDistance[0]?.distanceToCenterKm).toBe(0);

    const filtered = scoreAndFilterStayCandidates(candidates, {
      sortMode: "rating",
      filters: {
        fitsCapOnly: true,
        freeCancelOnly: true,
        breakfastOnly: true,
        minRating: 8.5,
      },
      floorCapPerPerson: 800,
      anchors,
    });
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.candidate.id).toBe("flex_pick");
  });
});
