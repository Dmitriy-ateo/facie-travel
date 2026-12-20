import { describe, expect, it } from "vitest";
import { computeTripLedgerSummary, formatExpenseDate, resolveMemberDisplayName } from "@/lib/expenses-summary";
import type { TripParticipant, TripRoom } from "@/lib/types";

function makeParticipant(
  overrides: Partial<TripParticipant> & { userId: string; name: string }
): TripParticipant {
  return {
    initials: overrides.name.slice(0, 2).toUpperCase(),
    role: "member",
    roleBadge: "Member",
    departureCity: "Maribor",
    timezone: "Europe/Ljubljana",
    flightSummary: "",
    depositPaid: 0,
    selectedWindowIds: [],
    availability: [],
    votedDestinationIds: [],
    travelVibe: [],
    dietaryTags: [],
    budgetVisibility: "masked",
    quizCompleted: true,
    ...overrides,
  };
}

function makeTrip(
  overrides: Partial<Pick<TripRoom, "participants" | "expenses" | "settlements" | "currency">> = {}
): Pick<TripRoom, "participants" | "expenses" | "settlements" | "currency"> {
  return {
    currency: "EUR",
    participants: [
      makeParticipant({ userId: "u1", name: "Dmytro", role: "organizer", budgetVisibility: "self" }),
      makeParticipant({ userId: "u2", name: "Lenok" }),
    ],
    expenses: [],
    settlements: [],
    ...overrides,
  };
}

describe("expenses-summary", () => {
  it("computes empty trip ledger cleanly", () => {
    const summary = computeTripLedgerSummary(makeTrip(), "u1", "Dmytro");
    expect(summary.totalCommitted).toBe(0);
    expect(summary.equalSharePerPerson).toBe(0);
    expect(summary.transfers).toEqual([]);
    expect(summary.pendingTransferCount).toBe(0);
    expect(summary.myBalance?.netBalance).toBe(0);
  });

  it("offsets confirmed settlements in displayBalances and excludes disputed expenses from total", () => {
    const trip = makeTrip({
      expenses: [
        {
          id: "e1",
          payerId: "u1",
          payerName: "Dmytro",
          amount: 100,
          currency: "EUR",
          description: "Dinner",
          splitType: "equal",
          taggedParticipantIds: ["u1", "u2"],
          incurredAt: Date.UTC(2026, 11, 10),
          status: "logged",
        },
        {
          id: "e2",
          payerId: "u1",
          payerName: "Dmytro",
          amount: 40,
          currency: "EUR",
          description: "Disputed taxi",
          splitType: "equal",
          taggedParticipantIds: ["u1", "u2"],
          incurredAt: Date.UTC(2026, 11, 11),
          status: "disputed",
          disputeNote: "Duplicate charge",
        },
      ],
      settlements: [
        {
          id: "settle_u2__u1",
          pairKey: "u2__u1",
          fromUserId: "u2",
          fromName: "Lenok",
          toUserId: "u1",
          toName: "Dmytro",
          amount: 50,
          amountCents: 5000,
          currency: "EUR",
          status: "confirmed_received",
          payLinkSlug: "slug-abc",
        },
      ],
    });

    const summary = computeTripLedgerSummary(trip, "u1", "Dmytro");
    expect(summary.totalCommitted).toBe(100);
    expect(summary.equalSharePerPerson).toBe(50);
    expect(summary.myBalance?.netBalance).toBe(0);
    expect(summary.transfers[0]?.payLinkSlug).toBe("slug-abc");
    expect(summary.pendingTransferCount).toBe(0);
  });

  it("preserves departed participants in participantMap and excludes them from activeParticipants", () => {
    const trip = makeTrip({
      participants: [
        makeParticipant({ userId: "u1", name: "Dmytro", role: "organizer", budgetVisibility: "self" }),
        makeParticipant({ userId: "u2", name: "Lenok" }),
        makeParticipant({ userId: "u3", name: "Alex", leftAt: Date.UTC(2026, 11, 12) }),
      ],
    });

    const summary = computeTripLedgerSummary(trip, "u1", "Dmytro");
    expect(summary.activeParticipants.map((p) => p.userId)).toEqual(["u1", "u2"]);
    expect(summary.participantMap.get("u3")?.departed).toBe(true);
  });

  it("resolves fallback self name and formats valid/invalid timestamps", () => {
    expect(resolveMemberDisplayName("u1", "Your friend", "u1", "Dmytro").name).toBe("Dmytro");
    expect(resolveMemberDisplayName("u2", "Your friend", "u1", "Dmytro").name).toBe("Your friend");
    expect(formatExpenseDate(Date.UTC(2026, 11, 14))).toMatch(/Dec 14/);
    expect(formatExpenseDate(0)).toBe("");
  });
});
