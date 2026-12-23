import {
  DEFAULT_PRESET,
  parseBudgetMaxFromPrompt,
  TRIP_PRESETS,
  type TripPreset,
} from "./setup-presets";
import {
  applyRangeToPrimaryWindow,
  formatIsoDate,
  formatMonthLong,
  formatMonthShort,
  parseBudgetAdjustment,
  parseDayRange,
  parseDayShiftDelta,
  parseDestinationsToAdd,
  parseDestinationToggleIntent,
  parseExplicitYear,
  parseGroupSizeDelta,
  parseTargetMonthIndex,
  STEP_HELP_HINTS,
} from "./organizer-chat-tools";
import { buildShortInviteUrl, generateShortCode } from "./short-code";
import type { DestinationCandidate, TravelWindow } from "./types";

export type IntakeStep = "where" | "when" | "who" | "budget" | "auth" | "ready";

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

export const CANONICAL_VIBE_IDS = [
  "Beach & Coastal",
  "Food & Wine",
  "Hiking & Nature",
  "Culture & Cities",
  "Relaxed Pace",
  "Nightlife & Bars",
] as const;

export type CanonicalVibeId = (typeof CANONICAL_VIBE_IDS)[number];

const VIBE_KEYWORDS: Array<{ label: CanonicalVibeId; pattern: RegExp }> = [
  { label: "Beach & Coastal", pattern: /\b(beach|coast|coastal|sea|island|swim|water|sun|warm)\b/i },
  { label: "Food & Wine", pattern: /\b(food|foodie|wine|eat|tapas|pasta|dining|ramen|culinary|market)\b/i },
  { label: "Hiking & Nature", pattern: /\b(hik|trail|walk|mountain|nature|ski|alps|powder|outdoor)\b/i },
  { label: "Culture & Cities", pattern: /\b(city|cities|museum|culture|cultural|history|historic|temple|kyoto|old town|art)\b/i },
  { label: "Relaxed Pace", pattern: /\b(relax|relaxation|chill|slow|easy|spa|onsen|sunset|calm|laid)\b/i },
  { label: "Nightlife & Bars", pattern: /\b(nightlife|bar|bars|club|rooftop|cocktail|party)\b/i },
];

/**
 * Maps free-form AI or user vibe strings (e.g. "Warm Beach", "Relaxation",
 * "Budget-friendly") strictly onto the 6 canonical `VIBE_OPTIONS` IDs so the
 * checked card state, `N selected` counter, and summary copy never drift.
 */
export function normalizeVibeTags(rawTags: readonly string[]): string[] {
  const result = new Set<string>();
  const canonicalSet = new Set<string>(CANONICAL_VIBE_IDS);
  for (const raw of rawTags) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (canonicalSet.has(trimmed)) {
      result.add(trimmed);
      continue;
    }
    for (const entry of VIBE_KEYWORDS) {
      if (entry.pattern.test(trimmed)) result.add(entry.label);
    }
  }
  return Array.from(result);
}

