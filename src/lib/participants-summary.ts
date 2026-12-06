import { maskRosterForViewer } from "./consensus-math";
import {
  cleanDateRangeLabel,
  computeNightsCount,
  formatCurrencyAmount,
  formatTripDateLine,
  resolveHostDisplay,
  type ViewerIdentity,
} from "./trip-card-display";
import type { TripParticipant, TripRoom } from "./types";

export interface WindowVoteSummary {
  id: string;
  label: string;
  availableCount: number;
  targetSize: number;
  pct: number;
}

export interface DestinationVoteSummary {
  id: string;
  name: string;
  subRegion: string;
  votes: number;
  estimateLabel: string;
  isLeading: boolean;
}

export interface DietaryNoteItem {
  memberName: string;
  tag: string;
}

export interface ParticipantsPageSummary {
  effectiveUserId: string;
  roster: TripParticipant[];
  joinedCount: number;
  targetSize: number;
  missingCount: number;
  windows: WindowVoteSummary[];
  destinations: DestinationVoteSummary[];
  vibes: string[];
  dietaryNotes: DietaryNoteItem[];
  budgetLabel: string;
  subtitle: string;
}

function buildWindowSummaries(trip: TripRoom, targetSize: number): WindowVoteSummary[] {
  const active = trip.participants.filter((p) => !p.leftAt);
  return trip.candidateWindows.map((win) => {
    const nights = computeNightsCount(win.start, win.end, win.label);
    const label = formatTripDateLine(cleanDateRangeLabel(win.label), nights);
    const availableCount = active.filter((p) => p.selectedWindowIds.includes(win.id)).length;
    const pct = Math.min(100, Math.round((availableCount / targetSize) * 100));
    return { id: win.id, label, availableCount, targetSize, pct };
  });
}

function buildDestinationSummaries(trip: TripRoom): DestinationVoteSummary[] {
  const sorted = [...trip.destinationCandidates].sort((a, b) => b.votes - a.votes);
  const maxVotes = sorted[0]?.votes ?? 0;
  return sorted.map((dest, idx) => ({
    id: dest.id,
    name: dest.name.split(",")[0].trim(),
    subRegion: dest.subRegion,
    votes: dest.votes,
    estimateLabel: `~${formatCurrencyAmount(dest.estimatedCostPerPerson, trip.currency)}/pp`,
    isLeading: idx === 0 && maxVotes > 0,
  }));
}

/**
 * Pure presentation model for the Participants page.
 * Enforces strict server/viewer budget privacy via `maskRosterForViewer` while preserving
 * the signed-in user's own private cap (`budgetVisibility === "self"`).
 */
export function buildParticipantsSummary(
  trip: TripRoom,
  viewer: ViewerIdentity
): ParticipantsPageSummary {
  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? viewer.userId;

  const { participants: resolved } = resolveHostDisplay(trip, viewer);
  const roster = maskRosterForViewer(resolved, effectiveUserId);

  const activeRoster = roster.filter((p) => !p.leftAt);
  const joinedCount = activeRoster.filter((p) => p.quizCompleted).length;
  const targetSize = Math.max(1, trip.expectedGroupSize, activeRoster.length);
  const missingCount = Math.max(0, targetSize - joinedCount);

  const vibes = Array.from(
    new Set(activeRoster.flatMap((p) => p.travelVibe).map((v) => v.trim()).filter(Boolean))
  ).slice(0, 6);

  const dietaryNotes: DietaryNoteItem[] = [];
  for (const member of activeRoster) {
    const first = member.name.split(" ")[0] || member.name;
    for (const tag of member.dietaryTags) {
      if (tag.trim()) dietaryNotes.push({ memberName: first, tag: tag.trim() });
    }
  }

  const subtitle =
    missingCount > 0
      ? `${joinedCount} of ${targetSize} joined · waiting on ${missingCount} ${missingCount === 1 ? "friend" : "friends"}`
      : `All ${joinedCount} ${joinedCount === 1 ? "traveler" : "travelers"} aligned`;

  return {
    effectiveUserId,
    roster,
    joinedCount,
    targetSize,
    missingCount,
    windows: buildWindowSummaries(trip, targetSize),
    destinations: buildDestinationSummaries(trip),
    vibes,
    dietaryNotes,
    budgetLabel: formatCurrencyAmount(trip.budgetRule.floorCapComputed, trip.currency),
    subtitle,
  };
}
