import {
  renderOtpVerificationEmail,
  renderSettlementReminderEmail,
  renderTripInviteEmail,
} from "../convex/emailTemplates";
import { describe, expect, it } from "vitest";
import {
  computeBudgetConsensus,
  computeDateOverlapHeatmap,
  maskRosterForViewer,
  redactCardPanStrings,
} from "@/lib/consensus-math";
import {
  applyConfirmedSettlementsToBalances,
  computeMemberBalances,
  simplifyDebts,
} from "@/lib/debt-simplification";
import {
  buildLocalCoOrganizerReply,
  extractNaturalExpenseIntent,
  shouldTriggerCoOrganizer,
} from "@/lib/co-organizer";
import { mapConvexSnapshotToTripRoom } from "@/lib/convex-mapper";
import { isConvexDocumentId } from "@/lib/convex-sync";
import { generateTripIcs } from "@/lib/export-ics";
import { SEED_TRIPS } from "@/lib/seed-data";
import {
  applyInviteeStepReply,
  buildInviteeParticipant,
  type InviteeDraft,
} from "@/lib/invitee-agent";
import {
  applyUserStepReply,
  createInitialDraft,
  extractTripSignals,
  formatOrganizerDateConfirmation,
  toggleOrganizerDay,
  toggleOrganizerWindow,
} from "@/lib/organizer-agent";
import {
  applyExpenseDispute,
  applyExpenseDisputeResolution,
  applyExpenseLog,
  applyMemberOnboarding,
  applyRoomMessage,
  applySettlementTransition,
} from "@/lib/trip-reducers";
import type { TripExpense, TripParticipant } from "@/lib/types";

describe("Consensus & Privacy Guardrails (v2.2 BA Spec)", () => {
  it("applies the Floor-Bound Budget Rule for small groups (N <= 4) so lower budgets are not priced out", () => {
    const result = computeBudgetConsensus([
      { budgetMaxPrivate: 600, quizCompleted: true },
      { budgetMaxPrivate: 650, quizCompleted: true },
      { budgetMaxPrivate: 2200, quizCompleted: true },
      { budgetMaxPrivate: 2500, quizCompleted: true },
    ]);

    expect(result.ruleApplied).toBe("floor_bound");
    expect(result.feasibleCapPerPerson).toBe(600);
    expect(result.hasBudgetDivergence).toBe(true);
    expect(result.targetBandMax).toBe(600);
  });

  it("handles N = 0 and low budgets (minCap < 200) without inverted bands", () => {
    const empty = computeBudgetConsensus([]);
    expect(empty.feasibleCapPerPerson).toBe(1200);

    const lowBudget = computeBudgetConsensus([
      { budgetMaxPrivate: 150, quizCompleted: true },
      { budgetMaxPrivate: 180, quizCompleted: true },
    ]);
    expect(lowBudget.targetBandMin).toBeLessThanOrEqual(lowBudget.targetBandMax);
    expect(lowBudget.targetBandMax).toBe(150);
  });

  it("strictly masks budgetMaxPrivate for every participant except the viewer", () => {
    const sicily = SEED_TRIPS[0];
    const maskedForDmitri = maskRosterForViewer(sicily.participants, "user_dmitri");

    const dmitri = maskedForDmitri.find((p) => p.userId === "user_dmitri");
    const sofia = maskedForDmitri.find((p) => p.userId === "user_sofia");
    const marco = maskedForDmitri.find((p) => p.userId === "user_marco");

    expect(dmitri?.budgetVisibility).toBe("self");
    expect(dmitri?.budgetMaxPrivate).toBe(1500);

    expect(sofia?.budgetVisibility).toBe("masked");
    expect(sofia?.budgetMaxPrivate).toBeUndefined();

    expect(marco?.budgetVisibility).toBe("masked");
    expect(marco?.budgetMaxPrivate).toBeUndefined();
  });

  it("computes accurate date overlap percentages", () => {
    const heatmap = computeDateOverlapHeatmap([
      { availability: ["2026-10-10", "2026-10-11", "2026-10-12"] },
      { availability: ["2026-10-11", "2026-10-12", "2026-10-13"] },
    ]);

    const oct10 = heatmap.find((d) => d.date === "2026-10-10");
    const oct11 = heatmap.find((d) => d.date === "2026-10-11");
    expect(oct10?.overlapPercent).toBe(50);
    expect(oct11?.overlapPercent).toBe(100);
  });

  it("redacts 13-19 digit card PAN numbers from receipt text", () => {
    const raw = "VISA CARD 4532 1234 5678 9012 AUTH 4421 TOTAL 142.00";
    expect(redactCardPanStrings(raw)).toBe("VISA CARD [REDACTED-CARD] AUTH 4421 TOTAL 142.00");
  });
});