export function extractTripSignals(text: string): ExtractedSignals {
  const lower = text.toLowerCase();
  const preset = TRIP_PRESETS.find((p) => p.keywords.some((kw) => lower.includes(kw)));

  const groupMatch = text.match(
    /\b(\d{1,2})\s*(?:of us|friends|people|travelers|guests|adults|members|pax)\b/i
  );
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

  const placeMatch = text.match(
    /\b(?:go to|travel to|fly to|head to|visit|add|to|in)\s+([\p{L}][\p{L}\s'-]{2,28})/iu
  );
  const rawPlace = placeMatch?.[1]
    ?.trim()
    .replace(/^(?:go|travel|fly|head)\s+to\s+/i, "")
    .replace(/\b(?:after|before|from|during|in|for|with|under|around|on)\b.*$/i, "")
    .replace(/[.,!?]+$/g, "")
    .trim();
  const customPlace =
    rawPlace && !/^(the|a|an|my|our|late|early|next|this|warm|good|budget|go|travel|fly)$/i.test(rawPlace)
      ? rawPlace
      : undefined;

  return { preset, customPlace, groupSize, budgetMax, vibeTags, hasDateMention };
}

export function getWindowDaysInMonth(win: TravelWindow, refStartIso?: string): number[] {
  const ref = refStartIso || win.start;
  const [ry, rm] = ref.split("-").map(Number);
  const [sy, sm, sd] = win.start.split("-").map(Number);
  const [ey, em, ed] = win.end.split("-").map(Number);
  if (!ry || !rm || !sy || !sm || !sd || !ey || !em || !ed) return [];

  const daysInMonth = new Date(Date.UTC(ry, rm, 0)).getUTCDate();
  const winStart = Date.UTC(sy, sm - 1, sd);
  const winEnd = Date.UTC(ey, em - 1, ed);
  const monthStart = Date.UTC(ry, rm - 1, 1);
  const monthEnd = Date.UTC(ry, rm - 1, daysInMonth);
  if (winEnd < monthStart || winStart > monthEnd) return [];

  const startDay = sy === ry && sm === rm ? sd : 1;
  const endDay = ey === ry && em === rm ? ed : daysInMonth;
  return Array.from({ length: Math.max(0, endDay - startDay + 1) }, (_, i) => startDay + i);
}

export function getSelectedDaysFromWindows(windows: TravelWindow[]): number[] {
  const refStart = windows[0]?.start;
  const daySet = new Set<number>();
  for (const win of windows) {
    if (!win.locked) continue;
    for (const d of getWindowDaysInMonth(win, refStart)) {
      daySet.add(d);
    }
  }
  return Array.from(daySet).sort((a, b) => a - b);
}

function syncWindowLocksFromDays(windows: TravelWindow[], selectedDays: number[]): TravelWindow[] {
  const refStart = windows[0]?.start;
  return windows.map((win) => {
    const winDays = getWindowDaysInMonth(win, refStart);
    return {
      ...win,
      locked: winDays.length > 0 && winDays.every((d) => selectedDays.includes(d)),
    };
  });
}

export function toggleOrganizerDay(draft: OrganizerDraft, day: number): OrganizerDraft {
  const nextDays = draft.selectedDays.includes(day)
    ? draft.selectedDays.filter((x) => x !== day)
    : [...draft.selectedDays, day].sort((a, b) => a - b);
  return {
    ...draft,
    selectedDays: nextDays,
    windows: syncWindowLocksFromDays(draft.windows, nextDays),
  };
}

export function toggleOrganizerWindow(draft: OrganizerDraft, windowId: string): OrganizerDraft {
  const nextWindows = draft.windows.map((w) =>
    w.id === windowId ? { ...w, locked: !w.locked } : w
  );
  return {
    ...draft,
    windows: nextWindows,
    selectedDays: getSelectedDaysFromWindows(nextWindows),
  };
}

export function formatOrganizerDateConfirmation(
  windows: TravelWindow[],
  selectedDays: number[]
): string {
  const lockedWindows = windows.filter((w) => w.locked);
  const lockedUnion = getSelectedDaysFromWindows(windows);
  const matchesLocked =
    lockedWindows.length > 0 &&
    selectedDays.length === lockedUnion.length &&
    selectedDays.every((d, i) => d === lockedUnion[i]);

  if (matchesLocked) {
    return lockedWindows
      .map((w) => w.label.replace(/^Window \d+:\s*/i, ""))
      .join(" + ");
  }

  const sorted = [...new Set(selectedDays)].sort((a, b) => a - b);
  if (sorted.length === 0) {
    return windows.map((w) => w.label.replace(/^Window \d+:\s*/i, "")).join(" or ");
  }

  const refStart = windows[0]?.start || "2026-10-01";
  const [y, m] = refStart.split("-").map(Number);
  const monthShort =
    y && m
      ? new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(
          new Date(Date.UTC(y, m - 1, 1))
        )
      : "Oct";

  const ranges: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push(start === prev ? `${monthShort} ${start}` : `${monthShort} ${start}–${prev}`);
      start = cur;
      prev = cur;
    }
  }
  const isSingleContiguous = ranges.length === 1 && sorted.length >= 2;
  if (isSingleContiguous) {
    const nights = sorted.length - 1;
    return `${ranges[0]} (${nights} ${nights === 1 ? "night" : "nights"})`;
  }
  return `${ranges.join(", ")} (${sorted.length} ${sorted.length === 1 ? "day" : "days"})`;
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

  const windows = preset.windows.map((w) => ({ ...w }));

  return {
    initialPrompt: prompt,
    title: signals.customPlace && !signals.preset ? `${signals.customPlace} Group Trip` : preset.title,
    slug: generateShortCode(),
    windows,
    selectedDays: getSelectedDaysFromWindows(windows),
    destinations: destinations.slice(0, 4),
    allowWriteIns: true,
    groupSize: signals.groupSize ?? 5,
    vibeTags: signals.vibeTags.length > 0 ? signals.vibeTags : ["Beach & Coastal", "Food & Wine"],
    budgetMin,
    budgetMax,
    currency,
  };
}

