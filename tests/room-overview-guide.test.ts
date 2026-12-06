import { describe, expect, it } from "vitest";
import {
  buildDestinationShortlist,
  buildRoomChecklist,
  cleanTripSynopsis,
} from "@/lib/room-overview-guide";
import { SEED_TRIPS } from "@/lib/seed-data";

describe("room-overview-guide helpers", () => {
  it("strips internal prompt debug prefixes from trip synopsis", () => {
    expect(
      cleanTripSynopsis('Organized via Facie AI from prompt: "Bratislava, Dec 26-30"')
    ).toBeNull();
    expect(cleanTripSynopsis("   ")).toBeNull();
    expect(cleanTripSynopsis("Four days of festive markets along the Danube.")).toBe(
      "Four days of festive markets along the Danube."
    );
  });

  it("highlights 'Invite your crew' as the single active step for a newly created trip", () => {
    const checklist = buildRoomChecklist(
      {
        status: "onboarding",
        expectedGroupSize: 2,
        participants: [SEED_TRIPS[0].participants[0]],
        destinationCandidates: SEED_TRIPS[0].destinationCandidates,
        polls: [],
        bookings: [],
        transportLegs: [],
        itinerary: [],
        nightsCount: 4,
      },
      "/dashboard/rooms/danube-markets"
    );

    expect(checklist.completedCount).toBe(0);
    expect(checklist.allReady).toBe(false);
    expect(checklist.steps.map((s) => s.status)).toEqual([
      "current",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
    expect(checklist.steps[0].id).toBe("invite");
    expect(checklist.steps[0].actionKind).toBe("copy_invite");
  });

  it("advances to voting when all travelers joined and an open poll exists", () => {
    const openPoll = {
      id: "poll_1",
      category: "general" as const,
      title: "Which city should we base in?",
      contextNote: "Vote by Friday",
      status: "open" as const,
      closingLabel: "24h left",
      options: [],
    };
    const checklist = buildRoomChecklist(
      {
        status: "planning",
        expectedGroupSize: 1,
        participants: [SEED_TRIPS[0].participants[0]],
        destinationCandidates: SEED_TRIPS[0].destinationCandidates,
        polls: [openPoll],
        bookings: [],
        transportLegs: [],
        itinerary: [],
        nightsCount: 4,
      },
      "/dashboard/rooms/danube-markets"
    );

    expect(checklist.steps[0].status).toBe("done");
    expect(checklist.steps[1].status).toBe("current");
    expect(checklist.steps[1].actionKind).toBe("open_poll");
    expect(checklist.steps[1].linkedPollId).toBe("poll_1");
  });

  it("marks all steps ready for a booked trip with bookings and itinerary", () => {
    const bookedTrip = SEED_TRIPS[0];
    const checklist = buildRoomChecklist(
      {
        ...bookedTrip,
        status: "booked",
        polls: [],
      },
      `/dashboard/rooms/${bookedTrip.slug}`
    );

    expect(checklist.allReady).toBe(true);
    expect(checklist.completedCount).toBe(4);
    expect(checklist.steps.every((s) => s.status === "done")).toBe(true);
  });

  it("sorts destination shortlist by votes and formats estimates with trip currency", () => {
    const shortlist = buildDestinationShortlist({
      currency: "USD",
      destinationCandidates: [
        { ...SEED_TRIPS[0].destinationCandidates[0], id: "d1", name: "Vienna, Austria", votes: 1, estimatedCostPerPerson: 950 },
        { ...SEED_TRIPS[0].destinationCandidates[0], id: "d2", name: "Bratislava, Slovakia", votes: 3, estimatedCostPerPerson: 780 },
      ],
    });

    expect(shortlist[0].id).toBe("d2");
    expect(shortlist[0].isTopPick).toBe(true);
    expect(shortlist[0].estimateLabel).toBe("~$780/pp");
    expect(shortlist[1].isTopPick).toBe(false);
  });
});
