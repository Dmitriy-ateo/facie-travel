import type { TripParticipant } from "./types";

export interface BudgetConsensusResult {
  ruleApplied: "floor_bound" | "median_band";
  feasibleCapPerPerson: number;
  targetBandMin: number;
  targetBandMax: number;
  hasBudgetDivergence: boolean;
  anonymizedGuidance: string;
}

export interface DateOverlapDay {
  date: string;
  availableCount: number;
  totalActive: number;
  overlapPercent: number;
}

function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

function computeMedian(sortedValues: number[]): number {
  const mid = Math.floor(sortedValues.length / 2);
  if (sortedValues.length % 2 === 1) {
    return sortedValues[mid];
  }
  return Math.round((sortedValues[mid - 1] + sortedValues[mid]) / 2);
}

/**
 * Computes the group budget ceiling without ever exposing individual participant numbers.
 * Per v2.2 BA spec:
 * - For small groups (N <= 4), ALWAYS applies the Floor-Bound Rule (min cap) so lower-budget
 *   travelers are never priced out by a skewed median.
 * - For larger groups (N > 4), still honors the floor cap when spread exceeds 45%, otherwise
 *   provides a conservative floor-anchored feasibility band.
 */
export function computeBudgetConsensus(
  participants: Pick<TripParticipant, "budgetMaxPrivate" | "leftAt" | "quizCompleted">[],
  currencySymbol = "€"
): BudgetConsensusResult {
  const activeCaps = participants
    .filter(
      (p) =>
        !p.leftAt &&
        typeof p.budgetMaxPrivate === "number" &&
        Number.isFinite(p.budgetMaxPrivate) &&
        p.budgetMaxPrivate > 0
    )
    .map((p) => p.budgetMaxPrivate as number)
    .sort((a, b) => a - b);

  if (activeCaps.length === 0) {
    return {
      ruleApplied: "floor_bound",
      feasibleCapPerPerson: 1200,
      targetBandMin: 1000,
      targetBandMax: 1200,
      hasBudgetDivergence: false,
      anonymizedGuidance: "Awaiting participant private budget ranges.",
    };
  }

  const minCap = activeCaps[0];
  const maxCap = activeCaps[activeCaps.length - 1];
  const medianCap = computeMedian(activeCaps);
  const hasBudgetDivergence = maxCap > minCap * 1.45;

  // Floor-bound rule strictly enforced for N <= 4 and when divergence is high
  if (activeCaps.length <= 4 || hasBudgetDivergence) {
    const rawBandMin = Math.round((minCap * 0.85) / 10) * 10;
    const bandMin = Math.min(minCap, Math.max(50, rawBandMin));
    return {
      ruleApplied: "floor_bound",
      feasibleCapPerPerson: minCap,
      targetBandMin: bandMin,
      targetBandMax: minCap,
      hasBudgetDivergence,
      anonymizedGuidance: hasBudgetDivergence
        ? `Floor-Bound Rule active: group target anchored at ${currencySymbol}${formatNumber(minCap)}/pp so every traveler stays comfortable.`
        : `All travelers aligned within ${currencySymbol}${formatNumber(bandMin)}–${currencySymbol}${formatNumber(minCap)}/pp.`,
    };
  }

  const bandMin = Math.min(minCap, Math.round((minCap * 0.95) / 10) * 10);
  const bandMax = Math.max(bandMin, Math.round(((minCap + medianCap) / 2) / 10) * 10);
  return {
    ruleApplied: "median_band",
    feasibleCapPerPerson: minCap,
    targetBandMin: bandMin,
    targetBandMax: bandMax,
    hasBudgetDivergence: false,
    anonymizedGuidance: `Group target anchored at ${currencySymbol}${formatNumber(bandMin)}–${currencySymbol}${formatNumber(bandMax)}/pp (floor-protected).`,
  };
}

/**
 * Computes day-by-day availability overlap percentages across all active participants.
 */
export function computeDateOverlapHeatmap(
  participants: Pick<TripParticipant, "availability" | "leftAt">[]
): DateOverlapDay[] {
  const active = participants.filter((p) => !p.leftAt && p.availability.length > 0);
  if (active.length === 0) return [];

  const counts = new Map<string, number>();
  for (const participant of active) {
    const uniqueDates = new Set(participant.availability);
    for (const date of uniqueDates) {
      counts.set(date, (counts.get(date) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, availableCount]) => ({
      date,
      availableCount,
      totalActive: active.length,
      overlapPercent: Math.round((availableCount / active.length) * 100),
    }));
}

/**
 * Strips private budgets for all participants except the logged-in user (strict UI + query guardrail).
 */
export function maskRosterForViewer(
  participants: TripParticipant[],
  viewerUserId: string
): TripParticipant[] {
  return participants.map((p) => {
    if (p.userId === viewerUserId) {
      return { ...p, budgetVisibility: "self" };
    }
    const { budgetMaxPrivate: _hidden, ...rest } = p;
    return {
      ...rest,
      budgetMaxPrivate: undefined,
      budgetVisibility: "masked",
    };
  });
}

/**
 * Redacts potential 13-19 digit payment card PAN strings from receipt OCR or chat text.
 */
export function redactCardPanStrings(input: string): string {
  return input.replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED-CARD]");
}
