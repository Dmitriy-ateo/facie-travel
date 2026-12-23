import { parseBudgetMaxFromPrompt } from "./setup-presets";
import type { TravelWindow } from "./types";

const MONTH_PATTERNS: Array<{ monthIndex: number; pattern: RegExp }> = [
  { monthIndex: 0, pattern: /\b(jan|january)\b/i },
  { monthIndex: 1, pattern: /\b(feb|february)\b/i },
  { monthIndex: 2, pattern: /\b(mar|march)\b/i },
  { monthIndex: 3, pattern: /\b(apr|april)\b/i },
  { monthIndex: 4, pattern: /(?:(?:\bin|\bto|\bfor|\bof|\bduring|\bmove to|\bshift to)\s+may\b|\bMay\b)/ },
  { monthIndex: 5, pattern: /\b(jun|june)\b/i },
  { monthIndex: 6, pattern: /\b(jul|july)\b/i },
  { monthIndex: 7, pattern: /\b(aug|august)\b/i },
  { monthIndex: 8, pattern: /\b(sep|sept|september)\b/i },
  { monthIndex: 9, pattern: /\b(oct|october)\b/i },
  { monthIndex: 10, pattern: /\b(nov|november)\b/i },
  { monthIndex: 11, pattern: /\b(dec|december)\b/i },
];

export function formatIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatMonthShort(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, monthIndex, 1))
  );
}

export function formatMonthLong(isoDate: string): string {
  const [y, m] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y || 2026, (m || 1) - 1, 1)));
}

export function parseTargetMonthIndex(userText: string, currentMonthIndex: number): number | null {
  for (const entry of MONTH_PATTERNS) {
    if (entry.pattern.test(userText)) return entry.monthIndex;
  }
  if (/\bnext month\b/i.test(userText)) return (currentMonthIndex + 1) % 12;
  if (/\b(?:prev|previous|last) month\b/i.test(userText)) return (currentMonthIndex + 11) % 12;
  return null;
}

export function parseExplicitYear(userText: string): number | null {
  const match = userText.match(/\b(202[6-9]|203[0-5])\b/);
  return match ? Number(match[1]) : null;
}

export interface ParsedDayRange {
  start: number;
  end: number;
}

/**
 * Extracts natural-language day ranges in the current month:
 * - "from 8 till 14", "8 until 14", "8 through 14", "8-14", "8 to 14", "Nov 8–14"
 * - "5 days starting 10", "4 nights from 12"
 * - "first week", "mid month", "late / end of month"
 */
export function parseDayRange(userText: string, daysInMonth: number): ParsedDayRange | null {
  const clamp = (n: number) => Math.max(1, Math.min(daysInMonth, n));

  const between = userText.match(
    /\b(?:from\s+)?(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|–|—|to|till|until|through|thru)\s*(\d{1,2})(?:st|nd|rd|th)?\b/i
  );
  if (between) {
    const a = clamp(Number(between[1]));
    const b = clamp(Number(between[2]));
    return { start: Math.min(a, b), end: Math.max(a, b) };
  }

  const durationStart = userText.match(
    /\b(\d{1,2})\s*(nights?|days?)\s*(?:starting|from|beginning|on)\s*(?:[a-z]+\s+)?(\d{1,2})(?:st|nd|rd|th)?\b/i
  );
  if (durationStart) {
    const qty = Number(durationStart[1]);
    const isNights = /^night/i.test(durationStart[2]);
    const start = clamp(Number(durationStart[3]));
    const nights = Math.max(1, isNights ? qty : qty - 1);
    return { start, end: clamp(start + nights) };
  }

  if (/\b(first week|early)\b/i.test(userText)) return { start: 2, end: clamp(9) };
  if (/\b(second week|mid|middle)\b/i.test(userText)) return { start: 10, end: clamp(17) };
  if (/\b(third week)\b/i.test(userText)) return { start: 15, end: clamp(22) };
  if (/\b(last week|late|end of)\b/i.test(userText)) {
    return { start: Math.max(1, daysInMonth - 8), end: daysInMonth - 1 };
  }

  return null;
}

/**
 * Parses relative day shifts like "shift 2 days later", "move 3 days earlier", "+2 days", "-1 day".
 */
export function parseDayShiftDelta(userText: string): number | null {
  const rel = userText.match(/\b(\d{1,2})\s*days?\s*(later|forward|after|earlier|back|before)\b/i);
  if (rel) {
    const n = Number(rel[1]);
    return /^(later|forward|after)/i.test(rel[2]) ? n : -n;
  }
  const signed = userText.match(/(?:^|\s)([+-]\d{1,2})\s*days?\b/i);
  return signed ? Number(signed[1]) : null;
}

/**
 * Updates Window 1 to exactly match a user-specified date range so the calendar
 * highlight and the window toggle pill stay 100% synchronized.
 */
