import { describe, expect, it } from "vitest";
import {
  applyBookingCancellation,
  applyBookingCreation,
  applyBookingUpdate,
  applyExpenseDelete,
  applyExpenseUpdate,
} from "@/lib/trip-reducers";
import { canEditOrRemoveBooking } from "@/lib/stay-shortlist";
import { computeMemberBalances, simplifyDebts } from "@/lib/debt-simplification";
import { SEED_TRIPS } from "@/lib/seed-data";
import type { TripBooking, TripExpense, TripRoom } from "@/lib/types";

const baseTrip = SEED_TRIPS[0];
const organizerId = baseTrip.organizerId;
const otherUserId = baseTrip.participants.find((p) => p.userId !== organizerId)?.userId ?? "user_other";
const actor = { userId: organizerId, name: "Dmitri K." };

function makeBooking(over: Partial<TripBooking> = {}): TripBooking {
  return {
    id: "bk_test",
    category: "accommodation",
    title: "Danubius Hotel Arena",
    provider: "Booking.com",
    bookingRef: "#5801218463",
    status: "confirmed",
    checkInLabel: "Dec 26",
    checkOutLabel: "Dec 30",
    startDateIso: "2026-12-26",
    endDateIso: "2026-12-30",
    locationLabel: "Budapest",
    totalCost: 651,
    perPersonCost: 325.5,
    currency: "EUR",
    paidByUserId: organizerId,
    paidByName: "Dmitri K.",
    ...over,
  };
}

function makeExpense(over: Partial<TripExpense> = {}): TripExpense {
  return {
    id: "exp_test",
    payerId: organizerId,
    payerName: "Dmitri K.",
    amount: 651,
    currency: "EUR",
    description: "Danubius Hotel Arena",
    splitType: "equal",
    taggedParticipantIds: baseTrip.participants.map((p) => p.userId),
    status: "logged",
    incurredAt: 1_000_000,
    ...over,
  };
}

describe("applyBookingUpdate", () => {
  it("fixes stale dates, refreshes labels, and follows the cost change into the linked expense", () => {
    const expense = makeExpense({ id: "exp_bk_1", amount: 651 });
    const booking = makeBooking({ linkedExpenseId: "exp_bk_1" });
    const trip: TripRoom = { ...baseTrip, bookings: [booking], expenses: [expense] };

    const after = applyBookingUpdate(
      trip,
      "bk_test",
      { startDateIso: "2026-12-26", endDateIso: "2026-12-30", totalCost: 700 },
      actor,
      5000
    );
    const updated = after.bookings.find((b) => b.id === "bk_test");
    expect(updated?.startDateIso).toBe("2026-12-26");
    expect(updated?.checkInLabel).toBe("Dec 26");
    expect(updated?.checkOutLabel).toBe("Dec 30");
    expect(updated?.totalCost).toBe(700);
    expect(after.expenses.find((e) => e.id === "exp_bk_1")?.amount).toBe(700);
    expect(after.messages[after.messages.length - 1].content).toContain("recalculated");
  });

  it("ignores invalid dates and unknown targets", () => {
    const trip: TripRoom = { ...baseTrip, bookings: [makeBooking()] };
    const afterInvalid = applyBookingUpdate(trip, "bk_test", { startDateIso: "26/12/2026" }, actor);
    expect(afterInvalid.bookings[0].startDateIso).toBe("2026-12-26");

    const afterMissing = applyBookingUpdate(trip, "bk_nope", { totalCost: 10 }, actor);
    expect(afterMissing).toBe(trip);
  });

  it("never edits a cancelled reservation", () => {
    const trip: TripRoom = {
      ...baseTrip,
      bookings: [makeBooking({ status: "cancelled" })],
    };
    const after = applyBookingUpdate(trip, "bk_test", { totalCost: 1 }, actor);
    expect(after).toBe(trip);
  });
});

describe("applyBookingCancellation", () => {
  it("soft-cancels and posts a notice, leaving the ledger untouched", () => {
    const expense = makeExpense();
    const trip: TripRoom = { ...baseTrip, bookings: [makeBooking()], expenses: [expense] };
    const after = applyBookingCancellation(trip, "bk_test", actor, 9000);
    expect(after.bookings[0].status).toBe("cancelled");
    expect(after.expenses).toHaveLength(1);
    expect(after.messages[after.messages.length - 1].content).toContain("cancelled");
  });
});

