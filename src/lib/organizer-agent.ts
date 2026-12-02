import {
  DEFAULT_PRESET,
  parseBudgetMaxFromPrompt,
  TRIP_PRESETS,
  type TripPreset,
} from "./setup-presets";
import type { DestinationCandidate, TravelWindow } from "./types";

export type IntakeStep = "where" | "when" | "who" | "budget" | "ready";

export const INTAKE_STEP_ORDER: IntakeStep[] = ["where", "when", "who", "budget", "ready"];

export interface OrganizerDraft {
  initialPrompt: string;
  title: string;
  slug: string;
  windows: TravelWindow[];
  selectedDays: number[];
  destinations: DestinationCandidate[];
  allowWriteIns: boolean;
  groupSize: number;
  vibeTags: string[];
  budgetMin: number;
  budgetMax: number;
  currency: string;
}

export interface AgentTurn {
  id: string;
  role: "user" | "agent";
  text: string;
  stepWidget?: IntakeStep;
  turnLabel?: string;
}

export interface ExtractedSignals {
  preset?: TripPreset;
  customPlace?: string;
  groupSize?: number;
  budgetMax?: number;
  vibeTags: string[];
  hasDateMention: boolean;
}

const VIBE_KEYWORDS: Array<{ label: string; pattern: RegExp }> = [
  { label: "Beach & Coastal", pattern: /\b(beach|coast|coastal|sea|island|swim|water)\b/i },
  { label: "Food & Wine", pattern: /\b(food|foodie|wine|eat|tapas|pasta|dining|ramen)\b/i },
  { label: "Hiking & Nature", pattern: /\b(hik|trail|walk|mountain|nature|ski|alps|powder)\b/i },
  { label: "Culture & Cities", pattern: /\b(city|cities|museum|culture|history|temple|kyoto)\b/i },
  { label: "Relaxed Pace", pattern: /\b(relax|chill|slow|easy|spa|onsen|sunset)\b/i },
];

