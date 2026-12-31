import { describe, expect, it } from "vitest";
import {
  deriveAutoTripStatus,
  getTripStatusMeta,
  parseTripDateBounds,
} from "@/lib/trip-status";
import type { TripBooking, TripRoom } from "@/lib/types";

function makeBaseTrip(overrides: Partial<TripRoom> = {}): TripRoom {
  return {
    slug: "test-trip",
    title: "Test Trip",
    regionLabel: "Europe",
    locationSummary: "Lisbon",
    dateRangeLabel: "Oct 10–17, 2026",
    nightsCount: 7,
    synopsis: "",
    coverGradient: "",
    organizerId: "org",
    organizerName: "Host",
    hostNote: "",
    expectedGroupSize: 3,
    status: "planning",
    currency: "EUR",
    tripBriefPrompt: "",
    candidateWindows: [
      {
        id: "w1",
        label: "Oct 10–17",
        start: "2026-10-10",
        end: "2026-10-17",
        timezone: "UTC",
        locked: true,
      },
    ],
    destinationCandidates: [],
    allowDestinationWriteIns: true,
    budgetRule: {
      mode: "floor_bound",
      targetRangeMin: 500,
      targetRangeMax: 1000,
      currency: "EUR",
      floorCapComputed: 900,
      decisionWindowHours: 72,
    },
    participants: [],
    itinerary: [],
    bookings: [],
    transportLegs: [],
    polls: [],
    milestones: [],
    expenses: [],
    settlements: [],
    messages: [],
    ...overrides,
  };
}

describe("trip-status lifecycle helpers", () => {
  it("parses date bounds from locked windows, itinerary, and human ranges", () => {
    const fromWin = parseTripDateBounds(makeBaseTrip());
    expect(fromWin).toEqual({ startIso: "2026-10-10", endIso: "2026-10-17" });

    const fromHuman = parseTripDateBounds(
      makeBaseTrip({
        candidateWindows: [],
        itinerary: [],
        dateRangeLabel: "Nov 28–Dec 4, 2026",
      })
    );
    expect(fromHuman).toEqual({ startIso: "2026-11-28", endIso: "2026-12-04" });
  });

  it("auto-transitions to active during trip dates and settled after trip ends", () => {
    const trip = makeBaseTrip({ status: "planning" });
    expect(deriveAutoTripStatus(trip, "2026-10-09")).toBe("planning");
    expect(deriveAutoTripStatus(trip, "2026-10-10")).toBe("active");
    expect(deriveAutoTripStatus(trip, "2026-10-17")).toBe("active");
    expect(deriveAutoTripStatus(trip, "2026-10-18")).toBe("settled");
  });

  it("never overrides an explicitly archived trip", () => {
    const trip = makeBaseTrip({ status: "archived" });
    expect(deriveAutoTripStatus(trip, "2026-12-31")).toBe("archived");
  });

  it("auto-promotes to booked when a non-transport stay is confirmed", () => {
    const stayBooking: TripBooking = {
      id: "b1",
      category: "accommodation",
      title: "Boutique Hotel",
      provider: "Booking.com",
      bookingRef: "BK-123",
      status: "confirmed",
      checkInLabel: "Oct 10",
      locationLabel: "Lisbon",
      totalCost: 800,
      currency: "EUR",
      perPersonCost: 266.67,
      paidByUserId: "org",
      paidByName: "Host",
    };
    const trip = makeBaseTrip({ status: "planning", bookings: [stayBooking] });
    expect(deriveAutoTripStatus(trip, "2026-09-01")).toBe("booked");
  });

  it("auto-promotes onboarding trips to planning once expected crew joins", () => {
    const trip = makeBaseTrip({
      status: "onboarding",
      expectedGroupSize: 2,
      participants: [
        {
          userId: "u1",
          name: "A",
          initials: "A",
          role: "organizer",
          roleBadge: "Host",
          depositPaid: 0,
          quizCompleted: true,
          selectedWindowIds: [],
          availability: [],
          votedDestinationIds: [],
          travelVibe: [],
          dietaryTags: [],
        },
        {
          userId: "u2",
          name: "B",
          initials: "B",
          role: "member",
          roleBadge: "Member",
          depositPaid: 0,
          quizCompleted: true,
          selectedWindowIds: [],
          availability: [],
          votedDestinationIds: [],
          travelVibe: [],
          dietaryTags: [],
        },
      ],
    });
    expect(deriveAutoTripStatus(trip, "2026-09-01")).toBe("planning");
  });

  it("returns valid status metadata for every status", () => {
    expect(getTripStatusMeta("active").labelKey).toBe("active");
    expect(getTripStatusMeta("settled").labelKey).toBe("settled");
    expect(getTripStatusMeta("archived").labelKey).toBe("archived");
  });
});
