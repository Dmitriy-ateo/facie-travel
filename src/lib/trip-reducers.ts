import { validateSettlementTransition } from "@convex/settlementMath";
import { computeBudgetConsensus, redactCardPanStrings } from "./consensus-math";
import { computeMemberBalances, simplifyDebts } from "./debt-simplification";
import type {
  DestinationCandidate,
  SettlementTransfer,
  TripBooking,
  TripExpense,
  TripMessage,
  TripParticipant,
  TripRoom,
} from "./types";

export interface ActorIdentity {
  userId: string;
  name: string;
  initials: string;
  paymentHandle?: string;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
};

export function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? "€";
}

function recomputeSettlements(
  trip: TripRoom,
  expenses: TripExpense[],
  statusOverrides?: Map<string, SettlementTransfer["status"]>
): SettlementTransfer[] {
  const balances = computeMemberBalances(trip.participants, expenses);
  const existingMap = new Map(trip.settlements.map((s) => [s.id, s.status]));
  if (statusOverrides) {
    for (const [id, status] of statusOverrides.entries()) {
      existingMap.set(id, status);
    }
  }
  const slugMap = new Map(
    trip.settlements
      .filter((s): s is SettlementTransfer & { payLinkSlug: string } => s.payLinkSlug !== undefined)
      .map((s) => [s.pairKey, s.payLinkSlug])
  );
  return simplifyDebts(balances, trip.currency, existingMap, slugMap);
}

/**
 * Adds or updates a participant after onboarding, recomputing destination votes
 * from participant lists (preventing double-count on re-submit) and updating the
 * floor-bound budget rule without leaking private budgets into room chat.
 */
export function applyMemberOnboarding(
  trip: TripRoom,
  participant: TripParticipant,
  customDestinations: string[] = [],
  now = Date.now()
): TripRoom {
  const existingIdx = trip.participants.findIndex(
    (p) =>
      p.userId === participant.userId ||
      p.name.toLowerCase() === participant.name.toLowerCase()
  );

  const nextParticipants =
    existingIdx >= 0
      ? trip.participants.map((p, i) => (i === existingIdx ? participant : p))
      : [...trip.participants, participant];

  let nextDestinations: DestinationCandidate[] = [...trip.destinationCandidates];

  if (trip.allowDestinationWriteIns) {
    for (const rawName of customDestinations) {
      const cleaned = rawName.trim();
      if (!cleaned) continue;
      const alreadyExists = nextDestinations.some(
        (d) => d.name.toLowerCase() === cleaned.toLowerCase()
      );
      if (!alreadyExists) {
        nextDestinations.push({
          id: `dest_custom_${now}_${nextDestinations.length}`,
          name: cleaned,
          subRegion: "Member Write-in",
          highlightIcon: "sunny",
          highlightText: "Proposed during onboarding",
          summaryLine: `Suggested by ${participant.name}`,
          estimatedCostPerPerson: trip.budgetRule.targetRangeMax,
          fitLabel: "Wildcard",
          votes: 1,
          aiSuggested: false,
          proposedByUserId: participant.userId,
        });
      }
    }
  }

  // Recompute votes deterministically from participant selections so re-submitting never inflates counts
  const voteCounts = new Map<string, number>();
  for (const p of nextParticipants) {
    for (const destId of new Set(p.votedDestinationIds)) {
      voteCounts.set(destId, (voteCounts.get(destId) ?? 0) + 1);
    }
  }

  nextDestinations = nextDestinations.map((d) => ({
    ...d,
    votes: Math.max(voteCounts.get(d.id) ?? 0, d.proposedByUserId ? 1 : 0),
  }));

  const symbol = getCurrencySymbol(trip.budgetRule.currency);
  const consensus = computeBudgetConsensus(nextParticipants, symbol);
  const topVotedNames = nextDestinations
    .filter((d) => participant.votedDestinationIds.includes(d.id))
    .map((d) => d.name.split(",")[0])
    .join(", ");

  const fallbackDest = nextDestinations[0]?.name.split(",")[0] || trip.title;

  // Group-visible intro message strictly omits private budget numbers
  const introMessage: TripMessage = {
    id: `msg_intro_${now}`,
    scope: "room_chat",
    senderId: "ai_agent",
    senderName: "Facie AI",
    senderRole: "Co-organizer",
    timestampLabel: "Just now",
    content: `${participant.name} joined the trip room! Available ${participant.availability.length} days · Voted ${topVotedNames || fallbackDest} · ${participant.travelVibe.slice(0, 2).join(" & ") || "Flexible vibe"}.`,
    cardType: "group_intro",
  };

  return {
    ...trip,
    participants: nextParticipants,
    destinationCandidates: nextDestinations,
    budgetRule: {
      ...trip.budgetRule,
      floorCapComputed: consensus.feasibleCapPerPerson,
      targetRangeMin: consensus.targetBandMin,
      targetRangeMax: consensus.targetBandMax,
    },
    messages: [...trip.messages, introMessage],
  };
}