export function extractTripSignals(text: string): ExtractedSignals {
  const lower = text.toLowerCase();
  const preset = TRIP_PRESETS.find((p) => p.keywords.some((kw) => lower.includes(kw)));

  const groupMatch = text.match(/\b(\d{1,2})\s*(?:of us|friends|people|travelers|guests|adults|pax)\b/i);
  const parsedGroup = groupMatch ? Number(groupMatch[1]) : undefined;
  const groupSize =
    parsedGroup && parsedGroup >= 2 && parsedGroup <= 12 ? parsedGroup : undefined;

  const hasExplicitBudget = /(?:€|\$|£|eur|usd|gbp|under|budget|max)\s*[€$£]?\s*\d/i.test(text);
  const budgetMax = hasExplicitBudget ? parseBudgetMaxFromPrompt(text) : undefined;

  const hasDateMention =
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|spring|summer|autumn|fall|winter|week|days|nights)\b/i.test(
      text
    );

  const vibeTags = VIBE_KEYWORDS.filter((v) => v.pattern.test(text)).map((v) => v.label);

  const placeMatch = text.match(/\b(?:to|in|add|visit)\s+([\p{L}][\p{L}\s'-]{2,28})/iu);
  const rawPlace = placeMatch?.[1]?.trim().replace(/\b(in|for|with|under|around|on)\b.*$/i, "").trim();
  const customPlace =
    rawPlace && !/^(the|a|an|my|our|late|early|next|this|warm|good|budget)$/i.test(rawPlace)
      ? rawPlace
      : undefined;

  return { preset, customPlace, groupSize, budgetMax, vibeTags, hasDateMention };
}

export function createInitialDraft(
  prompt: string,
  currency = "EUR",
  slugSeed = Math.floor(100 + Math.random() * 900)
): OrganizerDraft {
  const signals = extractTripSignals(prompt);
  const preset = signals.preset ?? DEFAULT_PRESET;
  const budgetMax = signals.budgetMax ?? 1300;
  const budgetMin = Math.min(budgetMax, Math.max(150, Math.round((budgetMax * 0.78) / 50) * 50));

  const destinations = preset.buildDestinations(budgetMax);
  if (
    signals.customPlace &&
    !destinations.some((d) => d.name.toLowerCase().includes(signals.customPlace!.toLowerCase()))
  ) {
    destinations.unshift({
      id: `dest_prompt_${slugSeed}`,
      name: signals.customPlace,
      subRegion: "From your trip brief",
      highlightIcon: "sunny",
      highlightText: "Requested destination",
      summaryLine: "Added directly from your opening message",
      estimatedCostPerPerson: budgetMax,
      fitLabel: "Top Match",
      votes: 0,
      aiSuggested: false,
    });
  }

  return {
    initialPrompt: prompt,
    title: signals.customPlace && !signals.preset ? `${signals.customPlace} Group Trip` : preset.title,
    slug: `${preset.slugPrefix}-${slugSeed}`,
    windows: preset.windows.map((w) => ({ ...w })),
    selectedDays: [],
    destinations: destinations.slice(0, 4),
    allowWriteIns: true,
    groupSize: signals.groupSize ?? 5,
    vibeTags: signals.vibeTags.length > 0 ? signals.vibeTags : ["Beach & Coastal", "Food & Wine"],
    budgetMin,
    budgetMax,
    currency,
  };
}

export function getNextStep(current: IntakeStep): IntakeStep {
  const idx = INTAKE_STEP_ORDER.indexOf(current);
  if (idx < 0 || idx >= INTAKE_STEP_ORDER.length - 1) return "ready";
  return INTAKE_STEP_ORDER[idx + 1];
}

export function buildStepPromptText(step: IntakeStep, draft: OrganizerDraft): {
  turnLabel: string;
  text: string;
} {
  switch (step) {
    case "where":
      return {
        turnLabel: "Step 1 of 4 · Where",
        text: `Great start! First, let's nail down **where** you'd like to go. I've shortlisted ${draft.destinations.length} options below—keep, remove, or type any destination you want included for group voting.`,
      };
    case "when":
      return {
        turnLabel: "Step 2 of 4 · When",
        text: `Awesome destination lineup! Next, **when** works best? Tap candidate dates or toggle the travel windows below (or tell me your preferred dates in chat).`,
      };
    case "who":
      return {
        turnLabel: "Step 3 of 4 · Who & Vibe",
        text: `Dates noted! Now tell me **who's coming** and the group's vibe so I can calibrate the 60-second member quiz.`,
      };
    case "budget":
      return {
        turnLabel: "Step 4 of 4 · Budget Rule",
        text: `Got it — ${draft.groupSize} travelers (${draft.vibeTags.slice(0, 2).join(" & ") || "balanced pace"}). Last step: set your **Floor-Bound Budget** target so nobody gets priced out, then create the room.`,
      };
    case "ready":
      return {
        turnLabel: "Room Created · Share Link",
        text: `Your trip room **${draft.title}** is live! Share the link below with your ${draft.groupSize} travelers so everyone can vote in 60 seconds.`,
      };
  }
}

function makeCustomDestination(name: string, budgetMax: number, id: string): DestinationCandidate {
  return {
    id,
    name,
    subRegion: "Organizer pick",
    highlightIcon: "sunny",
    highlightText: "Added via chat",
    summaryLine: "Custom candidate for group voting",
    estimatedCostPerPerson: budgetMax,
    fitLabel: "Custom",
    votes: 0,
    aiSuggested: false,
  };
}

function applyPostReadyRefinement(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  now: number
): { nextDraft: OrganizerDraft; nextStep: IntakeStep; agentNote: string } {
  if (signals.budgetMax) {
    nextDraft.budgetMax = signals.budgetMax;
    nextDraft.budgetMin = Math.min(
      signals.budgetMax,
      Math.max(150, Math.round((signals.budgetMax * 0.78) / 50) * 50)
    );
    return {
      nextDraft,
      nextStep: "ready",
      agentNote: `Updated the Floor-Bound Budget target to €${nextDraft.budgetMin.toLocaleString("en-US")}–€${nextDraft.budgetMax.toLocaleString("en-US")}/pp and synced the room link.`,
    };
  }
  if (signals.customPlace) {
    nextDraft.destinations.push(
      makeCustomDestination(signals.customPlace, nextDraft.budgetMax, `dest_ref_${now}`)
    );
    return {
      nextDraft,
      nextStep: "ready",
      agentNote: `Added "${signals.customPlace}" to your room's destination voting cards and synced the invite link.`,
    };
  }
  if (signals.groupSize) {
    nextDraft.groupSize = signals.groupSize;
    return {
      nextDraft,
      nextStep: "ready",
      agentNote: `Updated expected group size to ${signals.groupSize} travelers and synced your room.`,
    };
  }
  return {
    nextDraft,
    nextStep: "ready",
    agentNote: `Updated your room and re-synced https://facie.to/join/${nextDraft.slug}.`,
  };
}

function applyWhereReply(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string,
  now: number
): OrganizerDraft {
  const place = signals.customPlace || (userText.trim().length <= 40 ? userText.trim() : undefined);
  const isConfirmOnly = place ? /^(looks good|next|ok|yes|confirm|continue|great)/i.test(place) : true;
  const alreadyPresent = place
    ? nextDraft.destinations.some((d) => d.name.toLowerCase() === place.toLowerCase())
    : true;
  if (place && !isConfirmOnly && !alreadyPresent) {
    nextDraft.destinations.push(
      makeCustomDestination(place, nextDraft.budgetMax, `dest_user_${now}`)
    );
  }
  return nextDraft;
}

function applyWhoReply(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string
): OrganizerDraft {
  const bareNum = userText.match(/\b(\d{1,2})\b/);
  const fallbackN = bareNum ? Number(bareNum[1]) : undefined;
  if (signals.groupSize) nextDraft.groupSize = signals.groupSize;
  else if (fallbackN && fallbackN >= 2 && fallbackN <= 12) nextDraft.groupSize = fallbackN;
  if (signals.vibeTags.length > 0) {
    nextDraft.vibeTags = Array.from(new Set([...nextDraft.vibeTags, ...signals.vibeTags]));
  }
  return nextDraft;
}

/**
 * Applies a natural-language user reply to the current step's draft state and returns
 * an updated draft + confirmation summary before advancing to the next step.
 */
export function applyUserStepReply(
  draft: OrganizerDraft,
  step: IntakeStep,
  userText: string,
  now = Date.now(),
  options?: { fromControl?: boolean }
): { nextDraft: OrganizerDraft; nextStep: IntakeStep; agentNote?: string } {
  if (options?.fromControl && step !== "ready") {
    return { nextDraft: draft, nextStep: getNextStep(step) };
  }

  const signals = extractTripSignals(userText);
  const nextDraft: OrganizerDraft = {
    ...draft,
    destinations: [...draft.destinations],
    windows: [...draft.windows],
    vibeTags: [...draft.vibeTags],
  };

  if (step === "where") {
    return { nextDraft: applyWhereReply(nextDraft, signals, userText, now), nextStep: "when" };
  }
  if (step === "when") {
    if (signals.preset) nextDraft.windows = signals.preset.windows.map((w) => ({ ...w }));
    return { nextDraft, nextStep: "who" };
  }
  if (step === "who") {
    return { nextDraft: applyWhoReply(nextDraft, signals, userText), nextStep: "budget" };
  }
  if (step === "budget") {
    const parsedMax = signals.budgetMax ?? parseBudgetMaxFromPrompt(userText);
    if (/\d/.test(userText) && parsedMax >= 150 && parsedMax <= 15000) {
      nextDraft.budgetMax = parsedMax;
      nextDraft.budgetMin = Math.min(
        parsedMax,
        Math.max(150, Math.round((parsedMax * 0.78) / 50) * 50)
      );
    }
    return { nextDraft, nextStep: "ready" };
  }
  return applyPostReadyRefinement(nextDraft, signals, now);
}