export function getNextStep(current: IntakeStep, isAuthenticated = true): IntakeStep {
  if (current === "budget") return isAuthenticated ? "ready" : "auth";
  if (current === "auth") return "ready";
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
        turnLabel: "Step 4 of 4 · Budget",
        text: `Got it — ${draft.groupSize} travelers (${draft.vibeTags.slice(0, 2).join(" & ") || "balanced pace"}). Last step: pick the max comfortable budget per person. Nobody sees your max, and the group never overspends.`,
      };
    case "auth":
      return {
        turnLabel: "Verify Email · Create Room",
        text: `Almost there! Verify your email with a quick 6-digit code below so I can create **${draft.title}** and generate your shareable invite link.`,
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

const POST_READY_FALLBACK_PREFIX = "Updated your room and re-synced ";

export function isPostReadyFallbackNote(note: string | undefined): boolean {
  return typeof note === "string" && note.startsWith(POST_READY_FALLBACK_PREFIX);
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
      agentNote: `Updated the group budget cap to ≤ €${nextDraft.budgetMax.toLocaleString("en-US")}/pp and synced the room link.`,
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
    agentNote: `${POST_READY_FALLBACK_PREFIX}${buildShortInviteUrl(nextDraft.slug)}.`,
  };
}

function shiftWindowsToMonth(
  windows: TravelWindow[],
  targetMonthIndex: number,
  explicitYear: number | null
): TravelWindow[] {
  const refStart = windows[0]?.start || "2026-10-01";
  const [refY, refM] = refStart.split("-").map(Number);
  const currentYear = refY || 2026;
  const currentMonthIdx = (refM || 10) - 1;
  const isEarlierInYear = targetMonthIndex < currentMonthIdx;
  const wouldBePast = Date.UTC(currentYear, targetMonthIndex + 1, 0) < Date.now();
  const targetYear = explicitYear ?? (isEarlierInYear && wouldBePast ? currentYear + 1 : currentYear);
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const shortMonth = formatMonthShort(targetYear, targetMonthIndex);

  return windows.map((win, idx) => {
    const [sy, sm, sdRaw] = win.start.split("-").map(Number);
    const [ey, em, edRaw] = win.end.split("-").map(Number);
    const computedNights =
      sy && sm && sdRaw && ey && em && edRaw
        ? Math.round((Date.UTC(ey, em - 1, edRaw) - Date.UTC(sy, sm - 1, sdRaw)) / 86_400_000)
        : 7;
    const nights = Math.max(1, Math.min(21, computedNights));
    const startDay = Math.max(1, Math.min(daysInTargetMonth - nights, sdRaw || 10));
    const endDay = Math.min(daysInTargetMonth, startDay + nights);
    const actualNights = Math.max(1, endDay - startDay);
    return {
      ...win,
      start: formatIsoDate(targetYear, targetMonthIndex, startDay),
      end: formatIsoDate(targetYear, targetMonthIndex, endDay),
      label: `Window ${idx + 1}: ${shortMonth} ${startDay}–${endDay} (${actualNights} ${actualNights === 1 ? "night" : "nights"})`,
    };
  });
}

function applyWhereReply(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string,
  now: number
): { nextDraft: OrganizerDraft; agentNote: string } {
  if (/\b(?:no|disable|turn off|disallow)\s+write[\s-]?ins?\b/i.test(userText)) {
    nextDraft.allowWriteIns = false;
    return { nextDraft, agentNote: "Disabled friend write-ins — click Confirm destinations when ready." };
  }
  if (/\b(?:allow|enable|turn on)\s+write[\s-]?ins?\b/i.test(userText)) {
    nextDraft.allowWriteIns = true;
    return { nextDraft, agentNote: "Enabled friend write-ins — click Confirm destinations when ready." };
  }
  const toggle = parseDestinationToggleIntent(userText);
  if (toggle?.action === "remove") {
    const match = nextDraft.destinations.find((d) =>
      d.name.toLowerCase().includes(toggle.target.toLowerCase())
    );
    if (match) {
      if (nextDraft.destinations.length <= 1) {
        return {
          nextDraft,
          agentNote: "Keep at least 1 destination — add another before removing this one.",
        };
      }
      nextDraft.destinations = nextDraft.destinations.filter((d) => d.id !== match.id);
      return { nextDraft, agentNote: `Removed "${match.name}" — click Confirm destinations when ready.` };
    }
  }
  const isQuestionOrAdvice =
    /\?$/.test(userText.trim()) ||
    (/^\s*(?:recommend|suggest|give me|show me|what|which|where|how|why|compare|tell me|any)\b/i.test(
      userText
    ) &&
      !/^\s*(?:add|include|remove|drop|delete|skip|restore|allow|disable|enable)\b/i.test(
        userText
      ));
  if (isQuestionOrAdvice) {
    return { nextDraft, agentNote: STEP_HELP_HINTS.where };
  }
  const multiAdds = parseDestinationsToAdd(userText);
  const candidates =
    multiAdds.length > 0
      ? multiAdds
      : signals.customPlace
        ? [signals.customPlace]
        : userText.trim().length <= 36 && !/\?$/.test(userText.trim())
          ? [userText.trim()]
          : [];
  const added: string[] = [];
  for (const place of candidates) {
    const exists = nextDraft.destinations.some((d) => d.name.toLowerCase() === place.toLowerCase());
    if (!exists) {
      nextDraft.destinations.push(
        makeCustomDestination(place, nextDraft.budgetMax, `dest_user_${now}_${added.length}`)
      );
      added.push(place);
    }
  }
  if (added.length > 0) {
    return {
      nextDraft,
      agentNote: `Added ${added.map((p) => `"${p}"`).join(" & ")} — click Confirm destinations when ready.`,
    };
  }
  return { nextDraft, agentNote: STEP_HELP_HINTS.where };
}

