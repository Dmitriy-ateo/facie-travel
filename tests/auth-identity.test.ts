import { describe, expect, it } from "vitest";
import {
  isSameUser,
  maskParticipantBudgets,
  normalizeUserId,
  pickPreferredMembership,
} from "../convex/auth";
import {
  mapConvexSnapshotToTripRoom,
  normalizeConvexUserId,
  type ConvexRoomSnapshot,
} from "@/lib/convex-mapper";

describe("Cross-device canonical user identity", () => {
  it("normalizes session-scoped Convex subject IDs to canonical users._id", () => {
    expect(normalizeUserId("jx72abc123|k91sessDesktop")).toBe("jx72abc123");
    expect(normalizeUserId("jx72abc123|k91sessMobile")).toBe("jx72abc123");
    expect(normalizeUserId("jx72abc123")).toBe("jx72abc123");
    expect(normalizeUserId(undefined)).toBe("");
    expect(normalizeConvexUserId("jx72abc123|sess_9")).toBe("jx72abc123");
  });

  it("matches the same user across desktop and mobile sessions while rejecting other users", () => {
    expect(isSameUser("user_1|desktop_sess", "user_1|mobile_sess")).toBe(true);
    expect(isSameUser("user_1|desktop_sess", "user_1")).toBe(true);
    expect(isSameUser("user_1", "user_1|mobile_sess")).toBe(true);
    expect(isSameUser("user_1|desktop_sess", "user_2|desktop_sess")).toBe(false);
    expect(isSameUser("", "user_1")).toBe(false);
    expect(isSameUser(undefined, "user_1")).toBe(false);
  });

  it("preserves private self budget visibility when legacy rows contain a session suffix", () => {
    const masked = maskParticipantBudgets(
      [
        { userId: "user_a|sess_old", budgetMaxPrivate: 1200 },
        { userId: "user_b|sess_other", budgetMaxPrivate: 900 },
      ],
      "user_a"
    );
    expect(masked[0]).toMatchObject({
      budgetVisibility: "self",
      budgetMaxPrivate: 1200,
    });
    expect(masked[1]).toMatchObject({
      budgetVisibility: "masked",
      budgetMaxPrivate: undefined,
    });
  });

  it("normalizes legacy session-scoped user IDs across mapped trip snapshots", () => {
    const snapshot: ConvexRoomSnapshot = {
      trip: {
        _id: "trip_1",
        inviteSlug: "vienna-family",
        shortCode: "vf123",
        title: "Vienna Family Holiday",
        organizerId: "u_org|desktop_sess",
        organizerName: "Dmitry",
        tripBrief: { rawPrompt: "Vienna trip", currency: "EUR" },
        status: "planning",
        candidateWindows: [
          {
            id: "w1",
            label: "Dec 21-26",
            start: "2026-12-21",
            end: "2026-12-26",
            timezone: "Europe/Vienna",
            locked: true,
          },
        ],
        destinationCandidates: [
          {
            id: "d1",
            name: "Vienna",
            subRegion: "AT",
            highlightIcon: "sunny",
            highlightText: "Christmas markets",
            summaryLine: "Classic winter markets",
            estimatedCostPerPerson: 900,
            fitLabel: "Best Fit",
            votes: 1,
            aiSuggested: false,
            proposedByUserId: "u_org|desktop_sess",
          },
        ],
        allowDestinationWriteIns: true,
        budgetRule: {
          mode: "floor_bound",
          currency: "EUR",
          targetRangeMin: 700,
          targetRangeMax: 1100,
          decisionWindowHours: 72,
        },
        itinerary: [
          {
            day: 1,
            dateLabel: "Mon, Dec 21",
            title: "Arrival",
            status: "voting",
            statusBadge: "Proposed",
            locationTag: "Vienna",
            activities: [
              {
                id: "act_1",
                time: "15:00",
                title: "Check-in",
                description: "",
                location: "Hotel",
                createdByUserId: "u_org|mobile_sess",
                createdByName: "Dmitry",
                upvoterIds: ["u_org|desktop_sess", "u_org|mobile_sess"],
                verifiedAt: 0,
                freshnessStatus: "verified",
              },
            ],
          },
        ],
        createdAt: 1700000000000,
      },
      participants: [
        {
          userId: "u_org|desktop_sess",
          name: "Dmitry",
          role: "organizer",
          roleBadge: "Organizer",
          quizCompleted: true,
          selectedWindowIds: ["w1"],
          availability: [],
          votedDestinationIds: ["d1"],
          travelVibe: [],
          dietaryTags: [],
          budgetMaxPrivate: 1100,
          budgetVisibility: "self",
        },
      ],
      bookings: [
        {
          _id: "book_1",
          category: "accommodation",
          title: "Grand Hotel",
          status: "confirmed",
          startAt: 1797868800000,
          totalCost: 800,
          currency: "EUR",
          paidByUserId: "u_org|desktop_sess",
          proposedByUserId: "u_org|mobile_sess",
          upvoterIds: ["u_org|desktop_sess", "u_org|mobile_sess"],
          notes: [
            {
              id: "n1",
              userId: "u_org|desktop_sess",
              userName: "Dmitry",
              text: "Great location",
              createdAt: 1700000000000,
            },
          ],
        },
      ],
      transportLegs: [],
      polls: [
        {
          _id: "poll_1",
          category: "activity",
          title: "Dinner?",
          status: "open",
          options: [
            {
              id: "o1",
              label: "Schnitzel",
              voterUserIds: ["u_org|desktop_sess", "u_org|mobile_sess"],
            },
          ],
        },
      ],
      milestones: [],
      expenses: [
        {
          _id: "exp_1",
          payerId: "u_org|desktop_sess",
          amount: 100,
          currency: "EUR",
          description: "Train tickets",
          splitType: "equal",
          taggedParticipantIds: ["u_org|desktop_sess", "u_org|mobile_sess"],
          status: "logged",
          incurredAt: 1700000000000,
        },
      ],
      messages: [
        {
          _id: "msg_1",
          scope: "room_chat",
          senderId: "u_org|mobile_sess",
          senderName: "Dmitry",
          senderRole: "organizer",
          content: "Booked!",
          createdAt: 1700000000000,
        },
        {
          _id: "msg_ai",
          scope: "room_chat",
          senderId: "ai_agent",
          senderName: "Facie AI",
          senderRole: "Co-organizer",
          content: "Ready",
          createdAt: 1700000000001,
        },
      ],
    };

    const room = mapConvexSnapshotToTripRoom(snapshot);
    expect(room.organizerId).toBe("u_org");
    expect(room.participants[0].userId).toBe("u_org");
    expect(room.destinationCandidates[0].proposedByUserId).toBe("u_org");
    expect(room.itinerary[0].activities[0].createdByUserId).toBe("u_org");
    expect(room.itinerary[0].activities[0].upvoterIds).toEqual(["u_org"]);
    expect(room.bookings[0].paidByUserId).toBe("u_org");
    expect(room.bookings[0].proposedByUserId).toBe("u_org");
    expect(room.bookings[0].upvoterIds).toEqual(["u_org"]);
    expect(room.bookings[0].notes?.[0].userId).toBe("u_org");
    expect(room.polls[0].options[0].voterUserIds).toEqual(["u_org"]);
    expect(room.polls[0].options[0].voterNames).toEqual(["Dmitry"]);
    expect(room.expenses[0].payerId).toBe("u_org");
    expect(room.expenses[0].payerName).toBe("Dmitry");
    expect(room.expenses[0].taggedParticipantIds).toEqual(["u_org"]);
    expect(room.messages[0].senderId).toBe("u_org");
    expect(room.messages[1].senderId).toBe("ai_agent");
  });
});

