import { describe, expect, it } from "vitest";
import {
  applyAddStayNote,
  applyConfirmStayBooking,
  applyDeleteStayNote,
  applyRemoveStayOption,
  applySaveStayOption,
  applyUpdateStayOption,
  applyVoteStayOption,
  canEditOrRemoveOption,
  computeNetVotes,
  computeShortlistLeaders,
  sortAndFilterShortlist,
} from "../src/lib/stay-shortlist";
import {
  formatCleanProviderLabel,
  formatCompactCurrency,
} from "../src/components/dashboard/bookings/booking-ui-tokens";
import type { TripRoom } from "../src/lib/types";

function makeBaseRoom(): TripRoom {
  return {
    slug: "prague-winter",
    title: "Prague Christmas Markets",
    regionLabel: "Czechia",
    locationSummary: "Prague",
    dateRangeLabel: "Dec 12 – Dec 16",
    nightsCount: 4,
    synopsis: "Winter group getaway",
    coverGradient: "from-primary to-secondary",
    organizerId: "user_org",
    organizerName: "Dmytro",
    hostNote: "Welcome!",
    expectedGroupSize: 4,
    status: "planning",
    currency: "EUR",
    tripBriefPrompt: "Prague winter trip",
    candidateWindows: [
      {
        id: "win_1",
        label: "Dec 12 – Dec 16",
        start: "2026-12-12",
        end: "2026-12-16",
        timezone: "Europe/Prague",
        locked: true,
      },
    ],
    destinationCandidates: [],
    allowDestinationWriteIns: true,
    budgetRule: {
      mode: "floor_bound",
      currency: "EUR",
      targetRangeMin: 400,
      targetRangeMax: 600,
      floorCapComputed: 500,
      decisionWindowHours: 48,
    },
    participants: [
      {
        userId: "user_org",
        name: "Dmytro",
        initials: "DM",
        role: "organizer",
        roleBadge: "Organizer",
        depositPaid: 0,
        quizCompleted: true,
        selectedWindowIds: ["win_1"],
        availability: [],
        votedDestinationIds: [],
        travelVibe: [],
        dietaryTags: [],
      },
      {
        userId: "user_alex",
        name: "Alex",
        initials: "AL",
        role: "member",
        roleBadge: "Member",
        depositPaid: 0,
        quizCompleted: true,
        selectedWindowIds: ["win_1"],
        availability: [],
        votedDestinationIds: [],
        travelVibe: [],
        dietaryTags: [],
      },
    ],
    itinerary: [],
    bookings: [],
    transportLegs: [],
    polls: [],
    milestones: [],
    expenses: [],
    settlements: [],
    messages: [],
  };
}

