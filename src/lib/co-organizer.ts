import { computeBudgetConsensus, redactCardPanStrings } from "./consensus-math";
import type { TripRoom } from "./types";

/**
 * Determines whether a room chat message should trigger a Co-Organizer AI reply.
 * Explicit ledger commands (`/paid`, `/expense`) are handled deterministically by the reducer.
 */
export function shouldTriggerCoOrganizer(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed || /^\/(?:paid|expense)\b/i.test(trimmed)) return false;
  return (
    /^\/ask\b/i.test(trimmed) ||
    /\b(facie|@ai|suggest|recommend|itinerary|dinner|restaurant|consensus|summarize|summary|plan|budget)\b/i.test(
      trimmed
    ) ||
    trimmed.endsWith("?")
  );
}

/**
 * Generates an anonymized, deterministic Co-Organizer reply for local/offline mode.
 * Strictly never exposes individual `budgetMaxPrivate` ceilings.
 */
export function buildLocalCoOrganizerReply(trip: TripRoom, prompt: string): string {
  const clean = redactCardPanStrings(prompt.trim()).toLowerCase();
  const active = trip.participants.filter((p) => !p.leftAt);
  const consensus = computeBudgetConsensus(active);
  const floorCap =
    consensus.feasibleCapPerPerson > 0
      ? consensus.feasibleCapPerPerson
      : trip.budgetRule.floorCapComputed;
  const topDest =
    [...trip.destinationCandidates].sort((a, b) => b.votes - a.votes)[0]?.name || trip.title;
  const dietaryTags = Array.from(new Set(active.flatMap((p) => p.dietaryTags)));
  const dietaryNote =
    dietaryTags.length > 0 ? ` (with ${dietaryTags.join(", ")} options included)` : "";

  if (/dinner|food|restaurant|eat|lunch/.test(clean)) {
    return `For ${active.length} travelers in ${topDest}${dietaryNote}, book a shared €35–€50/pp local spot so total trip spend stays comfortably under your anonymized ${trip.currency} ${floorCap}/pp floor-bound cap.`;
  }

  if (/budget|cost|price|cap/.test(clean)) {
    return `Your anonymized floor-bound group target for ${trip.title} is ${trip.currency} ${floorCap}/pp across ${active.length} active members. Individual ceilings stay strictly encrypted (Self + AI only).`;
  }

  if (/summary|summarize|consensus|status|poll/.test(clean)) {
    const openPolls = trip.polls.filter((p) => p.status === "open");
    const pollNote =
      openPolls.length > 0
        ? ` Open vote: "${openPolls[0].title}".`
        : " All polls are locked.";
    return `Consensus update for ${trip.title}: ${topDest} leads for ${trip.dateRangeLabel} (${active.length}/${trip.expectedGroupSize} members aligned, floor cap ≤ ${trip.currency} ${floorCap}/pp).${pollNote}`;
  }

  return `Got it! Keeping ${trip.title} (${topDest}, ${trip.dateRangeLabel}) aligned with your group's ${trip.currency} ${floorCap}/pp floor-bound cap${dietaryNote}. Tip: use "/paid 90 dinner" anytime to log a shared expense.`;
}
