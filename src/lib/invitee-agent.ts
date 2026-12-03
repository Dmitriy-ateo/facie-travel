import type { DestinationCandidate, TripParticipant, TripRoom } from "./types";

export type InviteeStep = "dates" | "destinations" | "budget" | "vibe" | "auth" | "complete";

export const INVITEE_STEP_ORDER: InviteeStep[] = [
  "dates",
  "destinations",
  "budget",
  "vibe",
  "complete",
];

export interface InviteeDraft {
  guestName: string;
  guestEmail: string;
  guestCity: string;
  selectedDays: number[];
  localDestinations: DestinationCandidate[];
  votedDestIds: string[];
  customDestinations: string[];
  budgetMaxPrivate: number;
  selectedVibes: string[];
  customRestrictions: string[];
}

export interface InviteeTurn {
  id: string;
  role: "user" | "agent";
  text: string;
  stepWidget?: InviteeStep;
  turnLabel?: string;
}

export function getWindowYearMonth(startIso?: string): {
  prefix: string;
  monthShort: string;
  daysInMonth: number;
} {
  if (!startIso) return { prefix: "2026-10", monthShort: "Oct", daysInMonth: 31 };
  const [y, m] = startIso.split("-").map(Number);
  if (!y || !m) return { prefix: "2026-10", monthShort: "Oct", daysInMonth: 31 };
  const monthShort = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { prefix: `${y}-${String(m).padStart(2, "0")}`, monthShort, daysInMonth };
}

export function formatInviteeDateSummary(selectedDays: number[], startIso?: string): string {
  const { monthShort } = getWindowYearMonth(startIso);
  if (selectedDays.length === 0) return `${monthShort} flexible`;
  const minDay = Math.min(...selectedDays);
  const maxDay = Math.max(...selectedDays);
  return minDay === maxDay ? `${monthShort} ${minDay}` : `${monthShort} ${minDay}–${maxDay}`;
}

export function getNextInviteeStep(current: InviteeStep, isAuthenticated = true): InviteeStep {
  if (current === "vibe") return isAuthenticated ? "complete" : "auth";
  if (current === "auth") return "complete";
  const idx = INVITEE_STEP_ORDER.indexOf(current);
  if (idx < 0 || idx >= INVITEE_STEP_ORDER.length - 1) return "complete";
  return INVITEE_STEP_ORDER[idx + 1];
}

export function buildInviteeStepPrompt(
  step: InviteeStep,
  trip: TripRoom,
  draft: InviteeDraft
): { turnLabel: string; text: string } {
  const firstName = (draft.guestName.trim() || "Friend").split(/\s+/)[0];
  const hostFirst = trip.organizerName.split(/\s+/)[0];
  const tz = trip.candidateWindows[0]?.timezone || "CET";

  switch (step) {
    case "dates":
      return {
        turnLabel: `Step 1 of 4 · Dates (${tz})`,
        text: `Welcome, ${firstName}! ${hostFirst} proposed ${trip.candidateWindows.length} candidate travel windows. Tap the dates you can join below or tell me in chat.`,
      };
    case "destinations":
      return {
        turnLabel: "Step 2 of 4 · Places",
        text: `Dates logged! Next, upvote your favorite shortlisted destinations${trip.allowDestinationWriteIns ? " or add a wildcard suggestion" : ""}:`,
      };
    case "budget":
      return {
        turnLabel: "Step 3 of 4 · Private Budget",
        text: `Great picks! Now set your comfortable maximum budget for flights + stays. This stays 100% private (Self + AI only) and is never shown to friends.`,
      };
    case "vibe":
      return {
        turnLabel: "Step 4 of 4 · Vibe & Dietary",
        text: `Private cap vaulted! Last quick check: tap your travel vibe and any dietary preferences for group dining.`,
      };
    case "auth":
      return {
        turnLabel: "Verify Email · Join Room",
        text: `One last step, ${firstName}—verify your email with a quick 6-digit code below so I can lock in your votes and keep your private budget ceiling encrypted.`,
      };
    case "complete":
      return {
        turnLabel: "Joined · Consensus Updated",
        text: `You're all set, ${firstName}! Your preferences are synced with ${hostFirst} and the group while your budget cap stays strictly encrypted.`,
      };
  }
}

export function buildInviteeParticipant(draft: InviteeDraft, trip: TripRoom): TripParticipant {
  const cleanName = draft.guestName.trim() || "Guest Traveler";
  const initials = cleanName
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const { prefix } = getWindowYearMonth(trip.candidateWindows[0]?.start);

  return {
    userId: `user_${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "_") || "guest"}`,
    name: cleanName,
    initials: initials || "GU",
    email: draft.guestEmail.trim() || undefined,
    role: "member",
    roleBadge: "Confirmed Member",
    departureCity: draft.guestCity.trim() || undefined,
    timezone: trip.candidateWindows[0]?.timezone || "CET",
    depositPaid: 0,
    quizCompleted: true,
    selectedWindowIds: [trip.candidateWindows[0]?.id || "win_1"],
    availability: draft.selectedDays.map((d) => `${prefix}-${String(d).padStart(2, "0")}`),
    votedDestinationIds: draft.votedDestIds,
    travelVibe: draft.selectedVibes.filter((v) => v !== "Vegetarian"),
    dietaryTags: [
      ...draft.selectedVibes.filter((v) => v === "Vegetarian"),
      ...draft.customRestrictions,
    ],
    budgetMaxPrivate: draft.budgetMaxPrivate,
  };
}

