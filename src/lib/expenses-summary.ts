import {
  applyConfirmedSettlementsToBalances,
  computeMemberBalances,
  simplifyDebts,
  type MemberBalance,
} from "./debt-simplification";
import type { SettlementTransfer, TripParticipant, TripRoom } from "./types";

export interface ParticipantDisplayInfo {
  userId: string;
  name: string;
  initials: string;
  departed: boolean;
}

export interface TripLedgerSummary {
  grossBalances: MemberBalance[];
  displayBalances: MemberBalance[];
  transfers: SettlementTransfer[];
  totalCommitted: number;
  equalSharePerPerson: number;
  activeParticipants: TripParticipant[];
  myBalance?: MemberBalance;
  pendingTransferCount: number;
  isAllSettled: boolean;
  participantMap: Map<string, ParticipantDisplayInfo>;
}

function toInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0]?.slice(0, 2) || "YF").toUpperCase();
}

export function resolveMemberDisplayName(
  userId: string,
  fallbackName: string,
  currentUserId: string,
  currentUserName: string
): { name: string; initials: string } {
  const isSelf = userId === currentUserId;
  const resolvedName =
    isSelf &&
    fallbackName === "Your friend" &&
    currentUserName &&
    currentUserName !== "Your friend"
      ? currentUserName
      : fallbackName;
  return {
    name: resolvedName,
    initials: toInitials(resolvedName),
  };
}

/**
 * Single source of truth for room ledger totals, per-member balances (after
 * confirmed settlement offsets), minimal transfers, and participant lookups.
 * Shared between Overview's compact card and the full `/expenses` tab.
 */
export function computeTripLedgerSummary(
  trip: Pick<TripRoom, "participants" | "expenses" | "settlements" | "currency">,
  effectiveUserId: string,
  currentUserName = ""
): TripLedgerSummary {
  const activeParticipants = trip.participants.filter((p) => !p.leftAt);
  const grossBalances = computeMemberBalances(trip.participants, trip.expenses);
  const displayBalances = applyConfirmedSettlementsToBalances(grossBalances, trip.settlements);

  const existingStatusMap = new Map(trip.settlements.map((s) => [s.id, s.status]));
  const existingSlugsMap = new Map(
    trip.settlements
      .filter(
        (s): s is SettlementTransfer & { payLinkSlug: string } => s.payLinkSlug !== undefined
      )
      .map((s) => [s.pairKey, s.payLinkSlug])
  );
  const participantMap = new Map<string, ParticipantDisplayInfo>();
  for (const p of trip.participants) {
    const resolved = resolveMemberDisplayName(p.userId, p.name, effectiveUserId, currentUserName);
    participantMap.set(p.userId, {
      userId: p.userId,
      name: resolved.name,
      initials: resolved.initials || p.initials,
      departed: Boolean(p.leftAt),
    });
  }

  const rawTransfers = simplifyDebts(
    grossBalances,
    trip.currency,
    existingStatusMap,
    existingSlugsMap
  );
  const transfers = rawTransfers.map((tr) => ({
    ...tr,
    fromName: participantMap.get(tr.fromUserId)?.name ?? tr.fromName,
    toName: participantMap.get(tr.toUserId)?.name ?? tr.toName,
  }));

  const totalCommitted = trip.expenses
    .filter((e) => e.status !== "disputed")
    .reduce((acc, e) => acc + e.amount, 0);

  const equalSharePerPerson =
    activeParticipants.length > 0 ? totalCommitted / activeParticipants.length : 0;

  const myBalance = displayBalances.find((b) => b.userId === effectiveUserId);
  const pendingTransferCount = transfers.filter(
    (t) => t.status !== "confirmed_received"
  ).length;
  const isAllSettled =
    displayBalances.every((b) => Math.abs(b.netBalance) < 0.005) &&
    pendingTransferCount === 0;

  return {
    grossBalances,
    displayBalances,
    transfers,
    totalCommitted,
    equalSharePerPerson,
    activeParticipants,
    myBalance,
    pendingTransferCount,
    isAllSettled,
    participantMap,
  };
}

export function formatExpenseDate(timestampMs: number, locale = "en-US"): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return "";
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestampMs));
}
