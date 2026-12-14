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
  applyUpdateTripDates,
  buildDayGoogleMapsUrl,
  buildDayHourlyTimeline,
  canEditDayMeta,
  canLockScheduleItem,
  canRemoveScheduleItem,
  canUpdateScheduleItem,
  deriveLocalTimePeriod,
  extractTripAnchorsForDay,
  formatIsoDateRangeLabel,
  hasDistinctDayLocation,
  parseLocalTimeMinutes,
  previewTripDateReschedule,
  resolveActivityCreatorName,
  resolveTripDestinationLabel,
  resolveTripTimezone,
  scaffoldTripDays,
  sortActivitiesByLocalTime,
} from "@/lib/schedule-planner";
import { SEED_TRIPS } from "@/lib/seed-data";
import type { ItineraryActivity, TripRoom } from "@/lib/types";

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
        time: "19:30",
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
    expect(added?.slot).toBe("evening");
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
});

describe("Schedule Planner — Local Time Splitting, Sorting & Export", () => {
  it("splits stops by destination local time, sorts chronologically, and skips Ideas in .ics", () => {
    expect(resolveTripTimezone(makeBlankTrip())).toBe("Europe/Prague");
    expect(parseLocalTimeMinutes("09:30")).toBe(570);
    expect(parseLocalTimeMinutes("Anytime")).toBeNull();
    expect(deriveLocalTimePeriod("09:30")).toBe("morning");
    expect(deriveLocalTimePeriod("12:00")).toBe("afternoon");
    expect(deriveLocalTimePeriod("17:00")).toBe("evening");
    expect(deriveLocalTimePeriod("Anytime")).toBe("unscheduled");

    let trip = makeBlankTrip();
    // Add evening stop first, then untimed stop, then early morning stop -> should auto-sort chronologically
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_evening",
        day: 1,
        time: "19:30",
        category: "food",
        title: "Riverside Dinner",
        location: "Vltava Bank, Prague",
      },
      { userId: "org_1", name: "Dmytro" },
      1000
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_flex_1",
        day: 1,
        time: "Anytime",
        category: "downtime",
        title: "Coffee Stroll",
        location: "",
      },
      { userId: "org_1", name: "Dmytro" },
      1001
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_morning",
        day: 1,
        time: "09:00",
        category: "sightseeing",
        title: "Charles Bridge Walk",
        location: "Charles Bridge, Prague",
        estimatedCostPerPerson: 25,
      },
      { userId: "org_1", name: "Dmytro" },
      1002
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_afternoon",
        day: 1,
        time: "14:00",
        category: "food",
        title: "Cafe Louvre Lunch",
        location: "Narodni 22, Prague",
      },
      { userId: "org_1", name: "Dmytro" },
      1003
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_flex_2",
        day: 1,
        time: "Anytime",
        category: "downtime",
        title: "Souvenir Shops",
        location: "",
      },
      { userId: "org_1", name: "Dmytro" },
      1004
    );
    trip = applyAddScheduleActivity(
      trip,
      {
        id: "act_idea",
        day: 0,
        time: "Anytime",
        category: "activity",
        title: "Backup Thermal Spa",
        location: "Vienna",
      },
      { userId: "member_a", name: "Sofia" },
      1005
    );

    expect(trip.itinerary.find((d) => d.day === 1)?.activities.map((a) => a.id)).toEqual([
      "act_morning",
      "act_afternoon",
      "act_evening",
      "act_flex_1",
      "act_flex_2",
    ]);

    // Clear estimatedCostPerPerson explicitly with null and update time from morning -> evening
    trip = applyUpdateScheduleActivity(
      trip,
      1,
      "act_morning",
      { estimatedCostPerPerson: null, time: "21:00" },
      { userId: "org_1", isOrganizer: true }
    );
    const movedAct = trip.itinerary.find((d) => d.day === 1)?.activities.find((a) => a.id === "act_morning");
    expect(movedAct?.estimatedCostPerPerson).toBeUndefined();
    expect(movedAct?.slot).toBe("evening");
    expect(trip.itinerary.find((d) => d.day === 1)?.activities.map((a) => a.id)).toEqual([
      "act_afternoon",
      "act_evening",
      "act_morning",
      "act_flex_1",
      "act_flex_2",
    ]);

    // Reorder untimed Anytime items within their period
    trip = applyMoveScheduleActivity(
      trip,
      { fromDay: 1, toDay: 1, activityId: "act_flex_2", direction: "up" },
      { userId: "org_1", isOrganizer: true }
    );
    expect(
      sortActivitiesByLocalTime(trip.itinerary.find((d) => d.day === 1)!.activities).map((a) => a.id)
    ).toEqual(["act_afternoon", "act_evening", "act_morning", "act_flex_2", "act_flex_1"]);

    const day1 = trip.itinerary.find((d) => d.day === 1)!;
    const mapsUrl = buildDayGoogleMapsUrl(day1);
    expect(mapsUrl).toContain("https://www.google.com/maps/dir/");
    expect(mapsUrl).toContain("origin=Narodni+22%2C+Prague");
    expect(mapsUrl).toContain("destination=Charles+Bridge%2C+Prague");

    const ideas = trip.itinerary.find((d) => d.day === 0)!;
    expect(buildDayGoogleMapsUrl(ideas)).toBeNull();

    const ics = generateTripIcs(trip);
    expect(ics).toContain("Charles Bridge Walk");
    expect(ics).toContain("Cafe Louvre Lunch");
    expect(ics).not.toContain("Backup Thermal Spa");
  });

  it("reorders equal-time stops cleanly even when raw itinerary started unsorted", () => {
    const rawUnsortedTrip = makeBlankTrip();
    const { days } = scaffoldTripDays(rawUnsortedTrip);
    const makeAct = (id: string, time: string, title: string) => ({
      id,
      time,
      slot: "morning" as const,
      category: "sightseeing" as const,
      status: "proposed" as const,
      icon: "sightseeing",
      title,
      description: "",
      location: "Prague",
      createdByUserId: "org_1",
      createdByName: "Dmytro",
      upvoterIds: ["org_1"],
      verifiedAt: 1000,
      freshnessStatus: "unverified" as const,
    });

    rawUnsortedTrip.itinerary = days.map((d) =>
      d.day === 1
        ? {
            ...d,
            activities: [
              makeAct("m_09_a", "09:00", "Meet at Square"),
              makeAct("m_10", "10:00", "Castle Tour"),
              makeAct("m_09_b", "09:00", "Grab Coffee"),
            ],
          }
        : d
    );

    const moved = applyMoveScheduleActivity(
      rawUnsortedTrip,
      { fromDay: 1, toDay: 1, activityId: "m_09_a", direction: "down" },
      { userId: "org_1", isOrganizer: true }
    );
    expect(moved.itinerary.find((d) => d.day === 1)?.activities.map((a) => a.id)).toEqual([
      "m_09_b",
      "m_09_a",
      "m_10",
    ]);

    // Attempting to push m_09_a past m_10 (different minute) is a clean no-op
    const blockedCrossMinute = applyMoveScheduleActivity(
      moved,
      { fromDay: 1, toDay: 1, activityId: "m_09_a", direction: "down" },
      { userId: "org_1", isOrganizer: true }
    );
    expect(
      blockedCrossMinute.itinerary.find((d) => d.day === 1)?.activities.map((a) => a.id)
    ).toEqual(["m_09_b", "m_09_a", "m_10"]);
  });
});