export function applyPollVote(
  trip: TripRoom,
  pollId: string,
  optionId: string,
  actor: ActorIdentity
): TripRoom {
  return {
    ...trip,
    polls: trip.polls.map((poll) => {
      if (poll.id !== pollId || poll.status === "locked") return poll;
      return {
        ...poll,
        options: poll.options.map((opt) => {
          const withoutUserIds = opt.voterUserIds.filter((id) => id !== actor.userId);
          const withoutNames = opt.voterNames.filter((n) => n !== actor.name);
          if (opt.id === optionId) {
            return {
              ...opt,
              voterUserIds: [...withoutUserIds, actor.userId],
              voterNames: [...withoutNames, actor.name],
            };
          }
          return { ...opt, voterUserIds: withoutUserIds, voterNames: withoutNames };
        }),
      };
    }),
  };
}

export function applyPollLock(
  trip: TripRoom,
  pollId: string,
  explicitOptionId?: string,
  now = Date.now()
): TripRoom {
  const targetPoll = trip.polls.find((p) => p.id === pollId);
  if (!targetPoll || targetPoll.status === "locked") return trip;

  const winner =
    targetPoll.options.find((o) => o.id === explicitOptionId) ??
    [...targetPoll.options].sort((a, b) => b.voterUserIds.length - a.voterUserIds.length)[0];

  if (!winner) return trip;

  const nextPolls = trip.polls.map((p) =>
    p.id === pollId ? { ...p, status: "locked" as const, winningOptionId: winner.id } : p
  );

  const nextItinerary = trip.itinerary.map((day) => {
    if (day.day !== targetPoll.linkedDayNumber) return day;
    return {
      ...day,
      status: "locked" as const,
      statusBadge: "Locked",
      activities: day.activities.map((a) =>
        a.icon === "vote"
          ? {
              ...a,
              icon: "waves",
              title: winner.label,
              description: "Locked by group consensus in Facie Co-Organizer stream.",
              verifiedAt: now,
              freshnessStatus: "verified" as const,
            }
          : a
      ),
    };
  });

  const daySuffix = targetPoll.linkedDayNumber
    ? ` Day ${targetPoll.linkedDayNumber} schedule updated & cached offline.`
    : " Schedule updated & cached offline.";

  const nextMessages: TripMessage[] = [
    ...trip.messages,
    {
      id: `msg_lock_${now}`,
      scope: "room_chat",
      senderId: "ai_agent",
      senderName: "Facie AI",
      senderRole: "Co-organizer",
      timestampLabel: "Just now",
      content: `Consensus locked for "${targetPoll.title}": ${winner.label}.${daySuffix}`,
      cardType: "poll_resolved",
    },
  ];

  return {
    ...trip,
    polls: nextPolls,
    itinerary: nextItinerary,
    milestones: trip.milestones.filter((m) => m.linkedPollId !== pollId),
    messages: nextMessages,
  };
}