describe("Expense Ledger & Debt Simplification", () => {
  const members: TripParticipant[] = [
    { userId: "a", name: "Alex", initials: "AL", role: "organizer", roleBadge: "Host", depositPaid: 0, quizCompleted: true, selectedWindowIds: [], availability: [], votedDestinationIds: [], travelVibe: [], dietaryTags: [] },
    { userId: "b", name: "Ben", initials: "BN", role: "member", roleBadge: "Member", depositPaid: 0, quizCompleted: true, selectedWindowIds: [], availability: [], votedDestinationIds: [], travelVibe: [], dietaryTags: [] },
    { userId: "c", name: "Chloe", initials: "CH", role: "member", roleBadge: "Member", depositPaid: 0, quizCompleted: true, selectedWindowIds: [], availability: [], votedDestinationIds: [], travelVibe: [], dietaryTags: [] },
    { userId: "d", name: "Dan", initials: "DN", role: "member", roleBadge: "Member", depositPaid: 0, quizCompleted: true, selectedWindowIds: [], availability: [], votedDestinationIds: [], travelVibe: [], dietaryTags: [], leftAt: 2000 },
  ];

  it("minimizes settlement transfers and excludes disputed or post-departure expenses", () => {
    const expenses: TripExpense[] = [
      {
        id: "e1",
        payerId: "a",
        payerName: "Alex",
        amount: 120,
        currency: "EUR",
        description: "Villa Night 1",
        splitType: "equal",
        taggedParticipantIds: ["a", "b", "c", "d"],
        status: "logged",
        incurredAt: 1000,
      },
      {
        id: "e2",
        payerId: "b",
        payerName: "Ben",
        amount: 60,
        currency: "EUR",
        description: "Late Dinner",
        splitType: "equal",
        taggedParticipantIds: ["a", "b", "c", "d"],
        status: "logged",
        incurredAt: 3000,
      },
      {
        id: "e3",
        payerId: "c",
        payerName: "Chloe",
        amount: 500,
        currency: "EUR",
        description: "Disputed Bar Tab",
        splitType: "equal",
        taggedParticipantIds: ["a", "b", "c"],
        status: "disputed",
        disputeNote: "Only 2 people attended",
        incurredAt: 3500,
      },
    ];

    const balances = computeMemberBalances(members, expenses);
    expect(balances.find((m) => m.userId === "a")?.netBalance).toBe(70);
    expect(balances.find((m) => m.userId === "b")?.netBalance).toBe(10);
    expect(balances.find((m) => m.userId === "c")?.netBalance).toBe(-50);
    expect(balances.find((m) => m.userId === "d")?.netBalance).toBe(-30);

    const transfers = simplifyDebts(balances, "EUR");
    expect(transfers).toHaveLength(3);
    const totalTransferred = transfers.reduce((s, t) => s + t.amount, 0);
    expect(totalTransferred).toBe(80);
  });

  it("conserves every penny on odd splits (€100 / 3), deduplicates tags, and ignores invalid amounts", () => {
    const threeMembers = members.slice(0, 3);
    const balances = computeMemberBalances(threeMembers, [
      {
        payerId: "a",
        amount: 100,
        status: "logged",
        taggedParticipantIds: ["a", "a", "b", "c"],
        incurredAt: 1000,
      },
      {
        payerId: "b",
        amount: -50,
        status: "logged",
        taggedParticipantIds: ["a", "b"],
        incurredAt: 1100,
      },
    ]);

    const netSum = Math.round(balances.reduce((s, b) => s + b.netBalance, 0) * 100);
    expect(netSum).toBe(0);

    const transfers = simplifyDebts(balances, "EUR");
    const totalTransferred = Math.round(transfers.reduce((s, t) => s + t.amount, 0) * 100);
    expect(totalTransferred).toBe(Math.round((balances[0]?.netBalance ?? 0) * 100));
  });

  it("preserves exact €0.01 balances in simplifyDebts", () => {
    const transfers = simplifyDebts(
      [
        { userId: "a", name: "Alex", initials: "AL", totalPaid: 0.01, totalOwed: 0, netBalance: 0.01 },
        { userId: "b", name: "Ben", initials: "BN", totalPaid: 0, totalOwed: 0.01, netBalance: -0.01 },
      ],
      "EUR"
    );
    expect(transfers).toHaveLength(1);
    expect(transfers[0].amount).toBe(0.01);
  });
});