function makeHourlyAct(id: string, title: string, time: string): ItineraryActivity {
  return {
    id,
    time,
    icon: "sparkles",
    title,
    description: "",
    location: "",
    slot: "unscheduled",
    status: "proposed",
    verifiedAt: 0,
    freshnessStatus: "unverified",
    createdByUserId: "org_1",
  };
}

describe("Schedule Planner — Hourly Day Timeline", () => {
  it("builds default 08:00..22:00 hourly buckets when day has no out-of-band stops", () => {
    const result = buildDayHourlyTimeline({
      activities: [makeHourlyAct("a1", "Museum", "10:30")],
    });
    expect(result.anytime).toEqual([]);
    expect(result.hours.length).toBe(15);
    expect(result.hours[0].hour).toBe(8);
    expect(result.hours[0].label).toBe("08:00");
    expect(result.hours[0].period).toBe("morning");
    expect(result.hours[result.hours.length - 1].hour).toBe(22);
    expect(result.hours[result.hours.length - 1].period).toBe("evening");
    const bucket10 = result.hours.find((b) => b.hour === 10);
    expect(bucket10?.activities.map((a) => a.id)).toEqual(["a1"]);
  });

  it("auto-expands earlier/later hours, orders same-hour stops by minute, and separates anytime stops", () => {
    const result = buildDayHourlyTimeline({
      activities: [
        makeHourlyAct("late", "Night Train Arrival", "23:30"),
        makeHourlyAct("flex", "Flexible Pastry Backup", ""),
        makeHourlyAct("m9_b", "Coffee", "09:45"),
        makeHourlyAct("early", "Airport Express", "06:15"),
        makeHourlyAct("m9_a", "Old Town Walk", "09:15"),
      ],
    });
    expect(result.hours[0].hour).toBe(6);
    expect(result.hours[0].label).toBe("06:00");
    expect(result.hours[result.hours.length - 1].hour).toBe(23);
    expect(result.hours.length).toBe(18);
    expect(result.anytime.map((a) => a.id)).toEqual(["flex"]);
    const bucket9 = result.hours.find((b) => b.hour === 9);
    expect(bucket9?.activities.map((a) => a.id)).toEqual(["m9_a", "m9_b"]);
    const bucket14 = result.hours.find((b) => b.hour === 14);
    expect(bucket14?.period).toBe("afternoon");
  });

  it("hasDistinctDayLocation avoids redundant location badges when title already names the place", () => {
    expect(
      hasDistinctDayLocation({
        title: "Arrival & Bratislava · Vienna · Budapest",
        locationTag: "Bratislava · Vienna · Budapest",
      })
    ).toBe(false);
    expect(
      hasDistinctDayLocation({
        title: "Old Town Walk in PRAGUE",
        locationTag: "  prague ",
      })
    ).toBe(false);
    expect(
      hasDistinctDayLocation({
        title: "Day 1: Arrival",
        locationTag: "   ",
      })
    ).toBe(false);
    expect(
      hasDistinctDayLocation({
        title: "Christmas Markets Loop",
        locationTag: "Vienna",
      })
    ).toBe(true);
  });

  it("normalizes legacy Destination placeholders and resolves real creator names", () => {
    const trip = makeBlankTrip();
    trip.locationSummary = "Voting Open";
    trip.regionLabel = "Budapest";
    trip.destinationCandidates = [];
    trip.itinerary = [
      {
        day: 1,
        dateLabel: "Sat, Dec 26",
        isoDate: "2026-12-26",
        title: "Arrival & Destination",
        status: "voting",
        statusBadge: "Open",
        locationTag: "Destination",
        activities: [],
      },
      {
        day: 2,
        dateLabel: "Sun, Dec 27",
        isoDate: "2026-12-27",
        title: "Day 2 in Destination",
        status: "voting",
        statusBadge: "Open",
        locationTag: "Destination",
        activities: [],
      },
    ];

    expect(resolveTripDestinationLabel(trip)).toBe("Budapest");
    const { days } = scaffoldTripDays(trip);
    expect(days[0]?.title).toBe("Arrival in Budapest");
    expect(days[1]?.title).toBe("Day 2 · Budapest");
    expect(days[0]?.locationTag).toBe("Budapest");

    const participants = [
      { userId: "u1", name: "Dmytro" },
      { userId: "u2", name: "Your friend" },
    ];
    expect(
      resolveActivityCreatorName(
        { createdByUserId: "u1", createdByName: "Your friend" },
        participants,
        "u1"
      )
    ).toBe("You");
    expect(
      resolveActivityCreatorName(
        { createdByUserId: "u1", createdByName: "Your friend" },
        participants,
        "u2"
      )
    ).toBe("Dmytro");
    expect(
      resolveActivityCreatorName(
        { createdByUserId: "u2", createdByName: "Your friend" },
        participants,
        "u1"
      )
    ).toBeUndefined();
  });

  it("reschedules trip dates cleanly, preserving matching stops and moving removed-day stops to Ideas", () => {
    let trip = makeBlankTrip();
    trip = applyAddScheduleActivity(
      trip,
      { day: 1, time: "10:00", category: "food", title: "Early Coffee on Dec 26", location: "Prague" },
      { userId: "org_1", name: "Dmytro" },
      1000
    );
    trip = applyAddScheduleActivity(
      trip,
      { day: 2, time: "19:00", category: "stay", title: "Hotel Check-in on Dec 27", location: "Prague" },
      { userId: "org_1", name: "Dmytro" },
      2000
    );
    trip = applyAddScheduleActivity(
      trip,
      { day: 5, time: "09:20", category: "transport", title: "Departure on Dec 30", location: "Prague" },
      { userId: "org_1", name: "Dmytro" },
      3000
    );

    expect(formatIsoDateRangeLabel("2026-12-27", "2026-12-30")).toBe("Dec 27–30");
    expect(formatIsoDateRangeLabel("2026-12-27", "2027-01-02")).toBe("Dec 27 – Jan 2");

    const preview = previewTripDateReschedule(trip, "2026-12-27", "2026-12-30");
    expect(preview.valid).toBe(true);
    expect(preview.dayCount).toBe(4);
    expect(preview.nightsCount).toBe(3);
    expect(preview.keptStopsCount).toBe(2);
    expect(preview.movedToIdeasCount).toBe(1);

    // Non-organizer cannot reschedule
    expect(applyUpdateTripDates(trip, "2026-12-27", "2026-12-30", false)).toBe(trip);

    // Organizer reschedules Dec 26–30 -> Dec 27–30
    const updated = applyUpdateTripDates(trip, "2026-12-27", "2026-12-30", true);
    expect(updated.dateRangeLabel).toBe("Dec 27–30");
    expect(updated.nightsCount).toBe(3);
    const { days, ideasDay } = scaffoldTripDays(updated);
    expect(days).toHaveLength(4);
    expect(days[0]?.isoDate).toBe("2026-12-27");
    expect(days[0]?.activities.map((a) => a.title)).toContain("Hotel Check-in on Dec 27");
    expect(days[3]?.isoDate).toBe("2026-12-30");
    expect(days[3]?.activities.map((a) => a.title)).toContain("Departure on Dec 30");
    expect(ideasDay.activities.map((a) => a.title)).toContain("Early Coffee on Dec 26");
  });
});
