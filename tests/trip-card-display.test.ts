import { describe, expect, it } from "vitest";
import {
  buildShortInviteUrl,
  buildTripsOverviewSubtitle,
  cleanDateRangeLabel,
  computeNightsCount,
  formatCurrencyAmount,
  formatTripDateLine,
  getTripInviteCode,
  pickCoverGradient,
  pickTripNextStep,
  resolveHostDisplay,
} from "@/lib/trip-card-display";
import { generateShortCode, isShortCode, matchesTripKey } from "@/lib/short-code";
import { SEED_TRIPS } from "@/lib/seed-data";

describe("trip-card-display helpers", () => {
  it("computes accurate nights from ISO dates and window label fallbacks", () => {
    expect(computeNightsCount("2026-12-26", "2026-12-30")).toBe(4);
    expect(computeNightsCount("2026-10-10", "2026-10-19")).toBe(9);
    expect(computeNightsCount(undefined, undefined, "Window 1: Dec 26–30 (4 nights)")).toBe(4);
    expect(computeNightsCount(undefined, undefined, "Dates TBD", 3)).toBe(3);
  });

  it("cleans duplicate night suffixes and formats single consistent date line", () => {
    expect(cleanDateRangeLabel("Window 1: Dec 26–30 (4 nights)")).toBe("Dec 26–30");
    expect(formatTripDateLine("Dec 26–30 (4 nights)", 4)).toBe("Dec 26–30 · 4 nights");
    expect(formatTripDateLine("May 1–2", 1)).toBe("May 1–2 · 1 night");
  });

  it("formats currency amounts using the trip currency code", () => {
    expect(formatCurrencyAmount(1050, "EUR")).toBe("€1,050");
    expect(formatCurrencyAmount(900, "USD")).toBe("$900");
    expect(formatCurrencyAmount(750, "GBP")).toBe("£750");
    expect(formatCurrencyAmount(1200, "CHF")).toBe("CHF 1,200");
  });

  it("resolves stale 'Your friend' organizer placeholder to 'Hosted by you' and real initials", () => {
    const result = resolveHostDisplay(
      {
        organizerId: "convex_user_1",
        organizerName: "Your friend",
        participants: [
          {
            userId: "convex_user_1",
            name: "Your friend",
            initials: "YF",
            role: "organizer",
            roleBadge: "Organizer",
            depositPaid: 0,
            quizCompleted: true,
            selectedWindowIds: [],
            availability: [],
            votedDestinationIds: [],
            travelVibe: [],
            dietaryTags: [],
          },
        ],
      },
      { userId: "user_organizer", name: "Dmytro", initials: "DM", email: "dmitriy@example.com" }
    );

    expect(result.isSelfHost).toBe(true);
    expect(result.hostLabel).toBe("Hosted by you");
    expect(result.participants[0].name).toBe("Dmytro");
    expect(result.participants[0].initials).toBe("DM");
  });

  it("does not misattribute another organizer's 'Your friend' trip with multiple participants", () => {
    const result = resolveHostDisplay(
      {
        organizerId: "user_alice",
        organizerName: "Your friend",
        participants: [
          {
            userId: "user_alice",
            name: "Your friend",
            initials: "YF",
            email: "alice@example.com",
            role: "organizer",
            roleBadge: "Organizer",
            depositPaid: 0,
            quizCompleted: true,
            selectedWindowIds: [],
            availability: [],
            votedDestinationIds: [],
            travelVibe: [],
            dietaryTags: [],
          },
          {
            userId: "user_dmytro",
            name: "Dmytro",
            initials: "DM",
            email: "dmitriy@example.com",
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
      },
      { userId: "user_organizer", name: "Dmytro", initials: "DM", email: "dmitriy@example.com" }
    );

    expect(result.isSelfHost).toBe(false);
    expect(result.hostLabel).toBe("Group trip");
    expect(result.participants[0].initials).toBe("YF");
  });

  it("keeps another organizer's real name intact", () => {
    const result = resolveHostDisplay(
      {
        organizerId: "user_marco",
        organizerName: "Marco Rossi",
        participants: [],
      },
      { userId: "user_dmytro", name: "Dmytro", initials: "DM" }
    );

    expect(result.isSelfHost).toBe(false);
    expect(result.hostLabel).toBe("Host: Marco Rossi");
  });

  it("prioritizes open votes, then missing friends, then bookings/itinerary/ready", () => {
    expect(
      pickTripNextStep({
        status: "onboarding",
        expectedGroupSize: 2,
        participants: [SEED_TRIPS[0].participants[0]],
        polls: [],
        milestones: [],
        bookings: [],
        itinerary: [],
      })
    ).toEqual({
      kind: "invite",
      missingCount: 1,
      message: "Waiting on 1 friend to join",
    });

    const withReady = pickTripNextStep({
      status: "planning",
      expectedGroupSize: 1,
      participants: [SEED_TRIPS[0].participants[0]],
      polls: [],
      milestones: [],
      bookings: [],
      itinerary: [],
    });
    expect(withReady.kind).toBe("ready");
  });

  it("builds a concise header subtitle and deterministic cover gradient", () => {
    const waitingTrip = {
      ...SEED_TRIPS[0],
      status: "onboarding" as const,
      expectedGroupSize: 2,
      participants: [SEED_TRIPS[0].participants[0]],
      polls: [],
    };
    expect(buildTripsOverviewSubtitle([waitingTrip])).toBe(
      "1 active trip · waiting on 1 friend to join"
    );
    expect(buildTripsOverviewSubtitle([])).toContain("Start a group trip");

    const gradA = pickCoverGradient("christmas-markets", "from-primary/90 via-secondary/80 to-tertiary/80");
    const gradB = pickCoverGradient("christmas-markets");
    expect(gradA).toBe(gradB);
    expect(gradA).not.toContain("from-primary/90");
    expect(buildShortInviteUrl("my trip/1")).toBe("https://facie.to/j/my%20trip%2F1");
  });

  it("generates unambiguous 7-char short codes and prefers trip.shortCode over legacy slugs", () => {
    const code = generateShortCode();
    expect(code).toMatch(/^[a-hjkmnpqrstuvwxyz2-9]{7}$/);
    expect(isShortCode(code)).toBe(true);
    expect(isShortCode("central-european-christmas-markets-2026")).toBe(false);
    expect(
      getTripInviteCode({ slug: "central-european-christmas-markets-2026", shortCode: "k7m4p9x" })
    ).toBe("k7m4p9x");
    expect(getTripInviteCode({ slug: "k7m4p9x" })).toBe("k7m4p9x");
    expect(
      matchesTripKey({ slug: "central-european-christmas-markets-2026", shortCode: "k7m4p9x" }, "K7M4P9X")
    ).toBe(true);
    expect(
      matchesTripKey({ slug: "central-european-christmas-markets-2026", shortCode: "k7m4p9x" }, "other")
    ).toBe(false);
  });

  it("identifies the signed-in host via server-authoritative budgetVisibility === 'self'", () => {
    const result = resolveHostDisplay(
      {
        organizerId: "convex_subject_99",
        organizerName: "Your friend",
        participants: [
          {
            userId: "convex_subject_99",
            name: "Your friend",
            initials: "YF",
            role: "organizer",
            roleBadge: "Organizer",
            depositPaid: 0,
            quizCompleted: true,
            selectedWindowIds: [],
            availability: [],
            votedDestinationIds: [],
            travelVibe: [],
            dietaryTags: [],
            budgetVisibility: "self",
          },
          {
            userId: "convex_subject_other",
            name: "Elena",
            initials: "EL",
            role: "member",
            roleBadge: "Member",
            depositPaid: 0,
            quizCompleted: true,
            selectedWindowIds: [],
            availability: [],
            votedDestinationIds: [],
            travelVibe: [],
            dietaryTags: [],
            budgetVisibility: "masked",
          },
        ],
      },
      { userId: "user_organizer", name: "Dmytro", initials: "DM" }
    );
    expect(result.isSelfHost).toBe(true);
    expect(result.hostLabel).toBe("Hosted by you");
    expect(result.participants[0].initials).toBe("DM");
  });
});
