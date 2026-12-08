import { describe, expect, it } from "vitest";
import { generateTripIcs } from "@/lib/export-ics";
import {
  applyAddScheduleActivity,
  applyMoveScheduleActivity,
  applyRemoveScheduleActivity,
  applyToggleScheduleLock,
  applyToggleScheduleVote,
  applyUpdateScheduleActivity,
  applyUpdateScheduleDayMeta,
  buildDayGoogleMapsUrl,
  canEditDayMeta,
  canLockScheduleItem,
  canRemoveScheduleItem,
  canUpdateScheduleItem,
  extractTripAnchorsForDay,
  scaffoldTripDays,
} from "@/lib/schedule-planner";
import { SEED_TRIPS } from "@/lib/seed-data";
import type { TripRoom } from "@/lib/types";

function makeBlankTrip(): TripRoom {
  const base = SEED_TRIPS[0];
  return {
    ...base,
    slug: "christmas-markets",
    title: "Central European Christmas Markets",
    locationSummary: "Prague & Vienna",
    dateRangeLabel: "Dec 26–30",
    nightsCount: 4,
    organizerId: "org_1",
    organizerName: "Dmytro",
    candidateWindows: [
      {
        id: "win_1",
        label: "Dec 26–30",
        start: "2026-12-26",
        end: "2026-12-30",
        timezone: "Europe/Prague",
        locked: true,
      },
    ],
    itinerary: [],
    bookings: [
      {
        ...base.bookings[0],
        id: "stay_confirmed_1",
        category: "accommodation",
        status: "confirmed",
        title: "Old Town Suites",
        locationLabel: "Prague Old Town",
        startDateIso: "2026-12-26",
        endDateIso: "2026-12-30",
      },
    ],
  };
}