/**
 * Appends a team chat or Facie AI message with mandatory card PAN redaction.
 * Free-form chat prose NEVER auto-mutates the expense ledger; expense logging happens
 * strictly through interactive confirmation cards or the Bookings/Ledger modal.
 */
export function applyRoomMessage(
  trip: TripRoom,
  rawContent: string,
  actor: ActorIdentity,
  asAi = false,
  now = Date.now()
): TripRoom {
  const sanitized = redactCardPanStrings(rawContent.trim());
  if (!sanitized) return trip;

  const nextMsg: TripMessage = {
    id: asAi ? `msg_ai_${now}` : `msg_${now}`,
    scope: "room_chat",
    senderId: asAi ? "ai_agent" : actor.userId,
    senderName: asAi ? "Facie AI" : actor.name,
    senderInitials: asAi ? undefined : actor.initials,
    senderRole: asAi ? "Co-organizer" : "member",
    timestampLabel: "Just now",
    content: sanitized,
  };

  return {
    ...trip,
    messages: [...trip.messages, nextMsg],
  };
}

export function applyBookingCreation(
  trip: TripRoom,
  booking: TripBooking,
  alsoLogExpense: boolean,
  now = Date.now()
): TripRoom {
  const activeIds = trip.participants.filter((p) => !p.leftAt).map((p) => p.userId);
  const shouldLog = alsoLogExpense && Number.isFinite(booking.totalCost) && booking.totalCost > 0;
  const nextExpenses: TripExpense[] = shouldLog
    ? [
        ...trip.expenses,
        {
          id: `exp_bk_${now}`,
          payerId: booking.paidByUserId,
          payerName: booking.paidByName,
          amount: booking.totalCost,
          currency: booking.currency,
          description: redactCardPanStrings(booking.title),
          splitType: "equal",
          taggedParticipantIds: activeIds,
          status: "logged",
          incurredAt: now,
          receiptAttached: true,
        },
      ]
    : trip.expenses;

  const nextSettlements = shouldLog ? recomputeSettlements(trip, nextExpenses) : trip.settlements;
  const symbol = getCurrencySymbol(booking.currency);

  const aiMsg: TripMessage = {
    id: `msg_bk_${now}`,
    scope: "room_chat",
    senderId: "ai_agent",
    senderName: "Facie AI",
    senderRole: "Co-organizer",
    timestampLabel: "Just now",
    content: `Added reservation "${booking.title}" (${booking.bookingRef}) · ${symbol}${booking.totalCost.toFixed(2)}. ${
      shouldLog
        ? "Ledger balances recalculated & voucher cached offline."
        : "Cached offline for all travelers."
    }`,
    cardType: "ledger_update",
  };

  return {
    ...trip,
    bookings: [...trip.bookings, booking],
    expenses: nextExpenses,
    settlements: nextSettlements,
    messages: [...trip.messages, aiMsg],
  };
}

export function applyExpenseLog(
  trip: TripRoom,
  expense: Omit<TripExpense, "id" | "incurredAt" | "status">,
  now = Date.now()
): TripRoom {
  if (!Number.isFinite(expense.amount) || expense.amount <= 0) return trip;
  const nextExpense: TripExpense = {
    ...expense,
    description: redactCardPanStrings(expense.description),
    id: `exp_${now}`,
    incurredAt: now,
    status: "logged",
  };
  const nextExpenses = [...trip.expenses, nextExpense];
  return {
    ...trip,
    expenses: nextExpenses,
    settlements: recomputeSettlements(trip, nextExpenses),
  };
}