describe("Schedule ICS Export", () => {
  it("generates a valid RFC 5545 VCALENDAR payload and handles 12h + late-night rollover", () => {
    const ics = generateTripIcs({
      slug: "test-trip",
      title: "Late Night Test",
      itinerary: [
        {
          day: 1,
          dateLabel: "Oct 31",
          isoDate: "2026-10-31",
          title: "Evening",
          status: "locked",
          statusBadge: "Locked",
          locationTag: "Rome",
          activities: [
            {
              id: "act1",
              time: "2:30 PM",
              icon: "food",
              title: "Afternoon Espresso",
              description: "Line1\r\nLine2",
              location: "Piazza Navona",
              verifiedAt: 1000,
              freshnessStatus: "verified",
            },
            {
              id: "act2",
              time: "23:30",
              icon: "food",
              title: "Midnight Gelato",
              description: "Rollover test",
              location: "Trastevere",
              verifiedAt: 1000,
              freshnessStatus: "verified",
            },
          ],
        },
      ],
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261031T143000");
    expect(ics).toContain("DTEND:20261031T163000");
    expect(ics).toContain("DTSTART:20261031T233000");
    expect(ics).toContain("DTEND:20261101T013000");
    expect(ics).toContain("DESCRIPTION:Line1\\nLine2");
  });
});

describe("Trip Reducers: Security, RBAC & State Machine", () => {
  const actor = { userId: "user_dmitri", name: "Dmitri K.", initials: "DK" };

  it("redacts card PANs in chat, never auto-mutates expenses, and keeps team chat free of unprompted bot replies", () => {
    const trip = SEED_TRIPS[0];
    const initialExpenses = trip.expenses.length;
    const initialMessages = trip.messages.length;

    const afterProse = applyRoomMessage(
      trip,
      "I paid 500 last year on card 4532 1234 5678 9012",
      actor,
      false,
      1000
    );
    expect(afterProse.expenses).toHaveLength(initialExpenses);
    expect(afterProse.messages).toHaveLength(initialMessages + 1);
    expect(afterProse.messages[afterProse.messages.length - 1].content).toContain("[REDACTED-CARD]");

    // Legacy slash commands no longer auto-mutate the ledger from chat prose
    const afterSlash = applyRoomMessage(trip, "/paid 90 gelato", actor, false, 2000);
    expect(afterSlash.expenses).toHaveLength(initialExpenses);
    expect(afterSlash.messages).toHaveLength(initialMessages + 1);
  });

  it("enforces two-phase settlement state machine and RBAC", () => {
    const trip = SEED_TRIPS[0];
    const initialTransfers = simplifyDebts(
      computeMemberBalances(trip.participants, trip.expenses),
      trip.currency
    );
    const firstTransfer = initialTransfers[0];
    expect(firstTransfer).toBeDefined();

    // Skipping directly to confirmed_received from pending is rejected
    const skipped = applySettlementTransition(
      trip,
      firstTransfer.id,
      "confirmed_received",
      trip.organizerId,
      1000
    );
    expect(skipped.settlements.find((s) => s.id === firstTransfer.id)?.status).toBeUndefined();

    // Unauthorized random user cannot mark paid
    const unauth = applySettlementTransition(
      trip,
      firstTransfer.id,
      "pending_confirmation",
      "user_stranger",
      1001
    );
    expect(unauth.settlements.find((s) => s.id === firstTransfer.id)?.status).toBeUndefined();

    // Debtor marks paid -> pending_confirmation, then creditor confirms -> confirmed_received
    const phase1 = applySettlementTransition(
      trip,
      firstTransfer.id,
      "pending_confirmation",
      firstTransfer.fromUserId,
      1002
    );
    expect(phase1.settlements.find((s) => s.id === firstTransfer.id)?.status).toBe(
      "pending_confirmation"
    );

    const phase2 = applySettlementTransition(
      phase1,
      firstTransfer.id,
      "confirmed_received",
      firstTransfer.toUserId,
      1003
    );
    expect(phase2.settlements.find((s) => s.id === firstTransfer.id)?.status).toBe(
      "confirmed_received"
    );
  });

  it("allows disputing and resolving expenses and avoids duplicate destination vote inflation", () => {
    const trip = SEED_TRIPS[0];
    const exp = trip.expenses[0];
    const disputed = applyExpenseDispute(trip, exp.id, "Check receipt total", trip.organizerId, 100);
    expect(disputed.expenses[0].status).toBe("disputed");

    const resolved = applyExpenseDisputeResolution(disputed, exp.id, trip.organizerId, 200);
    expect(resolved.expenses[0].status).toBe("logged");

    const guest: TripParticipant = {
      userId: "user_elena_test",
      name: "Elena Test",
      initials: "ET",
      role: "member",
      roleBadge: "Member",
      depositPaid: 0,
      quizCompleted: true,
      selectedWindowIds: ["win_1"],
      availability: ["2026-10-14"],
      votedDestinationIds: [trip.destinationCandidates[0].id],
      travelVibe: ["Wine & Foodie"],
      dietaryTags: [],
      budgetMaxPrivate: 1000,
    };

    const once = applyMemberOnboarding(trip, guest, [], 300);
    const twice = applyMemberOnboarding(once, guest, [], 400);
    expect(twice.destinationCandidates[0].votes).toBe(once.destinationCandidates[0].votes);
  });
});

describe("Organizer Step-by-Step Conversational Agent", () => {
  it("extracts trip signals and walks progressively from where -> when -> who -> budget -> ready", () => {
    const signals = extractTripSignals("Ski chalet in Alps for 6 friends under €1,200 in Feb");
    expect(signals.groupSize).toBe(6);
    expect(signals.budgetMax).toBe(1200);
    expect(signals.hasDateMention).toBe(true);

    const budapestSignals = extractTripSignals(
      "I'd like to go to Budapest after December 21. 3 members. New Year's market."
    );
    expect(budapestSignals.customPlace).toBe("Budapest");
    expect(budapestSignals.groupSize).toBe(3);

    const draft = createInitialDraft("Warm beach trip to Portugal", "EUR", 555);
    expect(draft.slug).toMatch(/^[a-hjkmnpqrstuvwxyz2-9]{7}$/);

    const step1 = applyUserStepReply(draft, "where", "Add Algarve", 1000);
    expect(step1.nextStep).toBe("where");
    expect(step1.nextDraft.destinations.some((d) => d.name === "Algarve")).toBe(true);

    // Chat never advances steps — only clicking Confirm (fromControl: true) advances.
    const step1Confirm = applyUserStepReply(step1.nextDraft, "where", "Confirmed", 1050, {
      fromControl: true,
    });
    expect(step1Confirm.nextStep).toBe("when");

    const step2 = applyUserStepReply(step1Confirm.nextDraft, "when", "Mid October works", 1100);
    expect(step2.nextStep).toBe("when");
    const step2Confirm = applyUserStepReply(step2.nextDraft, "when", "Confirmed", 1150, {
      fromControl: true,
    });
    expect(step2Confirm.nextStep).toBe("who");

    const step3 = applyUserStepReply(step2Confirm.nextDraft, "who", "7 friends, relaxed foodies", 1200);
    expect(step3.nextStep).toBe("who");
    expect(step3.nextDraft.groupSize).toBe(7);

    const step3Confirm = applyUserStepReply(step3.nextDraft, "who", "Confirmed", 1250, {
      fromControl: true,
    });
    expect(step3Confirm.nextStep).toBe("budget");

    const step4 = applyUserStepReply(step3Confirm.nextDraft, "budget", "under €1,100", 1300);
    expect(step4.nextStep).toBe("budget");
    expect(step4.nextDraft.budgetMax).toBe(1100);

    const step4Confirm = applyUserStepReply(step4.nextDraft, "budget", "Confirmed", 1350, {
      fromControl: true,
    });
    expect(step4Confirm.nextStep).toBe("ready");
  });

  it("keeps calendar selectedDays, window locked pills, and confirmation label strictly in sync", () => {
    const draft = createInitialDraft("Warm beach trip to Sicily", "EUR", 777);
    // Default Window 1 is Oct 10-19 (locked), Window 2 is Oct 17-26 (unlocked)
    expect(draft.selectedDays).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(formatOrganizerDateConfirmation(draft.windows, draft.selectedDays)).toBe(
      "Oct 10–19 (9 nights)"
    );

    // Toggling Window 2 ON highlights Oct 10-26 and reflects both windows
    const withWin2 = toggleOrganizerWindow(draft, "win_2");
    expect(withWin2.windows.every((w) => w.locked)).toBe(true);
    expect(withWin2.selectedDays).toEqual([
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26,
    ]);
    expect(formatOrganizerDateConfirmation(withWin2.windows, withWin2.selectedDays)).toContain(
      "Oct 17–26"
    );

    // Deselecting day 26 unlocks Window 2 and updates confirmation to exact custom range Oct 10-25
    const customDays = toggleOrganizerDay(withWin2, 26);
    expect(customDays.windows.find((w) => w.id === "win_1")?.locked).toBe(true);
    expect(customDays.windows.find((w) => w.id === "win_2")?.locked).toBe(false);
    expect(formatOrganizerDateConfirmation(customDays.windows, customDays.selectedDays)).toBe(
      "Oct 10–25 (15 nights)"
    );

    // Typed date range on Step 2 ("when") syncs selectedDays and updates Window 1 label
    const typedRange = applyUserStepReply(draft, "when", "Oct 12-18 works best", 1500);
    expect(typedRange.nextStep).toBe("when");
    expect(typedRange.nextDraft.selectedDays).toEqual([12, 13, 14, 15, 16, 17, 18]);
    expect(typedRange.nextDraft.windows[0]?.locked).toBe(true);
    expect(typedRange.nextDraft.windows[0]?.label).toContain("Oct 12–18");

    // Switching preset via typed reply on "when" recomputes selectedDays from the new preset windows
    const switchedPreset = applyUserStepReply(draft, "when", "Actually ski in Alps", 1600);
    expect(switchedPreset.nextDraft.selectedDays).toEqual([6, 7, 8, 9, 10, 11, 12, 13]);
  });

  it("gates room creation behind inline Email + OTP auth step when unauthenticated", () => {
    const draft = createInitialDraft("Sicily trip for 5 friends", "EUR", 888);
    const unauthAdjust = applyUserStepReply(draft, "budget", "under €1,200", 2000, {
      isAuthenticated: false,
    });
    expect(unauthAdjust.nextStep).toBe("budget");

    const unauth = applyUserStepReply(unauthAdjust.nextDraft, "budget", "Confirmed", 2000, {
      fromControl: true,
      isAuthenticated: false,
    });
    expect(unauth.nextStep).toBe("auth");

    // Chat text cannot bypass the auth step
    const bypassAttempt = applyUserStepReply(unauth.nextDraft, "auth", "skip login", 2001, {
      isAuthenticated: false,
    });
    expect(bypassAttempt.nextStep).toBe("auth");

    const authed = applyUserStepReply(draft, "budget", "Confirmed", 2002, {
      fromControl: true,
      isAuthenticated: true,
    });
    expect(authed.nextStep).toBe("ready");
  });
});

describe("Invitee Step-by-Step Conversational Agent", () => {
  it("walks progressively dates -> destinations -> budget -> vibe -> complete without leaking private budget", () => {
    const trip = SEED_TRIPS[0];
    const initial: InviteeDraft = {
      guestName: "Elena Martinez",
      guestEmail: "elena@example.com",
      guestCity: "Milan (CET)",
      selectedDays: [14, 15],
      localDestinations: [...trip.destinationCandidates],
      votedDestIds: [],
      customDestinations: [],
      budgetMaxPrivate: 1000,
      selectedVibes: ["Relax & Coastal"],
      customRestrictions: [],
    };

    const s1 = applyInviteeStepReply(initial, "dates", "12-17 works great", trip, 1000);
    expect(s1.nextStep).toBe("destinations");
    expect(s1.nextDraft.selectedDays).toEqual([12, 13, 14, 15, 16, 17]);

    const s2 = applyInviteeStepReply(s1.nextDraft, "destinations", "Add Puglia", trip, 1100);
    expect(s2.nextStep).toBe("budget");
    const wildcard = s2.nextDraft.localDestinations.find((d) => d.name === "Puglia");
    expect(wildcard).toBeDefined();
    expect(wildcard?.estimatedCostPerPerson).toBe(trip.budgetRule.targetRangeMax);

    const s3 = applyInviteeStepReply(s2.nextDraft, "budget", "€950 max", trip, 1200);
    expect(s3.nextStep).toBe("vibe");
    expect(s3.nextDraft.budgetMaxPrivate).toBe(950);

    const s4 = applyInviteeStepReply(s3.nextDraft, "vibe", "Vegetarian and gluten-free", trip, 1300);
    expect(s4.nextStep).toBe("complete");

    const participant = buildInviteeParticipant(s4.nextDraft, trip);
    expect(participant.budgetMaxPrivate).toBe(950);
    expect(participant.dietaryTags).toContain("Vegetarian");
    expect(participant.dietaryTags).toContain("Gluten-free");
  });

  it("parses comma/space-formatted private budgets without echoing raw numbers and clamps dates to month length", () => {
    const febTrip = {
      ...SEED_TRIPS[0],
      candidateWindows: [
        {
          ...SEED_TRIPS[0].candidateWindows[0],
          start: "2027-02-10",
          end: "2027-02-14",
        },
      ],
    };
    const initial: InviteeDraft = {
      guestName: "Elena Martinez",
      guestEmail: "elena@example.com",
      guestCity: "Milan (CET)",
      selectedDays: [10, 11],
      localDestinations: [...febTrip.destinationCandidates],
      votedDestIds: [],
      customDestinations: [],
      budgetMaxPrivate: 1000,
      selectedVibes: [],
      customRestrictions: [],
    };

    // Feb 2027 has 28 days — "25-31" must clamp to [25, 26, 27, 28]
    const febDates = applyInviteeStepReply(initial, "dates", "25-31 works", febTrip, 1000);
    expect(febDates.nextDraft.selectedDays).toEqual([25, 26, 27, 28]);

    // Comma-formatted budget on Step 3 ("€1,150 max") must parse as 1150, not 400
    const commaBudget = applyInviteeStepReply(
      febDates.nextDraft,
      "budget",
      "€1,150 max",
      febTrip,
      1100
    );
    expect(commaBudget.nextDraft.budgetMaxPrivate).toBe(1150);
    expect(commaBudget.budgetUpdated).toBe(true);

    // Post-completion budget refinement supports space separator and never echoes the raw figure
    const postRefine = applyInviteeStepReply(
      commaBudget.nextDraft,
      "complete",
      "change budget to 1 250",
      febTrip,
      1200
    );
    expect(postRefine.nextDraft.budgetMaxPrivate).toBe(1250);
    expect(postRefine.budgetUpdated).toBe(true);
    expect(postRefine.agentNote).not.toContain("1,250");
    expect(postRefine.agentNote).not.toContain("1250");

    // Invitee completion is gated behind inline auth when unauthenticated
    const unauthJoin = applyInviteeStepReply(
      commaBudget.nextDraft,
      "vibe",
      "Vegetarian",
      febTrip,
      1300,
      { isAuthenticated: false }
    );
    expect(unauthJoin.nextStep).toBe("auth");

    const bypassJoin = applyInviteeStepReply(
      unauthJoin.nextDraft,
      "auth",
      "just join",
      febTrip,
      1301,
      { isAuthenticated: false }
    );
    expect(bypassJoin.nextStep).toBe("auth");
  });
});

describe("Convex Client Snapshot Mapper & ID Guard", () => {
  it("maps Convex room snapshots to TripRoom while preserving masked private budgets and validating IDs", () => {
    expect(isConvexDocumentId("jh7a9k2m4p8q1r3s5t6v7w8x9y0z")).toBe(true);
    expect(isConvexDocumentId("trip_sicily_2026")).toBe(false);
    expect(isConvexDocumentId(undefined)).toBe(false);

    const mapped = mapConvexSnapshotToTripRoom({
      trip: {
        _id: "jh7a9k2m4p8q1r3s5t6v7w8x9y0z",
        inviteSlug: "sicily-live",
        title: "Sicily Live Trip",
        organizerId: "user_dmitri",
        organizerName: "Dmitri K.",
        tripBrief: { rawPrompt: "Sicily trip", currency: "EUR" },
        status: "onboarding",
        candidateWindows: [
          {
            id: "win_1",
            label: "Window 1: Oct 10–19 (9 nights)",
            start: "2026-10-10",
            end: "2026-10-19",
            timezone: "CET",
            locked: true,
          },
        ],
        destinationCandidates: [
          {
            id: "dest_1",
            name: "Sicily, Italy",
            subRegion: "Taormina",
            highlightIcon: "sunny",
            highlightText: "23°C",
            summaryLine: "Direct flights",
            estimatedCostPerPerson: 1150,
            fitLabel: "Top Match",
            votes: 2,
            aiSuggested: true,
          },
        ],
        allowDestinationWriteIns: true,
        budgetRule: {
          mode: "floor_bound",
          currency: "EUR",
          targetRangeMin: 950,
          targetRangeMax: 1200,
          decisionWindowHours: 72,
        },
        createdAt: 1000,
      },
      participants: [
        {
          userId: "user_dmitri",
          name: "Dmitri K.",
          role: "organizer",
          quizCompleted: true,
          selectedWindowIds: ["win_1"],
          availability: ["2026-10-10"],
          votedDestinationIds: ["dest_1"],
          travelVibe: ["Balanced Pace"],
          dietaryTags: [],
          budgetMaxPrivate: 1200,
        },
        {
          userId: "user_other",
          name: "Marco Rossi",
          role: "member",
          quizCompleted: true,
          selectedWindowIds: ["win_1"],
          availability: ["2026-10-10"],
          votedDestinationIds: ["dest_1"],
          travelVibe: [],
          dietaryTags: [],
          budgetMaxPrivate: undefined,
        },
      ],
      bookings: [],
      transportLegs: [],
      polls: [],
      milestones: [],
      expenses: [],
      messages: [],
    });

    expect(mapped.convexId).toBe("jh7a9k2m4p8q1r3s5t6v7w8x9y0z");
    expect(mapped.slug).toBe("sicily-live");
    expect(mapped.dateRangeLabel).toBe("Oct 10–19");
    expect(mapped.nightsCount).toBe(9);
    expect(mapped.participants[0].budgetMaxPrivate).toBe(1200);
    expect(mapped.participants[1].budgetMaxPrivate).toBeUndefined();
  });
});

describe("Co-Organizer @facie Trigger, Natural Expense Intent & Privacy", () => {
  it("only triggers on explicit @facie mentions and stays silent on normal team chat", () => {
    expect(shouldTriggerCoOrganizer("Where should we stay?")).toBe(false);
    expect(shouldTriggerCoOrganizer("Suggest dinner under budget")).toBe(false);
    expect(shouldTriggerCoOrganizer("/paid 90 gelato")).toBe(false);
    expect(shouldTriggerCoOrganizer("Hey team, landed in Vienna!")).toBe(false);
    expect(shouldTriggerCoOrganizer("@facie Please calculate the dinner spending")).toBe(true);
    expect(shouldTriggerCoOrganizer("Hey @Facie can you summarize our plan?")).toBe(true);

    const trip = {
      ...SEED_TRIPS[0],
      participants: [
        { ...SEED_TRIPS[0].participants[0], budgetMaxPrivate: 2450 },
        { ...SEED_TRIPS[0].participants[1], budgetMaxPrivate: 980 },
      ],
    };
    const reply = buildLocalCoOrganizerReply(trip, "@facie Summarize budget and consensus");
    expect(reply).toContain("980");
    expect(reply).not.toContain("2450");
    expect(reply).not.toContain("2,450");
  });

  it("extracts natural expense drafts only on @facie mentions with a valid amount", () => {
    expect(extractNaturalExpenseIntent("I paid €90 for dinner", "EUR")).toBeNull();
    expect(
      extractNaturalExpenseIntent("@facie Please calculate the dinner spending", "EUR")
    ).toBeNull();
    expect(
      extractNaturalExpenseIntent("@facie Suggest a dinner that won't cost more than €50?", "EUR")
    ).toBeNull();
    expect(
      extractNaturalExpenseIntent("@facie What would a €120 train split cost?", "EUR")
    ).toBeNull();
    expect(extractNaturalExpenseIntent("@facie I paid €0 for nothing", "EUR")).toBeNull();

    expect(extractNaturalExpenseIntent("@facie I paid €90 for dinner", "EUR")).toEqual({
      amount: 90,
      currency: "EUR",
      description: "Dinner",
    });
    expect(extractNaturalExpenseIntent("@facie I paid €1,250 for the villa", "EUR")).toEqual({
      amount: 1250,
      currency: "EUR",
      description: "The villa",
    });
    expect(extractNaturalExpenseIntent("@facie I paid 1.250,50 € for flights", "EUR")).toEqual({
      amount: 1250.5,
      currency: "EUR",
      description: "Flights",
    });
    expect(
      extractNaturalExpenseIntent("@facie split 120.50 dollars for airport taxi", "EUR")
    ).toEqual({
      amount: 120.5,
      currency: "USD",
      description: "Airport taxi",
    });
  });
});

describe("Branded Facie Email Templates (HTML + Text + Security)", () => {
  it("renders OTP verification email with Facie logo, formatted 6-digit code, and plain-text fallback", () => {
    const email = renderOtpVerificationEmail({
      token: "482910",
      email: "alex@facie.name",
      expiresMinutes: 15,
      appUrl: "https://facie.name",
    });

    expect(email.subject).toBe("482910 is your Facie Travel verification code");
    expect(email.html).toContain("https://facie.name/brand/facie_logo_hd_transparent.png");
    expect(email.html).toContain("482910");
    expect(email.html).toContain("Expires in 15 minutes");
    expect(email.html).toContain("Non-custodial");
    expect(email.text).toContain("482910");
  });

  it("escapes HTML/XSS payloads and blocks non-http URLs in invite and settlement templates", () => {
    const invite = renderTripInviteEmail({
      hostName: "<script>alert(1)</script>",
      tripTitle: "Sicily & Friends",
      dateRangeLabel: "Oct 10-18",
      inviteUrl: "javascript:alert(1)",
      destinationNames: ["<b>Palermo</b>", "Taormina"],
    });

    expect(invite.html).not.toContain("<script>");
    expect(invite.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(invite.html).not.toContain("javascript:");
    expect(invite.html).toContain("https://facie.name");
    expect(invite.html).toContain("&lt;b&gt;Palermo&lt;/b&gt;");

    const settlement = renderSettlementReminderEmail({
      debtorName: "Marco",
      creditorName: "Elena",
      amountFormatted: "€142.50",
      tripTitle: "Alpine Ski",
      payUrl: "https://facie.to/pay/set_123",
    });

    expect(settlement.subject).toContain("€142.50");
    expect(settlement.html).toContain("https://facie.to/pay/set_123");
    expect(settlement.text).toContain("non-custodial");
  });
});

describe("Confirmed Settlement Balance Offset", () => {
  it("zeroes out member net balances once a transfer is confirmed_received and preserves penny conservation", () => {
    const gross = computeMemberBalances(
      [
        { userId: "u_dmytro", name: "Dmytro", initials: "D" },
        { userId: "u_lenok", name: "Lenok", initials: "L" },
      ],
      [
        {
          payerId: "u_dmytro",
          amount: 901.77,
          status: "logged",
          taggedParticipantIds: ["u_dmytro", "u_lenok"],
          incurredAt: 1000,
        },
      ]
    );

    const pending = applyConfirmedSettlementsToBalances(gross, [
      {
        fromUserId: "u_lenok",
        toUserId: "u_dmytro",
        amountCents: 45088,
        status: "pending_confirmation",
      },
    ]);
    expect(pending[0]?.netBalance).toBe(450.88);
    expect(pending[1]?.netBalance).toBe(-450.88);

    const settled = applyConfirmedSettlementsToBalances(gross, [
      {
        fromUserId: "u_lenok",
        toUserId: "u_dmytro",
        amountCents: 45088,
        confirmedAmountCents: 45088,
        status: "confirmed_received",
      },
    ]);
    expect(settled[0]?.netBalance).toBe(0);
    expect(settled[1]?.netBalance).toBe(0);
    expect(settled[0]?.totalPaid).toBe(901.77);
    expect((settled[0]?.netBalanceCents ?? 0) + (settled[1]?.netBalanceCents ?? 0)).toBe(0);

    // Partial prior confirmation + new €100 expense leaves exact €50 remainder
    const withNewExpense = computeMemberBalances(
      [
        { userId: "u_dmytro", name: "Dmytro", initials: "D" },
        { userId: "u_lenok", name: "Lenok", initials: "L" },
      ],
      [
        {
          payerId: "u_dmytro",
          amount: 901.77,
          status: "logged",
          taggedParticipantIds: ["u_dmytro", "u_lenok"],
          incurredAt: 1000,
        },
        {
          payerId: "u_dmytro",
          amount: 100,
          status: "logged",
          taggedParticipantIds: ["u_dmytro", "u_lenok"],
          incurredAt: 2000,
        },
      ]
    );
    const remaining = applyConfirmedSettlementsToBalances(withNewExpense, [
      {
        fromUserId: "u_lenok",
        toUserId: "u_dmytro",
        amountCents: 50088,
        confirmedAmountCents: 45088,
        status: "confirmed_received",
      },
    ]);
    expect(remaining[0]?.netBalance).toBe(50);
    expect(remaining[1]?.netBalance).toBe(-50);
    expect((remaining[0]?.netBalanceCents ?? 0) + (remaining[1]?.netBalanceCents ?? 0)).toBe(0);
  });

  it("preserves confirmedAmountCents across subsequent local expense logs in recomputeSettlements", () => {
    const baseTrip = {
      ...SEED_TRIPS[0],
      organizerId: "u_dmytro",
      currency: "EUR",
      participants: [
        { ...SEED_TRIPS[0].participants[0], userId: "u_dmytro", name: "Dmytro", initials: "D" },
        { ...SEED_TRIPS[0].participants[1], userId: "u_lenok", name: "Lenok", initials: "L" },
      ],
      expenses: [
        {
          id: "exp_1",
          payerId: "u_dmytro",
          payerName: "Dmytro",
          amount: 200,
          currency: "EUR",
          description: "Hotel",
          splitType: "equal" as const,
          taggedParticipantIds: ["u_dmytro", "u_lenok"],
          status: "logged" as const,
          incurredAt: 1000,
        },
      ],
      settlements: [],
    };

    const pending = applySettlementTransition(
      baseTrip,
      "settle_u_lenok__u_dmytro",
      "pending_confirmation",
      "u_lenok",
      100
    );
    const confirmed = applySettlementTransition(
      pending,
      "settle_u_lenok__u_dmytro",
      "confirmed_received",
      "u_dmytro",
      200
    );
    expect(confirmed.settlements[0]?.confirmedAmountCents).toBe(10000);

    const afterNewExpense = applyExpenseLog(
      confirmed,
      {
        payerId: "u_dmytro",
        payerName: "Dmytro",
        amount: 60,
        currency: "EUR",
        description: "Dinner",
        splitType: "equal",
        taggedParticipantIds: ["u_dmytro", "u_lenok"],
      },
      300
    );
    expect(afterNewExpense.settlements[0]?.confirmedAmountCents).toBe(10000);

    const gross = computeMemberBalances(afterNewExpense.participants, afterNewExpense.expenses);
    const display = applyConfirmedSettlementsToBalances(gross, afterNewExpense.settlements);
    expect(display.find((b) => b.userId === "u_dmytro")?.netBalance).toBe(30);
    expect(display.find((b) => b.userId === "u_lenok")?.netBalance).toBe(-30);
  });
});
