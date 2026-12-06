import { formatCurrencyAmount } from "./trip-card-display";
import type { TripRoom } from "./types";

export type ChecklistStepId = "invite" | "align" | "bookings" | "schedule";
export type ChecklistStepStatus = "done" | "current" | "upcoming";

export interface RoomChecklistStep {
  id: ChecklistStepId;
  title: string;
  summary: string;
  guidance: string;
  status: ChecklistStepStatus;
  href: string;
  ctaLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  actionKind: "copy_invite" | "open_poll" | "navigate";
  linkedPollId?: string;
}

export interface RoomChecklistState {
  steps: RoomChecklistStep[];
  completedCount: number;
  totalCount: number;
  allReady: boolean;
}

export interface DestinationShortlistItem {
  id: string;
  name: string;
  subRegion: string;
  votes: number;
  estimateLabel: string;
  isTopPick: boolean;
}

type ChecklistTripInput = Pick<
  TripRoom,
  | "status"
  | "expectedGroupSize"
  | "participants"
  | "destinationCandidates"
  | "polls"
  | "bookings"
  | "transportLegs"
  | "itinerary"
  | "nightsCount"
>;

type RawStep = Omit<RoomChecklistStep, "status"> & { done: boolean };

const RAW_PROMPT_PREFIX = /^organized via facie ai from prompt:\s*/i;

/**
 * Strips raw internal setup prefixes so the room never dumps debug strings to travelers.
 */
export function cleanTripSynopsis(synopsis?: string): string | null {
  const trimmed = synopsis?.trim();
  if (!trimmed || RAW_PROMPT_PREFIX.test(trimmed)) return null;
  return trimmed;
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

function buildInviteStep(trip: ChecklistTripInput, basePath: string, isLocked: boolean): RawStep {
  const joinedCount = trip.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
  const targetSize = Math.max(1, trip.expectedGroupSize);
  const missingCount = Math.max(0, targetSize - joinedCount);
  const done = missingCount === 0 || isLocked;

  return {
    id: "invite",
    done,
    title: "Invite your crew",
    summary: done
      ? `All ${joinedCount} ${pluralize(joinedCount, "traveler", "travelers")} joined`
      : `${joinedCount} of ${targetSize} joined · waiting on ${missingCount} more`,
    guidance:
      "Share your 60-second invite link so friends can add their dates, destination picks, and private budget.",
    href: `${basePath}/participants`,
    ctaLabel: "Copy invite link",
    secondaryHref: `${basePath}/participants`,
    secondaryLabel: "View crew",
    actionKind: done ? "navigate" : "copy_invite",
  };
}

function buildAlignStep(
  trip: ChecklistTripInput,
  basePath: string,
  inviteDone: boolean,
  isLocked: boolean
): RawStep {
  const openPolls = trip.polls.filter((p) => p.status === "open");
  const topDest = [...trip.destinationCandidates].sort((a, b) => b.votes - a.votes)[0];
  const hasVotes = trip.destinationCandidates.some((d) => d.votes > 0);
  const done =
    isLocked ||
    (openPolls.length === 0 &&
      (trip.status === "consensus_reached" || trip.bookings.length > 0 || (inviteDone && hasVotes)));

  const candidateCount = trip.destinationCandidates.length;
  const summary =
    openPolls.length > 0
      ? `${openPolls.length} open ${pluralize(openPolls.length, "vote", "votes")} waiting`
      : done && topDest
        ? `Leading pick: ${topDest.name.split(",")[0]}`
        : `${candidateCount} ${pluralize(candidateCount, "place", "places")} on shortlist`;

  return {
    id: "align",
    done,
    title: "Align on dates & destination",
    summary,
    guidance:
      openPolls.length > 0
        ? "Cast your vote in the group poll to lock in the winning option."
        : "Compare everyone's date overlap and destination votes to pick the winner.",
    href: `${basePath}/participants`,
    ctaLabel: openPolls.length > 0 ? "Cast your vote" : "Review picks & overlap",
    actionKind: openPolls.length > 0 ? "open_poll" : "navigate",
    linkedPollId: openPolls[0]?.id,
  };
}

function buildBookingsStep(trip: ChecklistTripInput, basePath: string): RawStep {
  const count = trip.bookings.length + trip.transportLegs.length;
  return {
    id: "bookings",
    done: count > 0,
    title: "Add stays & transport",
    summary:
      count > 0
        ? `${count} ${pluralize(count, "reservation", "reservations")} saved`
        : "No stays or flights added yet",
    guidance:
      "Save your hotel, villa, or flight details so everyone has check-in info and costs split fairly.",
    href: `${basePath}/bookings`,
    ctaLabel: "Add stay or booking",
    secondaryHref: `${basePath}/transport`,
    secondaryLabel: "Flights & transit",
    actionKind: "navigate",
  };
}

function buildScheduleStep(trip: ChecklistTripInput, basePath: string): RawStep {
  const days = trip.itinerary.length;
  return {
    id: "schedule",
    done: days > 0,
    title: "Build day-by-day schedule",
    summary:
      days > 0
        ? `${days} ${pluralize(days, "day", "days")} planned · ready offline`
        : `${trip.nightsCount}-${pluralize(trip.nightsCount, "night", "nights")} timeline not started`,
    guidance: "Map out daily highlights and dinner spots — everything syncs offline for the trip.",
    href: `${basePath}/schedule`,
    ctaLabel: "Plan schedule",
    actionKind: "navigate",
  };
}

/**
 * Computes the guided 4-step trip planning checklist with exactly one highlighted "current" step.
 */
export function buildRoomChecklist(trip: ChecklistTripInput, basePath: string): RoomChecklistState {
  const isLocked = trip.status === "booked" || trip.status === "settled";
  const inviteStep = buildInviteStep(trip, basePath, isLocked);
  const rawSteps: RawStep[] = [
    inviteStep,
    buildAlignStep(trip, basePath, inviteStep.done, isLocked),
    buildBookingsStep(trip, basePath),
    buildScheduleStep(trip, basePath),
  ];

  let assignedCurrent = false;
  const steps: RoomChecklistStep[] = rawSteps.map(({ done, ...rest }) => {
    if (done) return { ...rest, status: "done" };
    if (!assignedCurrent) {
      assignedCurrent = true;
      return { ...rest, status: "current" };
    }
    return { ...rest, status: "upcoming" };
  });

  const completedCount = steps.filter((s) => s.status === "done").length;
  return {
    steps,
    completedCount,
    totalCount: steps.length,
    allReady: completedCount === steps.length,
  };
}

/**
 * Builds the destination shortlist items sorted by votes for the planning overview card.
 */
export function buildDestinationShortlist(
  trip: Pick<TripRoom, "destinationCandidates" | "currency">
): DestinationShortlistItem[] {
  const sorted = [...trip.destinationCandidates].sort((a, b) => b.votes - a.votes);
  const topVotes = sorted[0]?.votes ?? 0;

  return sorted.map((dest, idx) => ({
    id: dest.id,
    name: dest.name,
    subRegion: dest.subRegion,
    votes: dest.votes,
    estimateLabel: `~${formatCurrencyAmount(dest.estimatedCostPerPerson, trip.currency)}/pp`,
    isTopPick: idx === 0 && (topVotes > 0 || sorted.length === 1),
  }));
}