describe("Schedule Planner — Slice 1 Domain & RBAC", () => {
  it("scaffolds all trip days from candidateDates with exact ISO dates and Ideas backlog", () => {
    const trip = makeBlankTrip();
    const { days, ideasDay } = scaffoldTripDays(trip);

    expect(days).toHaveLength(5);
    expect(days.map((d) => d.isoDate)).toEqual([
      "2026-12-26",
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
    ]);
    expect(ideasDay.day).toBe(0);
    expect(ideasDay.activities).toEqual([]);

    const day1Anchors = extractTripAnchorsForDay(trip, 1, "2026-12-26", 5);
    expect(day1Anchors.some((a) => a.kind === "stay_checkin" && a.label.includes("Old Town Suites"))).toBe(
      true
    );
    const day5Anchors = extractTripAnchorsForDay(trip, 5, "2026-12-30", 5);
    expect(day5Anchors.some((a) => a.kind === "stay_checkout" && a.label.includes("Old Town Suites"))).toBe(
      true
    );
  });

  it("enforces organizer vs member RBAC on add, update, move, lock, remove, and day meta", () => {
    expect(canRemoveScheduleItem(true)).toBe(true);
    expect(canRemoveScheduleItem(false)).toBe(false);
    expect(canLockScheduleItem(true)).toBe(true);
    expect(canLockScheduleItem(false)).toBe(false);
    expect(canEditDayMeta(true)).toBe(true);
    expect(canEditDayMeta(false)).toBe(false);
    expect(canUpdateScheduleItem({ createdByUserId: "member_a" }, "member_a", false)).toBe(true);
    expect(canUpdateScheduleItem({ createdByUserId: "member_a" }, "member_b", false)).toBe(false);
    expect(canUpdateScheduleItem({ createdByUserId: "member_a" }, "org_1", true)).toBe(true);

    let trip = makeBlankTrip();
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_member_a",
        day: 1,
        slot: "evening",
        category: "food",
        title: "Old Town Market Mulled Wine",
        location: "Old Town Square, Prague",
        externalUrl: "javascript:alert(1)",
      },
      { userId: "member_a", name: "Sofia" },
      1000
    );

    const added = trip.itinerary.find((d) => d.day === 1)?.activities[0];
    expect(added?.title).toBe("Old Town Market Mulled Wine");
    expect(added?.time).toBe("19:30");
    expect(added?.externalUrl).toBeUndefined();
    expect(added?.upvoterIds).toEqual(["member_a"]);

    // Non-creator member_b cannot edit, move, lock, or remove member_a's stop
    const blockedEdit = applyUpdateScheduleActivity(
      trip,
      1,
      "act_member_a",
      { title: "Hacked Title" },
      { userId: "member_b", isOrganizer: false }
    );
    expect(blockedEdit.itinerary.find((d) => d.day === 1)?.activities[0].title).toBe(
      "Old Town Market Mulled Wine"
    );

    const blockedRemove = applyRemoveScheduleActivity(trip, 1, "act_member_a", false);
    expect(blockedRemove.itinerary.find((d) => d.day === 1)?.activities).toHaveLength(1);

    const blockedLock = applyToggleScheduleLock(trip, 1, "act_member_a", false);
    expect(blockedLock.itinerary.find((d) => d.day === 1)?.activities[0].status).toBe("proposed");

    const blockedMeta = applyUpdateScheduleDayMeta(
      trip,
      1,
      { title: "Hacked Day" },
      false
    );
    expect(blockedMeta.itinerary.find((d) => d.day === 1)?.title).not.toBe("Hacked Day");

    // Creator member_a CAN edit and move their own item
    trip = applyUpdateScheduleActivity(
      trip,
      1,
      "act_member_a",
      { title: "Prague Christmas Market Dinner", day: 2 },
      { userId: "member_a", isOrganizer: false }
    );
    expect(trip.itinerary.find((d) => d.day === 1)?.activities).toHaveLength(0);
    expect(trip.itinerary.find((d) => d.day === 2)?.activities[0].title).toBe(
      "Prague Christmas Market Dinner"
    );

    // Any room member CAN vote
    trip = applyToggleScheduleVote(trip, 2, "act_member_a", "member_b");
    expect(trip.itinerary.find((d) => d.day === 2)?.activities[0].upvoterIds).toEqual([
      "member_a",
      "member_b",
    ]);

    // Organizer CAN lock, update day meta, and remove
    trip = applyToggleScheduleLock(trip, 2, "act_member_a", true);
    expect(trip.itinerary.find((d) => d.day === 2)?.activities[0].status).toBe("locked");

    trip = applyUpdateScheduleDayMeta(
      trip,
      2,
      { title: "Prague Castle & Markets", locationTag: "Prague" },
      true
    );
    expect(trip.itinerary.find((d) => d.day === 2)?.title).toBe("Prague Castle & Markets");

    trip = applyRemoveScheduleActivity(trip, 2, "act_member_a", true);
    expect(trip.itinerary.find((d) => d.day === 2)?.activities).toHaveLength(0);
  });

  it("reorders within the same slot, clears cost on edit, builds Maps routes, and skips Ideas in .ics", () => {
    let trip = makeBlankTrip();
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_1",
        day: 1,
        slot: "morning",
        category: "sightseeing",
        title: "Charles Bridge Walk",
        location: "Charles Bridge, Prague",
        estimatedCostPerPerson: 25,
      },
      { userId: "org_1", name: "Dmytro" },
      1000
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_evening",
        day: 1,
        slot: "evening",
        category: "food",
        title: "Riverside Dinner",
        location: "Vltava Bank, Prague",
      },
      { userId: "org_1", name: "Dmytro" },
      1001
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_2",
        day: 1,
        slot: "morning",
        category: "food",
        title: "Cafe Louvre Breakfast",
        location: "Narodni 22, Prague",
      },
      { userId: "org_1", name: "Dmytro" },
      1002
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_idea",
        day: 0,
        slot: "unscheduled",
        category: "activity",
        title: "Backup Thermal Spa",
        location: "Vienna",
      },
      { userId: "member_a", name: "Sofia" },
      1003
    );

    // Clear estimatedCostPerPerson explicitly with null
    trip = applyUpdateScheduleActivity(
      trip,
      1,
      "act_1",
      { estimatedCostPerPerson: null },
      { userId: "org_1", isOrganizer: true }
    );
    expect(
      trip.itinerary.find((d) => d.day === 1)?.activities.find((a) => a.id === "act_1")
        ?.estimatedCostPerPerson
    ).toBeUndefined();

    // Moving act_1 down in morning skips act_evening and swaps directly with act_2
    trip = applyMoveScheduleActivity(
      trip,
      { fromDay: 1, toDay: 1, activityId: "act_1", direction: "down" },
      { userId: "org_1", isOrganizer: true }
    );
    expect(trip.itinerary.find((d) => d.day === 1)?.activities.map((a) => a.id)).toEqual([
      "act_2",
      "act_evening",
      "act_1",
    ]);

    const day1 = trip.itinerary.find((d) => d.day === 1)!;
    const mapsUrl = buildDayGoogleMapsUrl(day1);
    expect(mapsUrl).toContain("https://www.google.com/maps/dir/");
    expect(mapsUrl).toContain("origin=Narodni+22%2C+Prague");
    expect(mapsUrl).toContain("destination=Charles+Bridge%2C+Prague");

    const ideas = trip.itinerary.find((d) => d.day === 0)!;
    expect(buildDayGoogleMapsUrl(ideas)).toBeNull();

    const ics = generateTripIcs(trip);
    expect(ics).toContain("Charles Bridge Walk");
    expect(ics).toContain("Cafe Louvre Breakfast");
    expect(ics).not.toContain("Backup Thermal Spa");
  });
});