describe("collaborative stay shortlist workflow", () => {
  it("saves custom Airbnb/Booking options with per-person math, PAN redaction, and initial author upvote", () => {
    const room = makeBaseRoom();
    const updated = applySaveStayOption(
      room,
      {
        title: "Old Town Loft card 4532 1488 0343 6467",
        externalUrl: "https://www.airbnb.com/rooms/882211",
        totalCost: 800,
        note: "Great kitchen, near square",
      },
      { userId: "user_alex", name: "Alex" },
      1000
    );

    expect(updated.bookings).toHaveLength(1);
    const saved = updated.bookings[0];
    expect(saved.status).toBe("proposed");
    expect(saved.provider).toBe("Airbnb");
    expect(saved.title).toContain("[REDACTED-CARD]");
    expect(saved.title).not.toContain("4532");
    // Planned group size is max(activeCount=2, expectedGroupSize=4) = 4 -> 800 / 4 = 200
    expect(saved.perPersonCost).toBe(200);
    expect(saved.upvoterIds).toEqual(["user_alex"]);
    expect(saved.notes?.[0]?.text).toBe("Great kitchen, near square");
  });

  it("toggles upvotes and downvotes cleanly without duplicate votes", () => {
    let room = applySaveStayOption(
      makeBaseRoom(),
      { title: "Boutique Suites", totalCost: 600, sourceType: "ai_search" },
      { userId: "user_org", name: "Dmytro" },
      1000
    );
    const id = room.bookings[0].id;

    // Second user upvotes
    room = applyVoteStayOption(room, id, "up", "user_alex");
    expect(computeNetVotes(room.bookings[0])).toBe(2);

    // Same user switches to downvote -> removed from upvoters, added to downvoters
    room = applyVoteStayOption(room, id, "down", "user_alex");
    expect(room.bookings[0].upvoterIds).toEqual(["user_org"]);
    expect(room.bookings[0].downvoterIds).toEqual(["user_alex"]);
    expect(computeNetVotes(room.bookings[0])).toBe(0);

    // Clicking down again clears the vote
    room = applyVoteStayOption(room, id, "down", "user_alex");
    expect(room.bookings[0].downvoterIds).toEqual([]);
    expect(computeNetVotes(room.bookings[0])).toBe(1);
  });

  it("supports editing, adding/deleting notes, removing, and RBAC checks", () => {
    let room = applySaveStayOption(
      makeBaseRoom(),
      { title: "Villa One", totalCost: 1000 },
      { userId: "user_alex", name: "Alex" },
      1000
    );
    const id = room.bookings[0].id;

    expect(canEditOrRemoveOption(room.bookings[0], "user_alex", false)).toBe(true);
    expect(canEditOrRemoveOption(room.bookings[0], "user_org", true)).toBe(true);
    expect(canEditOrRemoveOption(room.bookings[0], "user_other", false)).toBe(false);

    room = applyUpdateStayOption(room, id, { title: "Villa One Renovated", totalCost: 900 });
    expect(room.bookings[0].title).toBe("Villa One Renovated");
    expect(room.bookings[0].perPersonCost).toBe(225);

    room = applyAddStayNote(room, id, "Has rooftop terrace", { userId: "user_org", name: "Dmytro" }, 2000);
    const noteId = room.bookings[0].notes?.[0]?.id ?? "";
    expect(room.bookings[0].notes).toHaveLength(1);

    room = applyDeleteStayNote(room, id, noteId);
    expect(room.bookings[0].notes).toHaveLength(0);

    room = applyRemoveStayOption(room, id);
    expect(room.bookings).toHaveLength(0);
  });

  it("promotes a shortlisted stay to confirmed and optionally logs a shared expense", () => {
    let room = applySaveStayOption(
      makeBaseRoom(),
      { title: "Riverside Apartment", totalCost: 700 },
      { userId: "user_org", name: "Dmytro" },
      1000
    );
    const id = room.bookings[0].id;

    room = applyConfirmStayBooking(
      room,
      id,
      { bookingRef: "#BK-4499", finalTotalCost: 720, alsoLogExpense: true },
      { userId: "user_org", name: "Dmytro" },
      3000
    );

    expect(room.bookings[0].status).toBe("confirmed");
    expect(room.bookings[0].bookingRef).toBe("#BK-4499");
    expect(room.bookings[0].totalCost).toBe(720);
    expect(room.expenses).toHaveLength(1);
    expect(room.expenses[0].amount).toBe(720);
    expect(room.expenses[0].taggedParticipantIds).toEqual(["user_org", "user_alex"]);
  });

  it("sorts and filters shortlisted stays accurately", () => {
    let room = applySaveStayOption(
      makeBaseRoom(),
      { title: "Expensive AI Pick", totalCost: 1200, sourceType: "ai_search", rating: 9.4 },
      { userId: "user_org", name: "Dmytro" },
      1000
    );
    room = applySaveStayOption(
      room,
      { title: "Budget Crew Pick", totalCost: 500, sourceType: "custom_link", rating: 8.6 },
      { userId: "user_alex", name: "Alex" },
      2000
    );

    const byPrice = sortAndFilterShortlist(room.bookings, "price_asc", "all");
    expect(byPrice[0].title).toBe("Budget Crew Pick");

    const aiOnly = sortAndFilterShortlist(room.bookings, "rating", "ai");
    expect(aiOnly).toHaveLength(1);
    expect(aiOnly[0].title).toBe("Expensive AI Pick");
  });

  it("clears stale affiliateDealId when editing URL to Airbnb, recomputes nights, and preserves freeCancellationUntilIso", () => {
    let room = applySaveStayOption(
      makeBaseRoom(),
      {
        title: "Hotel Old Town",
        totalCost: 1000,
        startDateIso: "2026-12-12",
        endDateIso: "2026-12-16",
        affiliateDealId: "dl_book_abc123",
        externalUrl: "https://www.booking.com/hotel/cz/old-town.html",
        freeCancellationUntilIso: "2026-12-08",
      },
      { userId: "user_org", name: "Dmytro" },
      1000
    );
    const id = room.bookings[0].id;
    expect(room.bookings[0].affiliateDealId).toBe("dl_book_abc123");
    expect(room.bookings[0].nights).toBe(4);
    expect(room.bookings[0].freeCancellationUntilIso).toBe("2026-12-08");

    // Edit URL to Airbnb and extend stay to 7 nights
    room = applyUpdateStayOption(room, id, {
      externalUrl: "https://www.airbnb.com/rooms/555444",
      startDateIso: "2026-12-12",
      endDateIso: "2026-12-19",
    });
    expect(room.bookings[0].affiliateDealId).toBeUndefined();
    expect(room.bookings[0].externalUrl).toBe("https://www.airbnb.com/rooms/555444");
    expect(room.bookings[0].nights).toBe(7);
    expect(room.bookings[0].freeCancellationUntilIso).toBe("2026-12-08");

    // Confirming twice is idempotent and does not duplicate ledger expenses
    room = applyConfirmStayBooking(
      room,
      id,
      { bookingRef: "#AIR-77", alsoLogExpense: true },
      { userId: "user_org", name: "Dmytro" },
      2000
    );
    room = applyConfirmStayBooking(
      room,
      id,
      { bookingRef: "#AIR-77", alsoLogExpense: true },
      { userId: "user_org", name: "Dmytro" },
      3000
    );
    expect(room.expenses).toHaveLength(1);
  });

  it("computes honest leaders without highlighting every card during 3+ way ties", () => {
    let room = makeBaseRoom();
    room = applySaveStayOption(
      room,
      { title: "Apollo Hotel", totalCost: 500, rating: 8.7 },
      { userId: "user_org", name: "Dmytro" },
      1000
    );
    room = applySaveStayOption(
      room,
      { title: "Crowne Plaza", totalCost: 610, rating: 8.8 },
      { userId: "user_org", name: "Dmytro" },
      1001
    );
    room = applySaveStayOption(
      room,
      { title: "Radisson Blu", totalCost: 715, rating: 9.1 },
      { userId: "user_org", name: "Dmytro" },
      1002
    );

    // All 3 newly saved options start tied at +1: none should be marked sole or tied_pair leader
    const tiedThree = computeShortlistLeaders(room.bookings);
    expect(tiedThree.tiedAtTopCount).toBe(3);
    expect(tiedThree.soleLeaderId).toBeNull();
    expect(tiedThree.tiedPairIds.size).toBe(0);
    expect(tiedThree.bestValueStay?.title).toBe("Apollo Hotel");
    expect(tiedThree.highestRatedStay?.title).toBe("Radisson Blu");

    // Upvoting Apollo breaks the tie cleanly into a single Crew Favorite
    room = applyVoteStayOption(room, room.bookings[0].id, "up", "user_guest");
    const sole = computeShortlistLeaders(room.bookings);
    expect(sole.soleLeaderId).toBe(room.bookings[0].id);
    expect(sole.tiedAtTopCount).toBe(1);

    // Upvoting Crowne Plaza creates a 2-way tie
    room = applyVoteStayOption(room, room.bookings[1].id, "up", "user_guest");
    const pair = computeShortlistLeaders(room.bookings);
    expect(pair.soleLeaderId).toBeNull();
    expect(pair.tiedPairIds.size).toBe(2);
  });

  it("sanitizes legacy provider labels and formats compact currency cleanly", () => {
    expect(formatCleanProviderLabel("Booking.com · Live Rate")).toBe("Booking.com");
    expect(formatCleanProviderLabel("LiteAPI · Sandbox Rate")).toBe("Booking.com");
    expect(formatCleanProviderLabel("Airbnb")).toBe("Airbnb");
    expect(formatCompactCurrency(1050, "EUR")).toBe("€1,050");
    expect(formatCompactCurrency(251.03, "EUR")).toBe("€251.03");
  });
});