describe("Membership precedence & participant deduplication", () => {
  it("prioritizes organizer > active > canonical row when resolving multi-session memberships", () => {
    expect(pickPreferredMembership([], "u_1")).toBeNull();

    const legacyOrganizer = { userId: "u_1|sess_desktop", role: "organizer" as const };
    const canonicalMember = { userId: "u_1", role: "member" as const };
    expect(pickPreferredMembership([canonicalMember, legacyOrganizer], "u_1")).toBe(
      legacyOrganizer
    );

    const departed = { userId: "u_1", role: "member" as const, leftAt: 1700000000000 };
    const activeLegacy = { userId: "u_1|sess_mobile", role: "member" as const };
    expect(pickPreferredMembership([departed, activeLegacy], "u_1")).toBe(activeLegacy);

    const canonicalActive = { userId: "u_1", role: "member" as const };
    expect(pickPreferredMembership([activeLegacy, canonicalActive], "u_1")).toBe(
      canonicalActive
    );
  });

  it("deduplicates same-user participant rows across desktop and mobile sessions in mapped rooms", () => {
    const snapshot: ConvexRoomSnapshot = {
      trip: {
        _id: "trip_dup",
        inviteSlug: "prague-weekend",
        title: "Prague Weekend",
        organizerId: "u_org|desktop",
        organizerName: "Dmitry",
        tripBrief: { rawPrompt: "Prague", currency: "EUR" },
        status: "planning",
        candidateWindows: [],
        destinationCandidates: [],
        allowDestinationWriteIns: true,
        budgetRule: {
          mode: "floor_bound",
          currency: "EUR",
          targetRangeMin: 400,
          targetRangeMax: 800,
          decisionWindowHours: 48,
        },
        createdAt: 1700000000000,
      },
      participants: [
        {
          userId: "u_org|mobile",
          name: "Dmitry",
          role: "member",
          roleBadge: "Member",
          quizCompleted: true,
          selectedWindowIds: [],
          availability: [],
          votedDestinationIds: [],
          travelVibe: [],
          dietaryTags: [],
        },
        {
          userId: "u_org|desktop",
          name: "Dmitry",
          role: "organizer",
          roleBadge: "Organizer",
          quizCompleted: true,
          selectedWindowIds: [],
          availability: [],
          votedDestinationIds: [],
          travelVibe: [],
          dietaryTags: [],
          budgetMaxPrivate: 800,
          budgetVisibility: "self",
        },
      ],
      bookings: [],
      transportLegs: [],
      polls: [],
      milestones: [],
      expenses: [],
      messages: [],
    };

    const room = mapConvexSnapshotToTripRoom(snapshot);
    expect(room.participants).toHaveLength(1);
    expect(room.participants[0]).toMatchObject({
      userId: "u_org",
      role: "organizer",
      budgetMaxPrivate: 800,
      budgetVisibility: "self",
    });
  });
});