function applyDestinationReply(
  nextDraft: InviteeDraft,
  userText: string,
  trip: TripRoom,
  now: number
): InviteeDraft {
  const lower = userText.toLowerCase();
  const matched = nextDraft.localDestinations.find((d) =>
    lower.includes(d.name.split(",")[0].toLowerCase())
  );
  if (matched) {
    if (!nextDraft.votedDestIds.includes(matched.id)) {
      nextDraft.votedDestIds.push(matched.id);
    }
    return nextDraft;
  }

  const addMatch = userText.match(/(?:add|suggest|prefer|vote)\s+([\p{L}][\p{L}\s'-]{2,28})/iu);
  const place = addMatch?.[1]?.trim();
  if (place && trip.allowDestinationWriteIns) {
    const newId = `dest_wildcard_${now}`;
    nextDraft.localDestinations.push({
      id: newId,
      name: place,
      subRegion: "Your Wildcard Pick",
      highlightIcon: "sunny",
      highlightText: "Added during 60s quiz",
      summaryLine: `Suggested by ${nextDraft.guestName.trim() || "Guest"}`,
      // CRITICAL PRIVACY GUARDRAIL: never stamp budgetMaxPrivate onto destination cards
      estimatedCostPerPerson: trip.budgetRule.targetRangeMax,
      fitLabel: "Wildcard",
      votes: 0,
      aiSuggested: false,
    });
    nextDraft.votedDestIds.push(newId);
    nextDraft.customDestinations.push(place);
  }
  return nextDraft;
}

function parsePrivateBudgetAmount(userText: string, requireKeyword: boolean): number | null {
  const pattern = requireKeyword
    ? /(?:€|\$|£|(?:budget|max)(?:\s+to)?\s*[€$£]?)\s*(\d{1,2}[,\s]\d{3}|\d{3,5})/i
    : /[€$£]?\s*(\d{1,2}[,\s]\d{3}|\d{3,5})/;
  const match = userText.match(pattern);
  if (!match) return null;
  const numeric = Number(match[1].replace(/[,\s]/g, ""));
  if (!Number.isFinite(numeric)) return null;
  return Math.min(3000, Math.max(400, numeric));
}

function applyVibeAndDietaryReply(nextDraft: InviteeDraft, userText: string): InviteeDraft {
  if (/vegetarian|vegan/i.test(userText) && !nextDraft.selectedVibes.includes("Vegetarian")) {
    nextDraft.selectedVibes.push("Vegetarian");
  }
  if (/gluten/i.test(userText) && !nextDraft.customRestrictions.includes("Gluten-free")) {
    nextDraft.customRestrictions.push("Gluten-free");
  }
  return nextDraft;
}

export function applyInviteeStepReply(
  draft: InviteeDraft,
  step: InviteeStep,
  userText: string,
  trip: TripRoom,
  now = Date.now(),
  options?: { fromControl?: boolean; isAuthenticated?: boolean }
): { nextDraft: InviteeDraft; nextStep: InviteeStep; agentNote?: string; budgetUpdated?: boolean } {
  const isAuthed = options?.isAuthenticated ?? true;
  if (step === "auth") {
    return { nextDraft: draft, nextStep: "auth" };
  }
  if (options?.fromControl && step !== "complete") {
    return { nextDraft: draft, nextStep: getNextInviteeStep(step, isAuthed) };
  }

  const nextDraft: InviteeDraft = {
    ...draft,
    selectedDays: [...draft.selectedDays],
    localDestinations: [...draft.localDestinations],
    votedDestIds: [...draft.votedDestIds],
    customDestinations: [...draft.customDestinations],
    selectedVibes: [...draft.selectedVibes],
    customRestrictions: [...draft.customRestrictions],
  };

  if (step === "dates") {
    const rangeMatch = userText.match(/\b(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})\b/i);
    if (rangeMatch) {
      const { daysInMonth } = getWindowYearMonth(trip.candidateWindows[0]?.start);
      const start = Math.max(1, Math.min(daysInMonth, Number(rangeMatch[1])));
      const end = Math.max(start, Math.min(daysInMonth, Number(rangeMatch[2])));
      nextDraft.selectedDays = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    }
    return { nextDraft, nextStep: "destinations" };
  }

  if (step === "destinations") {
    return {
      nextDraft: applyDestinationReply(nextDraft, userText, trip, now),
      nextStep: "budget",
    };
  }

  if (step === "budget") {
    const parsedBudget = parsePrivateBudgetAmount(userText, false);
    if (parsedBudget !== null) {
      nextDraft.budgetMaxPrivate = parsedBudget;
    }
    return { nextDraft, nextStep: "vibe", budgetUpdated: parsedBudget !== null };
  }

  if (step === "vibe") {
    return {
      nextDraft: applyVibeAndDietaryReply(nextDraft, userText),
      nextStep: isAuthed ? "complete" : "auth",
    };
  }

  const refinedBudget = parsePrivateBudgetAmount(userText, true);
  if (refinedBudget !== null) {
    nextDraft.budgetMaxPrivate = refinedBudget;
    return {
      nextDraft,
      nextStep: "complete",
      budgetUpdated: true,
      agentNote:
        "Encrypted budget ceiling updated (100% private to you & Facie AI) and group consensus recalculated.",
    };
  }

  return {
    nextDraft,
    nextStep: "complete",
    agentNote: "Updated your private onboarding preferences and re-synced group consensus!",
  };
}

const PLACEHOLDER_HOST_NAMES = new Set(["trip organizer", "your friend", "organizer", ""]);

export function formatHostDisplayName(rawName: string): string {
  const clean = rawName.trim();
  if (PLACEHOLDER_HOST_NAMES.has(clean.toLowerCase())) {
    return "Your friend";
  }
  return clean;
}

export function formatHostFirstName(rawName: string): string {
  const display = formatHostDisplayName(rawName);
  return display === "Your friend" ? display : display.split(" ")[0];
}
