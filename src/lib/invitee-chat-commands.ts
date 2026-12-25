import { formatInviteeDateSummary, getWindowYearMonth } from "./invitee-agent";
import {
  formatMonthLong,
  parseBudgetAdjustment,
  parseDayRange,
  parseDayShiftDelta,
  parseTargetMonthIndex,
} from "./organizer-chat-tools";
import { getWindowDaysInMonth } from "./organizer-agent";
import type { DestinationCandidate, TravelWindow } from "./types";

export type InviteeAgentCommand =
  | { type: "set_dates"; days: number[]; reply: string }
  | { type: "date_outside_poll"; reply: string }
  | { type: "set_budget"; budgetMax: number; reply: string }
  | { type: "set_vote"; destId: string; destName: string; choice: "love" | "pass"; reply: string };

function formatSym(currency: string): string {
  if (currency === "USD") return "$";
  if (currency === "GBP") return "£";
  return "€";
}

function tryParseWindowChoice(
  text: string,
  windows: TravelWindow[],
  refStart?: string
): InviteeAgentCommand | null {
  const match = text.match(/\bwindow\s*([1-9])\b/i);
  if (!match) return null;
  const idx = Number(match[1]) - 1;
  const target = windows[idx];
  if (!target) return null;
  const days = getWindowDaysInMonth(target, refStart);
  if (days.length === 0) return null;
  const summary = formatInviteeDateSummary(days, refStart);
  return {
    type: "set_dates",
    days,
    reply: `Selected ${target.label.replace(/^Window \d+:\s*/i, "")} (${summary}) on your calendar!`,
  };
}

function tryParseDateCommand(
  text: string,
  windows: TravelWindow[],
  currentDays: number[]
): InviteeAgentCommand | null {
  const refStart = windows[0]?.start;
  const windowChoice = tryParseWindowChoice(text, windows, refStart);
  if (windowChoice) return windowChoice;

  const { monthShort, daysInMonth } = getWindowYearMonth(refStart);
  const refMonthIdx = refStart ? Math.max(0, (Number(refStart.split("-")[1]) || 10) - 1) : 9;
  const targetMonthIdx = parseTargetMonthIndex(text, refMonthIdx);
  if (targetMonthIdx !== null && targetMonthIdx !== refMonthIdx) {
    const pollMonth = formatMonthLong(refStart || "2026-10-01");
    const windowSummary = windows
      .map((w) => w.label.replace(/^Window \d+:\s*/i, ""))
      .join(" or ");
    return {
      type: "date_outside_poll",
      reply: `This invite poll is currently locked to ${pollMonth} (${windowSummary || "organizer dates"}). You can pick any days in ${monthShort} on the calendar or ask the organizer to add another month.`,
    };
  }

  const shiftDelta = parseDayShiftDelta(text);
  if (shiftDelta !== null && currentDays.length > 0) {
    const sorted = [...currentDays].sort((a, b) => a - b);
    const nights = Math.max(0, sorted[sorted.length - 1] - sorted[0]);
    const start = Math.max(1, Math.min(daysInMonth - nights, sorted[0] + shiftDelta));
    const end = Math.min(daysInMonth, start + nights);
    const days = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    const summary = formatInviteeDateSummary(days, refStart);
    return {
      type: "set_dates",
      days,
      reply: `Updated your available dates to ${summary}!`,
    };
  }

  const range = parseDayRange(text, daysInMonth);
  if (range) {
    const days = Array.from({ length: range.end - range.start + 1 }, (_, i) => range.start + i);
    const summary = formatInviteeDateSummary(days, refStart);
    return {
      type: "set_dates",
      days,
      reply: `Updated your available dates to ${summary}!`,
    };
  }

  return null;
}

function matchesDestinationName(text: string, destName: string): boolean {
  const token = destName.split(",")[0].trim();
  if (!token) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "iu").test(text);
}

function tryParseVoteCommand(
  text: string,
  destinations: DestinationCandidate[]
): InviteeAgentCommand | null {
  const isPass = /\b(pass|skip|remove|dislike|no)\b/i.test(text);
  const isLove = /\b(love|vote|pick|choose|prefer|like|yes)\b/i.test(text);
  if (!isPass && !isLove) return null;

  const matched = destinations.find((d) => matchesDestinationName(text, d.name));
  if (!matched) return null;
  const choice: "love" | "pass" = isPass ? "pass" : "love";
  return {
    type: "set_vote",
    destId: matched.id,
    destName: matched.name,
    choice,
    reply:
      choice === "love"
        ? `Marked "${matched.name}" as Love it!`
        : `Marked "${matched.name}" as Pass.`,
  };
}

function tryParseBudgetCommand(
  text: string,
  currentBudget: number,
  currency: string
): InviteeAgentCommand | null {
  const looksLikeBudget =
    /\b(budget|max|cap|spend|cost|price|cheaper|higher|raise|lower|increase|decrease|under)\b/i.test(
      text
    ) || /[€$£]/.test(text);
  if (!looksLikeBudget) return null;
  const next = parseBudgetAdjustment(text, currentBudget);
  if (next === null) return null;
  const clamped = Math.min(3000, Math.max(400, next));
  const sym = formatSym(currency);
  return {
    type: "set_budget",
    budgetMax: clamped,
    reply: `Updated your private max budget to ${sym}${clamped.toLocaleString("en-US")}/pp (Self + AI only).`,
  };
}

const QUESTION_OR_INFO_START_RE =
  /^\s*(?:what|which|where|when|how|why|is|are|can|could|would|should|tell me|recommend|suggest|compare|explain|show me)\b/i;
const INFO_TOPIC_RE =
  /\b(?:weather|flights?|hotels?|warm(?:er|est)?|cold(?:er)?|rain|temperature|know about|pros and cons)\b/i;
const EXPLICIT_ACTION_START_RE =
  /^\s*(?:change|set|move|shift|pick|select|update|use|love|pass|vote|skip|remove|raise|lower|increase|decrease)\b/i;

function isQuestionOrInfoPrompt(text: string): boolean {
  if (/\?$/.test(text)) return true;
  if (EXPLICIT_ACTION_START_RE.test(text)) return false;
  return QUESTION_OR_INFO_START_RE.test(text) || INFO_TOPIC_RE.test(text);
}

/**
 * Parses direct date, private budget, and destination vote commands from the
 * invitee AI assistant input so changes apply immediately without sending
 * private budget values to an LLM or triggering unrelated warnings.
 */
export function parseInviteeAgentCommand(params: {
  text: string;
  windows: TravelWindow[];
  currentDays: number[];
  destinations: DestinationCandidate[];
  currentBudget: number;
  currency: string;
}): InviteeAgentCommand | null {
  const clean = params.text.trim();
  if (!clean || isQuestionOrInfoPrompt(clean)) return null;

  const dateCmd = tryParseDateCommand(clean, params.windows, params.currentDays);
  if (dateCmd) return dateCmd;

  const budgetCmd = tryParseBudgetCommand(clean, params.currentBudget, params.currency);
  if (budgetCmd) return budgetCmd;

  return tryParseVoteCommand(clean, params.destinations);
}