function applyWhoReply(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string
): { nextDraft: OrganizerDraft; agentNote: string } {
  const changes: string[] = [];
  const delta = parseGroupSizeDelta(userText);
  const bareNum = userText.match(/\b(\d{1,2})\b/);
  const targetSize =
    signals.groupSize ??
    (delta !== null ? nextDraft.groupSize + delta : bareNum ? Number(bareNum[1]) : null);
  if (targetSize !== null && targetSize >= 2 && targetSize <= 12 && targetSize !== nextDraft.groupSize) {
    nextDraft.groupSize = targetSize;
    changes.push(`${targetSize} travelers`);
  }
  const removeVibeMatch = userText.match(/\b(?:remove|drop|no|without|skip)\s+(.+)/i);
  if (removeVibeMatch) {
    const toRemove = normalizeVibeTags([removeVibeMatch[1]]);
    if (toRemove.length > 0) {
      const before = nextDraft.vibeTags.length;
      nextDraft.vibeTags = nextDraft.vibeTags.filter((v) => !toRemove.includes(v));
      if (nextDraft.vibeTags.length < before) changes.push(`removed ${toRemove.join(", ")}`);
    }
  } else if (signals.vibeTags.length > 0) {
    const merged = normalizeVibeTags([...nextDraft.vibeTags, ...signals.vibeTags]);
    if (merged.length !== nextDraft.vibeTags.length) changes.push(`added ${signals.vibeTags.join(", ")}`);
    nextDraft.vibeTags = merged;
  }
  return {
    nextDraft,
    agentNote:
      changes.length > 0
        ? `Updated to ${changes.join(" · ")} — click Confirm crew & vibe when ready.`
        : STEP_HELP_HINTS.who,
  };
}

function resolveActiveCalendarMonth(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string
): { activeYear: number; activeMonthIdx: number; daysInMonth: number; monthChanged: boolean } {
  const refStart = nextDraft.windows[0]?.start || "2026-10-01";
  const [refY, refM] = refStart.split("-").map(Number);
  const currentYear = refY || 2026;
  const currentMonthIdx = (refM || 10) - 1;
  const explicitYear = parseExplicitYear(userText);
  const targetMonthIdx = parseTargetMonthIndex(userText, currentMonthIdx);
  let monthChanged = false;
  if (
    (targetMonthIdx !== null && targetMonthIdx !== currentMonthIdx) ||
    (explicitYear !== null && explicitYear !== currentYear)
  ) {
    nextDraft.windows = shiftWindowsToMonth(
      nextDraft.windows,
      targetMonthIdx ?? currentMonthIdx,
      explicitYear
    );
    nextDraft.selectedDays = getSelectedDaysFromWindows(nextDraft.windows);
    monthChanged = true;
  } else if (signals.preset && targetMonthIdx === null) {
    nextDraft.windows = signals.preset.windows.map((w) => ({ ...w }));
    nextDraft.selectedDays = getSelectedDaysFromWindows(nextDraft.windows);
    monthChanged = true;
  }
  const [outY, outM] = (nextDraft.windows[0]?.start || refStart).split("-").map(Number);
  const activeYear = outY || currentYear;
  const activeMonthIdx = (outM || currentMonthIdx + 1) - 1;
  const daysInMonth = new Date(Date.UTC(activeYear, activeMonthIdx + 1, 0)).getUTCDate();
  return { activeYear, activeMonthIdx, daysInMonth, monthChanged };
}