export function applyRangeToPrimaryWindow(
  windows: TravelWindow[],
  year: number,
  monthIndex: number,
  range: ParsedDayRange
): TravelWindow[] {
  const shortMonth = formatMonthShort(year, monthIndex);
  const nights = Math.max(1, range.end - range.start);
  const label = `Window 1: ${shortMonth} ${range.start}–${range.end} (${nights} ${nights === 1 ? "night" : "nights"})`;
  const start = formatIsoDate(year, monthIndex, range.start);
  const end = formatIsoDate(year, monthIndex, range.end);

  if (windows.length === 0) {
    return [{ id: "win_1", label, start, end, timezone: "UTC", locked: true }];
  }
  return windows.map((win, idx) =>
    idx === 0 ? { ...win, start, end, label, locked: true } : { ...win, locked: false }
  );
}

/**
 * Extracts destination remove/restore intents (e.g. "remove Hammamet", "drop Tunisia").
 */
export function parseDestinationToggleIntent(userText: string): {
  action: "remove" | "restore";
  target: string;
} | null {
  const removeMatch = userText.match(
    /\b(?:remove|drop|skip|exclude|delete|without|no)\s+([\p{L}][\p{L}\s'-]{2,28})/iu
  );
  if (removeMatch) {
    return { action: "remove", target: removeMatch[1].trim().replace(/[.,!?]+$/g, "") };
  }
  const restoreMatch = userText.match(
    /\b(?:restore|bring back|re-add|keep again)\s+([\p{L}][\p{L}\s'-]{2,28})/iu
  );
  if (restoreMatch) {
    return { action: "restore", target: restoreMatch[1].trim().replace(/[.,!?]+$/g, "") };
  }
  return null;
}

/**
 * Extracts one or more destinations to add from phrases like "Add Porto and Lisbon".
 */
export function parseDestinationsToAdd(userText: string): string[] {
  const match = userText.match(/\b(?:add|include|also|try)\s+(.+)/i);
  if (!match) return [];
  return match[1]
    .replace(/[.,!?]+$/g, "")
    .split(/\s*(?:,|&|\band\b)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 36)
    .filter((s) => !/^(friends?|people|travelers?|days?|nights?|more|less)$/i.test(s));
}

/**
 * Parses relative group-size changes ("add 2 more", "one less", "+1 friend", "-2").
 */
export function parseGroupSizeDelta(userText: string): number | null {
  const addMatch = userText.match(/\b(?:add|\+)\s*(\d{1,2})\b/i);
  if (addMatch) return Number(addMatch[1]);
  const subMatch = userText.match(/\b(?:remove|drop|minus|-)\s*(\d{1,2})\b/i);
  if (subMatch) return -Number(subMatch[1]);
  if (/\b(?:one|1)\s+(?:more|extra)\b/i.test(userText)) return 1;
  if (/\b(?:one|1)\s+(?:less|fewer)\b/i.test(userText)) return -1;
  return null;
}

/**
 * Parses budget updates including exact amounts ("1.2k", "under 1000") and
 * relative tweaks ("raise by 200", "lower by 150", "cheaper").
 */
export function parseBudgetAdjustment(userText: string, currentMax: number): number | null {
  const relMatch = userText.match(
    /\b(raise|increase|bump|up|lower|reduce|drop|decrease|down)\s*(?:it\s*)?(?:by\s*)?[€$£]?\s*(\d{2,4})\b/i
  );
  if (relMatch) {
    const delta = Number(relMatch[2]);
    const isUp = /^(raise|increase|bump|up)/i.test(relMatch[1]);
    return Math.max(400, Math.min(3000, currentMax + (isUp ? delta : -delta)));
  }
  const signed = userText.match(/(?:^|\s)([+-])\s*[€$£]?\s*(\d{2,4})\b/);
  if (signed) {
    const delta = Number(signed[2]);
    return Math.max(400, Math.min(3000, currentMax + (signed[1] === "+" ? delta : -delta)));
  }
  if (/\bcheaper|tighter|less expensive\b/i.test(userText)) {
    return Math.max(400, currentMax - 150);
  }
  if (/\bmore flexible|higher|more luxury\b/i.test(userText)) {
    return Math.min(3000, currentMax + 200);
  }
  if (/\d/.test(userText)) {
    const parsed = parseBudgetMaxFromPrompt(userText);
    if (parsed >= 150 && parsed <= 15000) return parsed;
  }
  return null;
}

export const STEP_HELP_HINTS: Record<"where" | "when" | "who" | "budget", string> = {
  where:
    "Try e.g. \"Add Porto and Valencia\", \"Remove Hammamet\", or click Confirm destinations when ready.",
  when:
    "Try e.g. \"from 8 till 14\", \"Move to Nov\", \"5 nights starting 10\", or \"shift 2 days later\" — then click Confirm dates.",
  who:
    "Try e.g. \"7 friends\", \"add 2 more\", \"add nightlife\", or \"remove hiking\" — then click Confirm crew & vibe.",
  budget:
    "Try e.g. \"under €1,100\", \"raise by 200\", or \"cheaper\" — then click Create Trip Room.",
};

const STEP_HELP_HINT_SET = new Set<string>(Object.values(STEP_HELP_HINTS));

export function isStepHelpHint(note: string | undefined): boolean {
  return typeof note === "string" && STEP_HELP_HINT_SET.has(note);
}
