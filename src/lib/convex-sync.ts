import type { ConvexReactClient } from "convex/react";
import { makeFunctionReference } from "convex/server";
import type { ConvexRoomSnapshot } from "./convex-mapper";
import type { DestinationCandidate, TravelWindow, TripExpense, TripRoom } from "./types";

export const listMyTripsRef = makeFunctionReference<
  "query",
  Record<string, never>,
  ConvexRoomSnapshot[]
>("trips:listMyTrips");

export const createRoomRef = makeFunctionReference<
  "mutation",
  {
    inviteSlug: string;
    title: string;
    rawPrompt: string;
    currency: string;
    targetRangeMin: number;
    targetRangeMax: number;
    allowDestinationWriteIns: boolean;
    candidateWindows: TravelWindow[];
    destinationCandidates: DestinationCandidate[];
  },
  string
>("trips:createRoom");

export const voteOnPollRef = makeFunctionReference<
  "mutation",
  { tripId: string; pollId: string; optionId: string },
  void
>("trips:voteOnPoll");

export const lockPollWinnerRef = makeFunctionReference<
  "mutation",
  { tripId: string; pollId: string; winningOptionId?: string },
  void
>("trips:lockPollWinner");

export const sendRoomMessageRef = makeFunctionReference<
  "mutation",
  { tripId: string; content: string },
  void
>("messages:sendRoomMessage");

export const logExpenseRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    amount: number;
    currency: string;
    description: string;
    splitType: "equal" | "custom";
    taggedParticipantIds: string[];
  },
  string
>("expenses:logExpense");

export const flagDisputeRef = makeFunctionReference<
  "mutation",
  { tripId: string; expenseId: string; disputeNote: string },
  void
>("expenses:flagDispute");

export const resolveDisputeRef = makeFunctionReference<
  "mutation",
  { tripId: string; expenseId: string },
  void
>("expenses:resolveDispute");

/**
 * Local seed/demo IDs start with prefixes like `trip_`, `poll_`, `exp_`.
 * Real Convex document IDs are opaque base32 strings without underscores.
 */
export function isConvexDocumentId(id: string | undefined): id is string {
  return Boolean(id && /^[a-z0-9]{16,40}$/i.test(id));
}

export function syncRoomCreateToConvex(
  client: ConvexReactClient | null,
  room: TripRoom,
  onCreated: (tripId: string) => void
): void {
  if (!client) return;
  void client
    .mutation(createRoomRef, {
      inviteSlug: room.slug,
      title: room.title,
      rawPrompt: room.synopsis,
      currency: room.currency,
      targetRangeMin: room.budgetRule.targetRangeMin,
      targetRangeMax: room.budgetRule.targetRangeMax,
      allowDestinationWriteIns: room.allowDestinationWriteIns,
      candidateWindows: room.candidateWindows,
      destinationCandidates: room.destinationCandidates,
    })
    .then(onCreated)
    .catch(() => undefined);
}

export function syncPollVoteToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  pollId: string,
  optionId: string
): void {
  if (client && isConvexDocumentId(trip?.convexId) && isConvexDocumentId(pollId)) {
    void client.mutation(voteOnPollRef, { tripId: trip.convexId, pollId, optionId }).catch(() => undefined);
  }
}

export function syncPollLockToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  pollId: string,
  winningOptionId?: string
): void {
  if (client && isConvexDocumentId(trip?.convexId) && isConvexDocumentId(pollId)) {
    void client
      .mutation(lockPollWinnerRef, { tripId: trip.convexId, pollId, winningOptionId })
      .catch(() => undefined);
  }
}

export function syncMessageToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  content: string,
  asAi: boolean
): void {
  if (!asAi && client && isConvexDocumentId(trip?.convexId)) {
    void client.mutation(sendRoomMessageRef, { tripId: trip.convexId, content }).catch(() => undefined);
  }
}

export function syncExpenseToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  expense: Omit<TripExpense, "id" | "incurredAt" | "status">
): void {
  if (client && isConvexDocumentId(trip?.convexId)) {
    void client
      .mutation(logExpenseRef, {
        tripId: trip.convexId,
        amount: expense.amount,
        currency: expense.currency,
        description: expense.description,
        splitType: expense.splitType,
        taggedParticipantIds: expense.taggedParticipantIds,
      })
      .catch(() => undefined);
  }
}

export function syncDisputeToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  expenseId: string,
  note?: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(expenseId)) return;
  if (note !== undefined) {
    void client
      .mutation(flagDisputeRef, { tripId: trip.convexId, expenseId, disputeNote: note })
      .catch(() => undefined);
  } else {
    void client
      .mutation(resolveDisputeRef, { tripId: trip.convexId, expenseId })
      .catch(() => undefined);
  }
}