describe("applyExpenseUpdate / applyExpenseDelete RBAC", () => {
  const expense = makeExpense();
  const trip: TripRoom = { ...baseTrip, expenses: [expense] };

  it("lets the payer update amount and description; recalculates settlements", () => {
    const after = applyExpenseUpdate(trip, "exp_test", { amount: 60, description: "Gelato" }, organizerId, 1);
    const updated = after.expenses.find((e) => e.id === "exp_test");
    expect(updated?.amount).toBe(60);
    expect(updated?.description).toBe("Gelato");
    // Settlements must be re-derived from the updated ledger (the seed stores an empty
    // list), so the result must equal the shared settlement pipeline run on the new expenses.
    expect(after.settlements).toEqual(
      simplifyDebts(computeMemberBalances(after.participants, after.expenses), after.currency)
    );
  });

  it("rejects a stranger editing an expense", () => {
    const after = applyExpenseUpdate(trip, "exp_test", { amount: 1 }, "user_stranger");
    expect(after.expenses[0].amount).toBe(651);
  });

  it("rejects a tagged non-payer deleting an expense but allows the payer", () => {
    const strangerDelete = applyExpenseDelete(trip, "exp_test", otherUserId);
    expect(strangerDelete.expenses).toHaveLength(1);
    const payerDelete = applyExpenseDelete(trip, "exp_test", organizerId);
    expect(payerDelete.expenses).toHaveLength(0);
  });

  it("rejects zero/negative amounts", () => {
    const after = applyExpenseUpdate(trip, "exp_test", { amount: 0 }, organizerId);
    expect(after.expenses[0].amount).toBe(651);
  });
});

describe("canEditOrRemoveBooking", () => {
  const booking = makeBooking();

  it("grants access to organizer, proposer, and payer — not strangers", () => {
    expect(canEditOrRemoveBooking(booking, organizerId, false)).toBe(true); // payer
    expect(canEditOrRemoveBooking(booking, organizerId, true)).toBe(true); // organizer
    expect(canEditOrRemoveBooking(booking, "user_stranger", false)).toBe(false);
    expect(
      canEditOrRemoveBooking({ ...booking, paidByUserId: "x", proposedByUserId: otherUserId }, otherUserId, false)
    ).toBe(true); // proposer
  });
});

describe("applyBookingCreation ledger linkage", () => {
  it("stamps the booking with the linked expense id when logging to the ledger", () => {
    const after = applyBookingCreation(baseTrip, makeBooking(), true, 4242);
    const booking = after.bookings.find((b) => b.id === "bk_test");
    expect(booking?.linkedExpenseId).toBe("exp_bk_4242");
    expect(after.expenses.some((e) => e.id === "exp_bk_4242")).toBe(true);

    const noLedger = applyBookingCreation(baseTrip, makeBooking(), false, 4243);
    expect(noLedger.bookings.find((b) => b.id === "bk_test")?.linkedExpenseId).toBeUndefined();
  });

  it("sets and clears freeCancellationUntilIso when editing a reservation", () => {
    const withBooking = applyBookingCreation(baseTrip, makeBooking(), false, 5000);
    const withDeadline = applyBookingUpdate(
      withBooking,
      "bk_test",
      { freeCancellationUntilIso: "2026-12-20" },
      { userId: "u_org", name: "Organizer" },
      5001
    );
    const updated = withDeadline.bookings.find((b) => b.id === "bk_test");
    expect(updated?.freeCancellationUntilIso).toBe("2026-12-20");
    expect(updated?.freeCancellationUntil).toBe("Dec 20");
    expect(updated?.freeCancellationDaysLeft).toBeGreaterThan(0);

    const cleared = applyBookingUpdate(
      withDeadline,
      "bk_test",
      { freeCancellationUntilIso: "" },
      { userId: "u_org", name: "Organizer" },
      5002
    );
    const afterClear = cleared.bookings.find((b) => b.id === "bk_test");
    expect(afterClear?.freeCancellationUntilIso).toBeUndefined();
    expect(afterClear?.freeCancellationUntil).toBeUndefined();
    expect(afterClear?.freeCancellationDaysLeft).toBeUndefined();
  });
});
