import { computeBudgetConsensus, redactCardPanStrings } from "./consensus-math";
import type { TripRoom } from "./types";

const FACIE_MENTION_RE = /(?:^|\s)@facie\b/i;

export interface NaturalExpenseDraft {
  amount: number;
  currency: string;
  description: string;
}

const SYMBOL_TO_CURRENCY: Record<string, string> = {
  "€": "EUR",
  $: "USD",
  "£": "GBP",
};

const LOG_EXPENSE_VERB_RE = /\b(paid|spent|log|add|record|split|covered|bought)\b/i;

const QUESTION_OR_HYPOTHETICAL_RE =
  /\?|^(?:what|how|could|would|should|can you suggest|suggest|recommend|find)\b|\b(?:under|less than|more than|max|budget|would cost|estimate)\b/i;

const AMOUNT_TOKEN =
  "\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?";

const CURRENCY_AMOUNT_RE = new RegExp(
  `(?:([€$£])\\s*(${AMOUNT_TOKEN})|(${AMOUNT_TOKEN})\\s*(€|\\$|£|\\beur(?:os?)?\\b|\\busd\\b|\\bdollars?\\b|\\bgbp\\b|\\bpounds?\\b|\\bchf\\b))`,
  "i"
);

function parseFormattedAmount(raw: string): number {
  const trimmed = raw.trim();
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(trimmed)) {
    return Number(trimmed.replace(/,/g, ""));
  }
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(trimmed)) {
    return Number(trimmed.replace(/\./g, "").replace(",", "."));
  }
  return Number(trimmed.replace(",", "."));
}

/**
 * Returns true ONLY when the message explicitly mentions `@facie`.
 * Normal team chat messages stay human-to-human without AI interruptions.
 */
export function shouldTriggerCoOrganizer(message: string): boolean {
  return FACIE_MENTION_RE.test(message.trim());
}

/**
 * Strips leading/inline `@facie` mentions so the AI prompt or description stays clean.
 */
export function stripFacieMention(message: string): string {
  return message.replace(/(?:^|\s)@facie\b[:,]?\s*/gi, " ").trim();
}

function normalizeCurrencyCode(rawToken: string | undefined, fallback: string): string {
  if (!rawToken) return fallback;
  const token = rawToken.trim().toLowerCase();
  if (SYMBOL_TO_CURRENCY[token]) return SYMBOL_TO_CURRENCY[token];
  if (token.startsWith("eur")) return "EUR";
  if (token === "usd" || token.startsWith("dollar")) return "USD";
  if (token === "gbp" || token.startsWith("pound")) return "GBP";
  if (token === "chf") return "CHF";
  return fallback;
}

function extractExpenseDescription(cleanedBody: string, matchedAmountText: string): string {
  const withoutAmount = cleanedBody.replace(matchedAmountText, " ");
  const forMatch = withoutAmount.match(/\b(?:for|on)\s+([^.?!,]{2,60})/i);
  if (forMatch?.[1]) {
    return (
      forMatch[1]
        .replace(/\b(please|with everyone|equally|among us|between us)\b/gi, "")
        .trim() || "Group expense"
    );
  }
  const stripped = withoutAmount
    .replace(
      /\b(i|we|just|please|can you|could you|paid|pay|spent|log|add|record|split|covered|bought|bill|billed|cost|the|a|an|my|our|expense|spending|equally|with|everyone|for|on)\b/gi,
      " "
    )
    .replace(/[^a-zA-Z0-9\s&'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.slice(0, 60) || "Group expense";
}

/**
 * Detects natural-language expense logging intent inside an `@facie` mention
 * (e.g. `@facie I paid €90 for dinner`, `@facie split 120 euros for taxi`).
 * Returns a draft for interactive user confirmation — never mutates the ledger automatically.
 */
export function extractNaturalExpenseIntent(
  message: string,
  defaultCurrency = "EUR"
): NaturalExpenseDraft | null {
  if (!shouldTriggerCoOrganizer(message)) return null;
  const sanitized = redactCardPanStrings(stripFacieMention(message));
  if (!sanitized || QUESTION_OR_HYPOTHETICAL_RE.test(sanitized)) return null;
  if (!LOG_EXPENSE_VERB_RE.test(sanitized)) return null;

  const match = sanitized.match(CURRENCY_AMOUNT_RE);
  if (!match) return null;

  const amount = parseFormattedAmount(match[2] || match[3] || "");
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) return null;

  const currency = normalizeCurrencyCode(match[1] || match[4], defaultCurrency);
  const description = redactCardPanStrings(extractExpenseDescription(sanitized, match[0]));

  return {
    amount: Math.round(amount * 100) / 100,
    currency,
    description: description.charAt(0).toUpperCase() + description.slice(1),
  };
}

/**
 * Generates an anonymized, deterministic Co-Organizer reply for local/offline mode.
 * Strictly never exposes individual `budgetMaxPrivate` ceilings.
 */
export function buildLocalCoOrganizerReply(trip: TripRoom, prompt: string): string {
  const clean = redactCardPanStrings(stripFacieMention(prompt)).toLowerCase();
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

  if (/spend|spending|expense|total|split|calculate|owe|cost so far/.test(clean)) {
    const validExpenses = trip.expenses.filter((e) => e.status !== "disputed");
    const total = validExpenses.reduce((sum, e) => sum + e.amount, 0);
    const perPerson = active.length > 0 ? total / active.length : total;
    if (validExpenses.length === 0) {
      return `No shared expenses have been logged for ${trip.title} yet. Mention @facie with an amount (like "@facie I paid €90 for dinner") anytime to add one.`;
    }
    return `Total logged spending for ${trip.title} is ${trip.currency} ${total.toFixed(2)} across ${validExpenses.length} items — about ${trip.currency} ${perPerson.toFixed(2)} per person for ${active.length} travelers.`;
  }

  if (/dinner|food|restaurant|eat|lunch/.test(clean)) {
    return `For ${active.length} travelers in ${topDest}${dietaryNote}, aim for a shared €35–€50/pp local spot so total trip spend stays comfortably under your anonymized ${trip.currency} ${floorCap}/pp group budget.`;
  }

  if (/budget|price|cap/.test(clean)) {
    return `Your anonymized group budget target for ${trip.title} is ${trip.currency} ${floorCap}/pp across ${active.length} active travelers. Individual ceilings stay strictly encrypted.`;
  }

  if (/summary|summarize|consensus|status|poll|recap/.test(clean)) {
    const openPolls = trip.polls.filter((p) => p.status === "open");
    const pollNote =
      openPolls.length > 0
        ? ` Open vote: "${openPolls[0].title}".`
        : " No open polls right now.";
    return `Here's where ${trip.title} stands: ${topDest} leads for ${trip.dateRangeLabel} (${active.length}/${trip.expectedGroupSize} joined, group budget ≤ ${trip.currency} ${floorCap}/pp).${pollNote}`;
  }

  return `Happy to help with ${trip.title} (${topDest}, ${trip.dateRangeLabel}) within your ${trip.currency} ${floorCap}/pp group budget${dietaryNote}. Mention @facie anytime to plan, calculate spending, or split a cost.`;
}