function applyWhenReply(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string
): { nextDraft: OrganizerDraft; agentNote: string } {
  const { activeYear, activeMonthIdx, daysInMonth, monthChanged } = resolveActiveCalendarMonth(
    nextDraft,
    signals,
    userText
  );
  const shiftDelta = parseDayShiftDelta(userText);
  if (shiftDelta !== null && nextDraft.selectedDays.length > 0) {
    const start = Math.max(1, Math.min(daysInMonth, nextDraft.selectedDays[0] + shiftDelta));
    const nights = Math.max(
      1,
      nextDraft.selectedDays[nextDraft.selectedDays.length - 1] - nextDraft.selectedDays[0]
    );
    const end = Math.min(daysInMonth, start + nights);
    nextDraft.windows = applyRangeToPrimaryWindow(nextDraft.windows, activeYear, activeMonthIdx, {
      start,
      end,
    });
    nextDraft.selectedDays = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    return {
      nextDraft,
      agentNote: `Shifted dates to ${formatOrganizerDateConfirmation(nextDraft.windows, nextDraft.selectedDays)} — click Confirm dates when ready.`,
    };
  }
  const range = parseDayRange(userText, daysInMonth);
  if (range) {
    nextDraft.windows = applyRangeToPrimaryWindow(nextDraft.windows, activeYear, activeMonthIdx, range);
    nextDraft.selectedDays = Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i);
    return {
      nextDraft,
      agentNote: `Updated dates to ${formatOrganizerDateConfirmation(nextDraft.windows, nextDraft.selectedDays)} — click Confirm dates when ready.`,
    };
  }
  return {
    nextDraft,
    agentNote: monthChanged
      ? `Moved dates to ${formatMonthLong(nextDraft.windows[0]?.start || "2026-10-01")} — click Confirm dates when ready.`
      : STEP_HELP_HINTS.when,
  };
}

function applyBudgetReply(
  nextDraft: OrganizerDraft,
  signals: ExtractedSignals,
  userText: string
): { nextDraft: OrganizerDraft; agentNote: string } {
  const adjustedMax = signals.budgetMax ?? parseBudgetAdjustment(userText, nextDraft.budgetMax);
  if (adjustedMax !== null) {
    nextDraft.budgetMax = adjustedMax;
    nextDraft.budgetMin = Math.min(
      adjustedMax,
      Math.max(150, Math.round((adjustedMax * 0.78) / 50) * 50)
    );
    return {
      nextDraft,
      agentNote: `Updated max budget to ≤ €${adjustedMax.toLocaleString("en-US")}/pp — click Create Trip Room when ready.`,
    };
  }
  return { nextDraft, agentNote: STEP_HELP_HINTS.budget };
}

/**
 * Applies a natural-language user reply to the current step's draft state.
 * Chat NEVER advances past a step — only clicking the step's Confirm button
 * (`fromControl: true`) moves forward, so users always see and verify AI edits.
 */
export function applyUserStepReply(
  draft: OrganizerDraft,
  step: IntakeStep,
  userText: string,
  now = Date.now(),
  options?: { fromControl?: boolean; isAuthenticated?: boolean }
): { nextDraft: OrganizerDraft; nextStep: IntakeStep; agentNote?: string } {
  const isAuthed = options?.isAuthenticated ?? true;
  if (step === "auth") return { nextDraft: draft, nextStep: "auth" };
  if (options?.fromControl && step !== "ready") {
    return { nextDraft: draft, nextStep: getNextStep(step, isAuthed) };
  }
  const signals = extractTripSignals(userText);
  const nextDraft: OrganizerDraft = {
    ...draft,
    destinations: [...draft.destinations],
    windows: [...draft.windows],
    selectedDays: [...draft.selectedDays],
    vibeTags: [...draft.vibeTags],
  };
  if (step === "where") return { ...applyWhereReply(nextDraft, signals, userText, now), nextStep: "where" };
  if (step === "when") return { ...applyWhenReply(nextDraft, signals, userText), nextStep: "when" };
  if (step === "who") return { ...applyWhoReply(nextDraft, signals, userText), nextStep: "who" };
  if (step === "budget") return { ...applyBudgetReply(nextDraft, signals, userText), nextStep: "budget" };
  return applyPostReadyRefinement(nextDraft, signals, now);
}
