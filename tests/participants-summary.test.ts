import { describe, expect, it } from "vitest";
import { buildParticipantsSummary } from "@/lib/participants-summary";
import { SEED_TRIPS } from "@/lib/seed-data";

describe("buildParticipantsSummary", () => {
  it("preserves the signed-in viewer's own cap via budgetVisibility === 'self' and strictly masks everyone else", () => {
    const trip = {
      ...SEED_TRIPS[0],
      expectedGroupSize: 3,
      organizerId: "convex_subject_1",
      organizerName: "Your friend",
      participants: [
        {
          ...SEED_TRIPS[0].participants[0],
          userId: "convex_subject_1",
          name: "Your friend",
          initials: "YF",
          role: "organizer" as const,
          budgetMaxPrivate: 1050,
          budgetVisibility: "self" as const,
          dietaryTags: ["Vegetarian"],
          travelVibe: ["Balanced Pace", "Food & Wine"],
        },
        {
          ...SEED_TRIPS[0].participants[1],
          userId: "convex_subject_2",
          name: "Elena Martinez",
          initials: "EM",
          role: "member" as const,
          budgetMaxPrivate: 1800,
          budgetVisibility: "masked" as const,
          dietaryTags: ["Gluten-free"],
          travelVibe: ["Food & Wine"],
        },
      ],
    };

    const summary = buildParticipantsSummary(trip, {
      userId: "user_organizer",
      name: "Dmytro",
      initials: "DM",
      email: "dmitriy@example.com",
    });

    expect(summary.effectiveUserId).toBe("convex_subject_1");
    expect(summary.roster[0].name).toBe("Dmytro");
    expect(summary.roster[0].initials).toBe("DM");
    expect(summary.roster[0].budgetVisibility).toBe("self");
    expect(summary.roster[0].budgetMaxPrivate).toBe(1050);

    // CRITICAL PRIVACY GUARDRAIL: non-self participant's budgetMaxPrivate MUST be stripped
    expect(summary.roster[1].budgetVisibility).toBe("masked");
    expect(summary.roster[1].budgetMaxPrivate).toBeUndefined();

    expect(summary.joinedCount).toBe(2);
    expect(summary.missingCount).toBe(1);
    expect(summary.subtitle).toBe("2 of 3 joined · waiting on 1 friend");
    expect(summary.vibes).toEqual(["Balanced Pace", "Food & Wine"]);
    expect(summary.dietaryNotes).toEqual([
      { memberName: "Dmytro", tag: "Vegetarian" },
      { memberName: "Elena", tag: "Gluten-free" },
    ]);
  });

  it("computes real date window availability and ranks destinations by vote count", () => {
    const trip = {
      ...SEED_TRIPS[0],
      currency: "EUR",
      expectedGroupSize: 2,
      candidateWindows: [
        {
          id: "win_1",
          label: "Window 1: Dec 26–30 (4 nights)",
          start: "2026-12-26",
          end: "2026-12-30",
          timezone: "CET",
          locked: true,
        },
      ],
      destinationCandidates: [
        { ...SEED_TRIPS[0].destinationCandidates[0], id: "d1", name: "Vienna, Austria", votes: 1, estimatedCostPerPerson: 1100 },
        { ...SEED_TRIPS[0].destinationCandidates[0], id: "d2", name: "Bratislava, Slovakia", votes: 2, estimatedCostPerPerson: 850 },
      ],
      participants: [
        {
          ...SEED_TRIPS[0].participants[0],
          selectedWindowIds: ["win_1"],
          quizCompleted: true,
        },
      ],
    };

    const summary = buildParticipantsSummary(trip, {
      userId: trip.participants[0].userId,
      name: "Dmytro",
      initials: "DM",
    });

    expect(summary.windows).toEqual([
      {
        id: "win_1",
        label: "Dec 26–30 · 4 nights",
        availableCount: 1,
        targetSize: 2,
        pct: 50,
      },
    ]);
    expect(summary.destinations[0].name).toBe("Bratislava");
    expect(summary.destinations[0].isLeading).toBe(true);
    expect(summary.destinations[0].estimateLabel).toBe("~€850/pp");
    expect(summary.destinations[1].name).toBe("Vienna");
    expect(summary.destinations[1].isLeading).toBe(false);
  });
});
