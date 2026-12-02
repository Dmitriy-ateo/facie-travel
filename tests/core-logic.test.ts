import { describe, expect, it } from "vitest";
import {
  computeBudgetConsensus,
  computeDateOverlapHeatmap,
  maskRosterForViewer,
  redactCardPanStrings,
} from "@/lib/consensus-math";
import { computeMemberBalances, simplifyDebts } from "@/lib/debt-simplification";
import { generateTripIcs } from "@/lib/export-ics";
import { SEED_TRIPS } from "@/lib/seed-data";
import {
  applyUserStepReply,
  createInitialDraft,
  extractTripSignals,
} from "@/lib/organizer-agent";
import {
  applyExpenseDispute,
  applyExpenseDisputeResolution,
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

  it("redacts card PANs in chat and ignores casual prose while accepting /paid commands", () => {
    const trip = SEED_TRIPS[0];
    const initialExpenses = trip.expenses.length;

    const afterProse = applyRoomMessage(
      trip,
      "I paid 500 last year on card 4532 1234 5678 9012",
      actor,
      false,
      1000
    );
    expect(afterProse.expenses).toHaveLength(initialExpenses);
    expect(afterProse.messages[afterProse.messages.length - 2].content).toContain("[REDACTED-CARD]");

    const afterCommand = applyRoomMessage(trip, "/paid 90 gelato", actor, false, 2000);
    expect(afterCommand.expenses).toHaveLength(initialExpenses + 1);
    expect(afterCommand.expenses[afterCommand.expenses.length - 1].amount).toBe(90);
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

    const draft = createInitialDraft("Warm beach trip to Portugal", "EUR", 555);
    expect(draft.slug).toBe("med-escape-555");

    const step1 = applyUserStepReply(draft, "where", "Add Algarve", 1000);
    expect(step1.nextStep).toBe("when");
    expect(step1.nextDraft.destinations.some((d) => d.name === "Algarve")).toBe(true);

    const step2 = applyUserStepReply(step1.nextDraft, "when", "Mid October works", 1100);
    expect(step2.nextStep).toBe("who");

    const step3 = applyUserStepReply(step2.nextDraft, "who", "7 friends, relaxed foodies", 1200);
    expect(step3.nextStep).toBe("budget");
    expect(step3.nextDraft.groupSize).toBe(7);

    const step4 = applyUserStepReply(step3.nextDraft, "budget", "under €1,100", 1300);
    expect(step4.nextStep).toBe("ready");
    expect(step4.nextDraft.budgetMax).toBe(1100);
  });
});