export function applyExpenseDispute(
  trip: TripRoom,
  expenseId: string,
  rawNote: string,
  actorUserId: string,
  now = Date.now()
): TripRoom {
  const target = trip.expenses.find((e) => e.id === expenseId);
  if (!target || target.status === "disputed") return trip;
  const canDispute =
    target.taggedParticipantIds.includes(actorUserId) ||
    target.payerId === actorUserId ||
    trip.organizerId === actorUserId;
  if (!canDispute) return trip;

  const note = redactCardPanStrings(rawNote.trim());
  if (!note) return trip;

  const nextExpenses = trip.expenses.map((e) =>
    e.id === expenseId ? { ...e, status: "disputed" as const, disputeNote: note } : e
  );

  return {
    ...trip,
    expenses: nextExpenses,
    settlements: recomputeSettlements(trip, nextExpenses),
    messages: [
      ...trip.messages,
      {
        id: `msg_disp_${now}`,
        scope: "room_chat",
        senderId: "ai_agent",
        senderName: "Facie AI",
        senderRole: "Co-organizer",
        timestampLabel: "Just now",
        content: `Expense "${target.description}" flagged for review: "${note}". Temporarily excluded from net settlement until resolved by the payer or organizer.`,
      },
    ],
  };
}

export function applyExpenseDisputeResolution(
  trip: TripRoom,
  expenseId: string,
  actorUserId: string,
  now = Date.now()
): TripRoom {
  const target = trip.expenses.find((e) => e.id === expenseId);
  if (!target || target.status !== "disputed") return trip;
  const canResolve = target.payerId === actorUserId || trip.organizerId === actorUserId;
  if (!canResolve) return trip;

  const nextExpenses = trip.expenses.map((e) =>
    e.id === expenseId ? { ...e, status: "logged" as const, disputeNote: undefined } : e
  );

  return {
    ...trip,
    expenses: nextExpenses,
    settlements: recomputeSettlements(trip, nextExpenses),
    messages: [
      ...trip.messages,
      {
        id: `msg_res_${now}`,
        scope: "room_chat",
        senderId: "ai_agent",
        senderName: "Facie AI",
        senderRole: "Co-organizer",
        timestampLabel: "Just now",
        content: `Dispute resolved for "${target.description}". Re-included in shared group settlement.`,
        cardType: "ledger_update",
      },
    ],
  };
}

/**
 * Enforces the Two-Phase Settlement State Machine & RBAC:
 * - pending -> pending_confirmation (allowed for debtor or organizer)
 * - pending_confirmation -> confirmed_received (allowed for creditor or organizer)
 */
export function applySettlementTransition(
  trip: TripRoom,
  settlementId: string,
  nextStatus: SettlementTransfer["status"],
  actorUserId: string,
  now = Date.now()
): TripRoom {
  const currentTransfers = recomputeSettlements(trip, trip.expenses);
  const target = currentTransfers.find((s) => s.id === settlementId);
  if (!target) return trip;

  const isOrganizer = trip.organizerId === actorUserId;
  // Shared two-phase RBAC (single source of truth with the Convex settlement registry).
  const isValidTransition = validateSettlementTransition(
    target.status,
    nextStatus,
    actorUserId,
    target.fromUserId,
    target.toUserId,
    isOrganizer
  );

  if (!isValidTransition) {
    return trip;
  }

  const overrides = new Map<string, SettlementTransfer["status"]>([[settlementId, nextStatus]]);
  const recomputed = recomputeSettlements(trip, trip.expenses, overrides);
  const symbol = getCurrencySymbol(target.currency);

  const note =
    nextStatus === "pending_confirmation"
      ? `${target.fromName} marked ${symbol}${target.amount.toFixed(2)} as paid to ${target.toName} — awaiting confirmation.`
      : `${target.toName} confirmed receipt of ${symbol}${target.amount.toFixed(2)} from ${target.fromName}. Balance cleared!`;

  return {
    ...trip,
    settlements: recomputed,
    messages: [
      ...trip.messages,
      {
        id: `msg_settle_${now}`,
        scope: "room_chat",
        senderId: "ai_agent",
        senderName: "Facie AI",
        senderRole: "Co-organizer",
        timestampLabel: "Just now",
        content: note,
        cardType: "ledger_update",
      },
    ],
  };
}
