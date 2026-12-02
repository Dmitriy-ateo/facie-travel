import type { SettlementTransfer, TripExpense, TripParticipant } from "./types";

export interface MemberBalance {
  userId: string;
  name: string;
  initials: string;
  totalPaid: number;
  totalOwed: number;
  netBalance: number; // Positive = creditor (to be refunded), Negative = debtor (owes)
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
 * Computes net balances per participant in integer cents (penny-conserving), respecting:
 * - Disputed expenses (excluded until resolved)
 * - Invalid / non-positive amounts (ignored)
 * - Duplicate tagged participant IDs (deduplicated)
 * - Mid-trip departures (members with leftAt < expense.incurredAt are excluded)
 */
export function computeMemberBalances(
  participants: BalanceParticipant[],
  expenses: BalanceExpense[]
): MemberBalance[] {
  const paidCentsMap = new Map<string, number>();
  const owedCentsMap = new Map<string, number>();

  for (const p of participants) {
    paidCentsMap.set(p.userId, 0);
    owedCentsMap.set(p.userId, 0);
  }

  const participantById = new Map(participants.map((p) => [p.userId, p]));

  for (const expense of expenses) {
    if (expense.status === "disputed") continue;
    if (!Number.isFinite(expense.amount) || expense.amount <= 0) continue;
    if (!participantById.has(expense.payerId)) continue;

    // Deduplicate and filter out any participant who departed before this expense was incurred
    const seen = new Set<string>();
    const eligibleIds: string[] = [];
    for (const id of expense.taggedParticipantIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const member = participantById.get(id);
      if (!member) continue;
      if (member.leftAt !== undefined && expense.incurredAt > member.leftAt) continue;
      eligibleIds.push(id);
    }

    if (eligibleIds.length === 0) continue;

    const totalCents = Math.round(expense.amount * 100);
    paidCentsMap.set(expense.payerId, (paidCentsMap.get(expense.payerId) ?? 0) + totalCents);

    // Penny-conserving integer split: distribute remainder cents deterministically
    const baseShareCents = Math.floor(totalCents / eligibleIds.length);
    let remainderCents = totalCents - baseShareCents * eligibleIds.length;

    for (const id of eligibleIds) {
      const extraCent = remainderCents > 0 ? 1 : 0;
      if (remainderCents > 0) remainderCents -= 1;
      owedCentsMap.set(id, (owedCentsMap.get(id) ?? 0) + baseShareCents + extraCent);
    }
  }

  return participants.map((p) => {
    const paidCents = paidCentsMap.get(p.userId) ?? 0;
    const owedCents = owedCentsMap.get(p.userId) ?? 0;
    return {
      userId: p.userId,
      name: p.name,
      initials: p.initials,
      totalPaid: paidCents / 100,
      totalOwed: owedCents / 100,
      netBalance: (paidCents - owedCents) / 100,
    };
  });
}

/**
 * Greedy minimum-transaction debt simplification algorithm operating in integer cents.
 * Pairs largest debtor with largest creditor until all balances settle to €0.00.
 */
export function simplifyDebts(
  balances: MemberBalance[],
  currency = "EUR",
  existingStatuses?: Map<string, SettlementTransfer["status"]>
): SettlementTransfer[] {
  const debtors = balances
    .map((b) => ({ ...b, remainingCents: Math.round(-b.netBalance * 100) }))
    .filter((b) => b.remainingCents >= 1)
    .sort((a, b) => b.remainingCents - a.remainingCents);

  const creditors = balances
    .map((b) => ({ ...b, remainingCents: Math.round(b.netBalance * 100) }))
    .filter((b) => b.remainingCents >= 1)
    .sort((a, b) => b.remainingCents - a.remainingCents);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferCents = Math.min(debtor.remainingCents, creditor.remainingCents);

    if (transferCents >= 1) {
      const id = `settle_${debtor.userId}_to_${creditor.userId}`;
      transfers.push({
        id,
        fromUserId: debtor.userId,
        fromName: debtor.name,
        toUserId: creditor.userId,
        toName: creditor.name,
        amount: transferCents / 100,
        currency,
        status: existingStatuses?.get(id) ?? "pending",
        payLinkSlug: `${debtor.userId}-${creditor.userId}-${transferCents}`,
      });
    }

    debtor.remainingCents -= transferCents;
    creditor.remainingCents -= transferCents;

    if (debtor.remainingCents < 1) i++;
    if (creditor.remainingCents < 1) j++;
  }

  return transfers;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
