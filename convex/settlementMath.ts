/**
 * Shared pure domain helpers — zero `convex/server` imports.
 *
 * This module is the SINGLE source of truth for penny-conserving ledger math AND payment-text
 * safety, and is imported from BOTH the Convex deployment (settlements.ts, auth.ts, ai.ts)
 * and the client (`src/lib/debt-simplification.ts`, `src/lib/consensus-math.ts`), so client
 * and server can never drift apart. It is the one sanctioned exception to the "pure domain
 * logic lives in src/lib" rule (see root AGENTS.md §5) and must stay pure: no DOM, no React,
 * no Convex SDK, no I/O, no randomness except `generateSettlementSlug`.
 */

/**
 * Canonical PAN redaction: scrubs potential 13–19 digit payment card numbers (with optional
 * space/hyphen separators) before persistence or display. `convex/auth.ts`, `convex/ai.ts`,
 * and `src/lib/consensus-math.ts` all delegate here so every runtime shares one regex.
 */
export function redactCardPanStrings(input: string): string {
  return input.replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED-CARD]");
}

/** Minimal structural input: a participant row (balanced IDs; departure timestamp). */
export interface BalanceParticipantRef {
  userId: string;
  leftAt?: number;
}

/** Minimal structural input: a ledger expense row. */
export interface BalanceExpenseRef {
  payerId: string;
  amount: number;
  status: string;
  taggedParticipantIds: string[];
  incurredAt: number;
}

/** Net position per participant in integer cents (positive = creditor, negative = debtor). */
export interface MemberBalanceCents {
  userId: string;
  totalPaidCents: number;
  totalOwedCents: number;
  netBalanceCents: number;
}

/** One greedy pairing of debtor → creditor in integer cents. */
export interface DebtPair {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
  pairKey: string;
}

/** Converts a major-unit amount to integer cents without float drift. */
export function roundToCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100);
}

/** Converts integer cents back to a major-unit number for display. */
export function toEuros(cents: number): number {
  return cents / 100;
}

/**
 * Direction-aware, stable key for a debtor→creditor pair. Deliberately EXCLUDES the amount:
 * a 1-cent drift in recomputed balances must not change the key (or drop persisted status/slug).
 */
export function pairKey(fromUserId: string, toUserId: string): string {
  return `${fromUserId}__${toUserId}`;
}

/**
 * Computes net balances per participant in integer cents (penny-conserving), respecting:
 * - Disputed expenses (excluded until resolved)
 * - Invalid / non-positive amounts (ignored)
 * - Duplicate tagged participant IDs (deduplicated)
 * - Mid-trip departures (members with leftAt < expense.incurredAt are excluded)
 * Guarantees `sum(netBalanceCents) === 0` via deterministic remainder distribution.
 */
export function computeMemberBalancesCents(
  participants: readonly BalanceParticipantRef[],
  expenses: readonly BalanceExpenseRef[]
): MemberBalanceCents[] {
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

    const totalCents = roundToCents(expense.amount);
    paidCentsMap.set(expense.payerId, (paidCentsMap.get(expense.payerId) ?? 0) + totalCents);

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
      totalPaidCents: paidCents,
      totalOwedCents: owedCents,
      netBalanceCents: paidCents - owedCents,
    };
  });
}

/**
 * Greedy minimum-transaction debt simplification in integer cents:
 * pairs the largest debtor with the largest creditor until every balance settles to 0.
 */
export function simplifyDebtsCents(balances: readonly MemberBalanceCents[]): DebtPair[] {
  const debtors = balances
    .filter((b) => b.netBalanceCents < 0)
    .map((b) => ({ userId: b.userId, remainingCents: -b.netBalanceCents }))
    .sort((a, b) => b.remainingCents - a.remainingCents);

  const creditors = balances
    .filter((b) => b.netBalanceCents > 0)
    .map((b) => ({ userId: b.userId, remainingCents: b.netBalanceCents }))
    .sort((a, b) => b.remainingCents - a.remainingCents);

  const pairs: DebtPair[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const transferCents = Math.min(debtors[i].remainingCents, creditors[j].remainingCents);
    if (transferCents >= 1) {
      pairs.push({
        fromUserId: debtors[i].userId,
        toUserId: creditors[j].userId,
        amountCents: transferCents,
        pairKey: pairKey(debtors[i].userId, creditors[j].userId),
      });
    }
    debtors[i].remainingCents -= transferCents;
    creditors[j].remainingCents -= transferCents;
    if (debtors[i].remainingCents < 1) i += 1;
    if (creditors[j].remainingCents < 1) j += 1;
  }
  return pairs;
}

/** Two-phase settlement statuses (forward-only machine). */
export type SettlementStatus =
  | "pending"
  | "pending_confirmation"
  | "confirmed_received"
  | "superseded";

/**
 * Single source of truth for the two-phase settlement state machine RBAC:
 * - pending → pending_confirmation: debtor or organizer
 * - pending_confirmation → confirmed_received: creditor or organizer
 * Forward-only; any other transition (including backward jumps) is rejected.
 */
export function validateSettlementTransition(
  current: SettlementStatus,
  next: SettlementStatus,
  actorUserId: string,
  fromUserId: string,
  toUserId: string,
  isOrganizer: boolean
): boolean {
  if (current === next) return false;
  if (current === "pending" && next === "pending_confirmation") {
    return isOrganizer || fromUserId === actorUserId;
  }
  if (current === "pending_confirmation" && next === "confirmed_received") {
    return isOrganizer || toUserId === actorUserId;
  }
  return false;
}

/** Unambiguous alphabet (no 0/O, 1/I/l) for high-entropy, human-safe settlement slugs. */
const SLUG_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const SLUG_LENGTH = 21; // 31^21 ≈ 126 bits of entropy — unguessable in public /settlement lookups

/**
 * Generates a high-entropy settlement slug via `crypto.getRandomValues` (works in the Convex
 * runtime; deliberately NOT nanoid, which is a browser-only dependency).
 */
function hasCrypto(): boolean {
  return (
    typeof globalThis.crypto !== "undefined" &&
    "getRandomValues" in globalThis.crypto
  );
}

export function generateSettlementSlug(random: Uint8Array = new Uint8Array(SLUG_LENGTH)): string {
  const limit = 256 - (256 % SLUG_ALPHABET.length);
  if (hasCrypto()) {
    globalThis.crypto.getRandomValues(random);
  } else {
    for (let i = 0; i < random.length; i += 1) {
      random[i] = Math.floor(Math.random() * limit);
    }
  }
  let slug = "";
  for (let i = 0; i < SLUG_LENGTH; i += 1) {
    let byte = random[i];
    // Rejection sampling keeps the distribution uniform over the 31-char alphabet.
    while (byte === undefined || byte >= limit) {
      if (hasCrypto()) {
        const fresh = new Uint8Array(1);
        globalThis.crypto.getRandomValues(fresh);
        byte = fresh[0];
      } else {
        byte = Math.floor(Math.random() * limit);
      }
    }
    slug += SLUG_ALPHABET[byte % SLUG_ALPHABET.length];
  }
  return slug;
}
