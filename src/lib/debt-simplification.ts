import {
  computeMemberBalancesCents,
  simplifyDebtsCents,
  toEuros,
} from "@convex/settlementMath";
import type { SettlementTransfer, TripExpense, TripParticipant } from "./types";

export interface MemberBalance {
  userId: string;
  name: string;
  initials: string;
  totalPaid: number; // EUR (display)
  totalOwed: number; // EUR (display)
  netBalance: number; // Positive = creditor (to be refunded), Negative = debtor (owes)
  /**
   * Integer minor unit — the canonical value (the euro fields are display-only).
   * Optional only for hand-built values (e.g. tests); `computeMemberBalances` always sets it.
   */
  netBalanceCents?: number;
}

export type BalanceParticipant = Pick<
  TripParticipant,
  "userId" | "name" | "initials" | "leftAt"
>;

export type BalanceExpense = Pick<
  TripExpense,
  "payerId" | "amount" | "status" | "taggedParticipantIds" | "incurredAt"
>;

/**
 * Computes net balances per participant, delegating the penny-conserving integer-cent core
 * to the shared `convex/settlementMath` module (single source of truth with the Convex
 * settlement registry — client and server cannot drift).
 *
 * Respects: disputed expenses (excluded), invalid/non-positive amounts (ignored), duplicate
 * tagged participant IDs (deduplicated), and mid-trip departures (leftAt < incurredAt).
 * Guarantees `sum(netBalance) === 0` exactly.
 */
export function computeMemberBalances(
  participants: BalanceParticipant[],
  expenses: BalanceExpense[]
): MemberBalance[] {
  const cents = computeMemberBalancesCents(participants, expenses);
  const byUserId = new Map(cents.map((b) => [b.userId, b]));
  return participants.map((p) => {
    const row = byUserId.get(p.userId);
    const netCents = row?.netBalanceCents ?? 0;
    return {
      userId: p.userId,
      name: p.name,
      initials: p.initials,
      totalPaid: toEuros(row?.totalPaidCents ?? 0),
      totalOwed: toEuros(row?.totalOwedCents ?? 0),
      netBalance: toEuros(netCents),
      netBalanceCents: netCents,
    };
  });
}

/**
 * Greedy minimum-transaction debt simplification operating in integer cents (shared core).
 *
 * Transfer IDs are stable `settle_${from}__${to}` keys — deliberately WITHOUT the amount —
 * so a 1-cent recompute never changes the ID or drops persisted status. `existingStatuses`
 * (keyed by transfer id) and `existingSlugs` (keyed by pairKey) carry the registry state
 * forward across recomputes.
 */
export function simplifyDebts(
  balances: MemberBalance[],
  currency = "EUR",
  existingStatuses?: Map<string, SettlementTransfer["status"]>,
  existingSlugs?: Map<string, string>
): SettlementTransfer[] {
  const pairs = simplifyDebtsCents(
    balances.map((b) => ({
      userId: b.userId,
      totalPaidCents: 0,
      totalOwedCents: 0,
      netBalanceCents:
        b.netBalanceCents ?? Math.round((b.netBalance + Number.EPSILON) * 100),
    }))
  );

  const nameByUserId = new Map(balances.map((b) => [b.userId, b]));

  return pairs.map((pair) => {
    const from = nameByUserId.get(pair.fromUserId);
    const to = nameByUserId.get(pair.toUserId);
    const id = `settle_${pair.pairKey}`;
    const amount = toEuros(pair.amountCents);
    return {
      id,
      pairKey: pair.pairKey,
      fromUserId: pair.fromUserId,
      fromName: from?.name ?? pair.fromUserId,
      toUserId: pair.toUserId,
      toName: to?.name ?? pair.toUserId,
      amount,
      amountCents: pair.amountCents,
      currency,
      status: existingStatuses?.get(id) ?? "pending",
      payLinkSlug: existingSlugs?.get(pair.pairKey),
    };
  });
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Adjusts gross expense balances by subtracting transfers that have reached
 * `confirmed_received`, preserving integer-cent exactness (`sum(netBalance) === 0`).
 * Keeps `totalPaid` / `totalOwed` as gross expense totals while `netBalance` reflects
 * the actual remaining unsettled amount.
 */
export function applyConfirmedSettlementsToBalances(
  balances: readonly MemberBalance[],
  settlements: readonly Pick<
    SettlementTransfer,
    "fromUserId" | "toUserId" | "amountCents" | "confirmedAmountCents" | "status"
  >[]
): MemberBalance[] {
  const confirmed = settlements.filter((s) => s.status === "confirmed_received");
  if (confirmed.length === 0) return [...balances];

  const deltaCentsByUser = new Map<string, number>();
  for (const transfer of confirmed) {
    const cents = transfer.confirmedAmountCents ?? transfer.amountCents;
    if (!Number.isFinite(cents) || cents <= 0) continue;
    deltaCentsByUser.set(
      transfer.fromUserId,
      (deltaCentsByUser.get(transfer.fromUserId) ?? 0) + cents
    );
    deltaCentsByUser.set(
      transfer.toUserId,
      (deltaCentsByUser.get(transfer.toUserId) ?? 0) - cents
    );
  }

  return balances.map((b) => {
    const delta = deltaCentsByUser.get(b.userId) ?? 0;
    if (delta === 0) return b;
    const baseCents =
      b.netBalanceCents ?? Math.round((b.netBalance + Number.EPSILON) * 100);
    const nextCents = baseCents + delta;
    return {
      ...b,
      netBalanceCents: nextCents,
      netBalance: toEuros(nextCents),
    };
  });
}
