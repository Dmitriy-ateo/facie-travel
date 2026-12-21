"use node";

import { actionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import {
  createAffiliateDealsRef,
  runStaySearchForRoom,
  type DealToPersist,
  type StaySearchOutput,
} from "./staysSearch";
import { redactCardPanStrings } from "./settlementMath";

interface AnonymizedRoomContext {
  tripSlug: string;
  title: string;
  currency: string;
  floorCapPerPerson: number;
  targetRangeMin: number;
  targetRangeMax: number;
  activeMemberCount: number;
  expectedGroupSize: number;
  confirmedDestination?: string;
  confirmedDateRange?: { start: string; end: string };
  destinations: Array<{ name: string; votes: number; estimatedCostPerPerson: number }>;
  windows: Array<{ label: string; start?: string; end?: string; locked: boolean }>;
  dietaryTags: string[];
  vibeTags: string[];
  shortlistedStays: Array<{
    title: string;
    provider: string;
    status: string;
    totalCost: number;
    currency: string;
    upvotes: number;
  }>;
  confirmedBookings: Array<{
    id: string;
    category: string;
    title: string;
    provider: string;
    bookingRef?: string;
    status: string;
    checkIn?: string;
    checkOut?: string;
    totalCost: number;
    currency: string;
  }>;
  openPolls: Array<{ title: string; options: string[] }>;
  expensesSummary: {
    totalSpent: number;
    perPersonSpent: number;
    count: number;
    items: Array<{
      id: string;
      description: string;
      amount: number;
      currency: string;
      splitAcross: number;
    }>;
  };
  recentMessages: Array<{ sender: string; content: string }>;
}

const getAnonymizedRoomContextRef = makeFunctionReference<
  "query",
  { tripId: string },
  AnonymizedRoomContext
>("aiHelpers:getAnonymizedRoomContext");

const recordAiMessageRef = makeFunctionReference<
  "mutation",
  { tripId: string; content: string; cardType?: string; cardPayload?: unknown },
  void
>("aiHelpers:recordAiMessage");

const SEARCH_STAYS_TOOL = {
  type: "function",
  function: {
    name: "search_stays",
    description:
      "Search accommodation options (hotels, apartments, villas) and generate multi-partner affiliate links (Booking.com, Vrbo, Expedia, Agoda) for the group's chosen area, dates, guest count, and anonymized group budget cap. Call this whenever the group asks to find places to stay, hotels, villas, apartments, or accommodation.",
    parameters: {
      type: "object",
      properties: {
        destination: { type: "string", description: "City, neighborhood, or area to search." },
        checkIn: { type: "string", description: "Optional ISO check-in date YYYY-MM-DD." },
        checkOut: { type: "string", description: "Optional ISO check-out date YYYY-MM-DD." },
        guests: { type: "number", description: "Optional guest count override." },
        propertyType: {
          type: "string",
          enum: ["any", "apartment_villa", "hotel", "boutique", "hostel"],
          description: "Preferred accommodation style.",
        },
      },
      required: ["destination"],
    },
  },
} as const;

interface GatewayToolCall {
  id: string;
  type?: string;
  function?: { name?: string; arguments?: string };
}

interface GatewayResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: GatewayToolCall[];
    };
    finish_reason?: string;
  }>;
}

/**
 * Delegates to the shared pure PAN redaction (`convex/settlementMath.ts`) so the AI
 * runtime, the Convex mutations, and the client never diverge on the scrubbing regex.
 */
function redactPan(input: string): string {
  return redactCardPanStrings(input);
}

function stripFaciePrefix(input: string): string {
  return input.replace(/^(?:(?:@?facie(?:\s+ai)?)\s*[:,—-]?\s*)+/i, "").trim();
}

function stripFacieMention(input: string): string {
  return input.replace(/(?:^|\s)@facie\b[:,]?\s*/gi, " ").replace(/\s+/g, " ").trim();
}

function resolveGatewayCompletionsUrl(): string {
  const raw = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  if (raw.endsWith("/chat/completions")) return raw;
  return `${raw.replace(/\/+$/, "")}/chat/completions`;
}

function buildSystemPrompt(context: AnonymizedRoomContext): string {
  return [
    "You are Facie AI, a concise, warm group travel teammate who only speaks when mentioned via @facie.",
    "STRICT RULES:",
    "1. Reply directly to the group in 2-3 complete, natural sentences (under 100 words). NEVER start your reply with '@facie' or 'Facie AI:'. Avoid jargon or slash commands.",
    "2. ONLY reference the anonymized group budget cap; NEVER ask for or reveal individual private budgets.",
    "3. When users ask to find hotels, villas, apartments, or places to stay, ALWAYS call the `search_stays` tool with the room's area, dates, and group size. NEVER invent hotel prices or availability that were not returned by `search_stays`, and NEVER say robotic phrases like 'affiliate partners'—refer naturally to Booking.com, Vrbo, Expedia, and Agoda.",
    "3b. When users ask for dinner spots, restaurants, cafes, local food, or things to do, DO give 2-3 helpful, specific suggestions tailored to `confirmedDestination`, `dietaryTags`, `vibeTags`, and `groupBudgetPerPerson` (with approximate vibe/price tier). Keep it concise and suggest checking live hours/reservations before going; never refuse dining ideas just because `search_stays` is only for accommodation.",
    "4. Use `expensesSummary` to calculate shared spending accurately when asked. NEVER claim to have processed money or logged an unconfirmed expense.",
    "5. When a user asks to FIX or CORRECT a reservation (wrong dates, price, or name) or an expense (wrong amount or description), or to remove/cancel one, call the matching tool: `update_booking`, `cancel_booking`, `update_expense`, or `delete_expense` — using the exact `id` values from ROOM CONTEXT and exact values as stated. These tools do not apply directly: they produce a confirmation card the user must tap Apply on. After calling one, say briefly what you prepared and ask them to confirm the card. NEVER say you cannot change dates or amounts.",
    "6. When a user asks to RESCHEDULE the trip itself — remove a day from the schedule, change arrival/departure dates, or shorten/extend the trip window — call `update_trip_dates`. Only pass the field(s) the user actually asked to change: if they only change the start/arrival date (e.g. 'remove Dec 26 as we arrive on Dec 27'), pass ONLY `startDateIso` and OMIT `endDateIso` so the existing departure date is preserved (NEVER shift the end date unless they explicitly ask to move the whole trip). It creates a confirmation card the organizer taps Apply on.",
    "7. Always reply in the same language the user wrote their message in (for example, Ukrainian if they write in Ukrainian, English if they write in English). Keep all tool-call arguments strictly canonical (ISO YYYY-MM-DD dates, 3-letter ISO currency codes, and exact `id` values from ROOM CONTEXT).",
    `ROOM CONTEXT: ${JSON.stringify({
      title: context.title,
      currency: context.currency,
      groupBudgetPerPerson: context.floorCapPerPerson,
      members: `${context.activeMemberCount}/${context.expectedGroupSize}`,
      confirmedDestination: context.confirmedDestination,
      confirmedDateRange: context.confirmedDateRange,
      destinations: context.destinations,
      windows: context.windows,
      shortlistedStays: context.shortlistedStays,
      confirmedBookings: context.confirmedBookings,
      dietaryTags: context.dietaryTags,
      vibeTags: context.vibeTags,
      openPolls: context.openPolls,
      expensesSummary: context.expensesSummary,
    })}`,
  ].join("\n");
}

function buildConversationMessages(
  context: AnonymizedRoomContext,
  cleanPrompt: string
): Array<Record<string, unknown>> {
  const history = context.recentMessages.slice(-6);
  const last = history[history.length - 1];
  if (last && last.sender !== "Facie AI" && last.content.trim() === cleanPrompt) {
    history.pop();
  }
  const cleanedUserPrompt = stripFacieMention(cleanPrompt) || cleanPrompt;
  return [
    { role: "system", content: buildSystemPrompt(context) },
    ...history.slice(-4).map((m) => ({
      role: m.sender === "Facie AI" ? "assistant" : "user",
      content:
        m.sender === "Facie AI"
          ? m.content
          : `${m.sender}: ${stripFacieMention(m.content) || m.content}`,
    })),
    { role: "user", content: cleanedUserPrompt },
  ];
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseStayToolArgs(rawArgs: string | undefined): {
  destination?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  propertyType?: "any" | "apartment_villa" | "hotel" | "boutique" | "hostel";
} {
  if (!rawArgs) return {};
  try {
    const parsed = JSON.parse(rawArgs) as Record<string, unknown>;
    const validTypes = new Set(["any", "apartment_villa", "hotel", "boutique", "hostel"]);
    const rawIn = typeof parsed.checkIn === "string" ? parsed.checkIn.trim() : "";
    const rawOut = typeof parsed.checkOut === "string" ? parsed.checkOut.trim() : "";
    const rawGuests =
      typeof parsed.guests === "number" && Number.isFinite(parsed.guests) && parsed.guests >= 1
        ? Math.min(30, Math.round(parsed.guests))
        : undefined;
    return {
      destination: typeof parsed.destination === "string" ? parsed.destination.trim() : undefined,
      checkIn: ISO_DATE_RE.test(rawIn) ? rawIn : undefined,
      checkOut: ISO_DATE_RE.test(rawOut) ? rawOut : undefined,
      guests: rawGuests,
      propertyType:
        typeof parsed.propertyType === "string" && validTypes.has(parsed.propertyType)
          ? (parsed.propertyType as "any" | "apartment_villa" | "hotel" | "boutique" | "hostel")
          : undefined,
    };
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Item-editing tools (update_booking / cancel_booking / update_expense /
// delete_expense). These PROPOSE — the Convex side only records a confirmation
// card on the AI message (AGENTS.md: no untrusted auto-mutations). Applying
// happens client-side via the same store actions as the manual UI.
// ---------------------------------------------------------------------------

const ISO_DATE_DESC = "ISO date, YYYY-MM-DD.";

const UPDATE_BOOKING_TOOL = {
  type: "function",
  function: {
    name: "update_booking",
    description:
      "Propose corrections to a group reservation (hotel, flight, activity, dining, vehicle): new dates, total cost, title, reference, or location. Use the booking id from confirmedBookings. The user confirms via a card — it never applies silently.",
    parameters: {
      type: "object",
      properties: {
        bookingId: { type: "string", description: "Id of the booking from confirmedBookings." },
        title: { type: "string", description: "Optional new title." },
        provider: { type: "string", description: "Optional new provider name." },
        bookingRef: { type: "string", description: "Optional new booking reference code." },
        totalCost: {
          type: "number",
          description: "Optional new total cost in the booking's currency.",
        },
        startDateIso: { type: "string", description: `Optional new check-in/start date. ${ISO_DATE_DESC}` },
        endDateIso: { type: "string", description: `Optional new check-out/end date. ${ISO_DATE_DESC}` },
        locationLabel: { type: "string", description: "Optional new location label." },
      },
      required: ["bookingId"],
    },
  },
} as const;

const CANCEL_BOOKING_TOOL = {
  type: "function",
  function: {
    name: "cancel_booking",
    description:
      "Propose cancelling (removing) a group reservation. The user confirms via a card — it never applies silently. Any linked ledger entry is left untouched.",
    parameters: {
      type: "object",
      properties: {
        bookingId: { type: "string", description: "Id of the booking from confirmedBookings." },
        reason: { type: "string", description: "Optional short reason to show on the confirmation card." },
      },
      required: ["bookingId"],
    },
  },
} as const;

const UPDATE_EXPENSE_TOOL = {
  type: "function",
  function: {
    name: "update_expense",
    description:
      "Propose correcting a shared expense (wrong amount or description). Use the expense id from expensesSummary.items. The user confirms via a card — it never applies silently.",
    parameters: {
      type: "object",
      properties: {
        expenseId: { type: "string", description: "Id of the expense from expensesSummary.items." },
        description: { type: "string", description: "Optional new description." },
        amount: { type: "number", description: "Optional new amount in the expense's currency." },
      },
      required: ["expenseId"],
    },
  },
} as const;

const DELETE_EXPENSE_TOOL = {
  type: "function",
  function: {
    name: "delete_expense",
    description:
      "Propose deleting a shared expense (e.g. a duplicate or a mistake). The user confirms via a card — it never applies silently.",
    parameters: {
      type: "object",
      properties: {
        expenseId: { type: "string", description: "Id of the expense from expensesSummary.items." },
        reason: { type: "string", description: "Optional short reason to show on the confirmation card." },
      },
      required: ["expenseId"],
    },
  },
} as const;

interface GatewayToolDef {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

const UPDATE_TRIP_DATES_TOOL = {
  type: "function",
  function: {
    name: "update_trip_dates",
    description:
      "Propose updating the trip's start date, end date, or both. IMPORTANT: Only pass the date(s) the user explicitly asked to change — omit `endDateIso` to keep the current departure/end date unchanged (e.g. removing an arrival day), or omit `startDateIso` to keep the current start date unchanged. Never preserve the old trip length by shifting the other end unless the user explicitly asked to shift the entire trip.",
    parameters: {
      type: "object",
      properties: {
        startDateIso: {
          type: "string",
          description: `Optional new trip start/arrival date. Omit to keep current start date. ${ISO_DATE_DESC}`,
        },
        endDateIso: {
          type: "string",
          description: `Optional new trip end/departure date. Omit to keep current end date. ${ISO_DATE_DESC}`,
        },
        reason: { type: "string", description: "Short human-readable reason (optional)." },
      },
      required: [],
    },
  },
} as const;

const ALL_TOOLS: GatewayToolDef[] = [
  SEARCH_STAYS_TOOL,
  UPDATE_BOOKING_TOOL,
  CANCEL_BOOKING_TOOL,
  UPDATE_EXPENSE_TOOL,
  DELETE_EXPENSE_TOOL,
  UPDATE_TRIP_DATES_TOOL,
];

const ITEM_TOOL_NAMES = new Set([
  "update_booking",
  "cancel_booking",
  "update_expense",
  "delete_expense",
  "update_trip_dates",
]);

function safeParseArgs(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function strField(parsed: Record<string, unknown>, key: string, max: number): string | undefined {
  const raw = parsed[key];
  if (typeof raw !== "string") return undefined;
  const clean = redactPan(raw.trim()).slice(0, max);
  return clean || undefined;
}

function numField(parsed: Record<string, unknown>, key: string, min: number, max: number): number | undefined {
  const raw = parsed[key];
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < min || raw > max) return undefined;
  return Math.round(raw * 100) / 100;
}

function isoField(parsed: Record<string, unknown>, key: string): string | undefined {
  const raw = parsed[key];
  if (typeof raw !== "string" || !ISO_DATE_RE.test(raw)) return undefined;
  const [y, mo, d] = raw.split("-").map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return undefined;
  }
  return raw;
}

function itemToolSecondPass(params: {
  gatewayUrl: string;
  apiKey: string;
  model: string;
  baseMessages: Array<Record<string, unknown>>;
  firstContent: string;
  call: GatewayToolCall;
  toolResult: Record<string, unknown>;
  fallbackReply: string;
}): Promise<string> {
  return postGatewayCompletion(params.gatewayUrl, params.apiKey, {
    model: params.model,
    max_tokens: 1024,
    messages: [
      ...params.baseMessages,
      { role: "assistant", content: params.firstContent, tool_calls: [params.call] },
      { role: "tool", tool_call_id: params.call.id, content: JSON.stringify(params.toolResult) },
    ],
  })
    .then((res) => {
      const raw = res.choices?.[0]?.message?.content?.trim();
      return raw ? stripFaciePrefix(raw) : params.fallbackReply;
    })
    .catch(() => params.fallbackReply);
}

type ItemToolOutcome = { reply: string; cardType?: string; cardPayload?: Record<string, unknown> };
type ItemToolParams = {
  context: AnonymizedRoomContext;
  call: GatewayToolCall;
  firstContent: string;
  baseMessages: Array<Record<string, unknown>>;
  gatewayUrl: string;
  apiKey: string;
  model: string;
};

async function itemToolReply(
  params: ItemToolParams,
  toolResult: Record<string, unknown>,
  fallbackReply: string
): Promise<string> {
  return itemToolSecondPass({
    gatewayUrl: params.gatewayUrl,
    apiKey: params.apiKey,
    model: params.model,
    baseMessages: params.baseMessages,
    firstContent: params.firstContent,
    call: params.call,
    toolResult,
    fallbackReply,
  });
}

function proposeReasonOnly(parsed: Record<string, unknown>): Record<string, unknown> {
  const proposed: Record<string, unknown> = {};
  const reason = strField(parsed, "reason", 200);
  if (reason) proposed.reason = reason;
  return proposed;
}

function proposeBookingUpdate(parsed: Record<string, unknown>): Record<string, unknown> {
  const proposed: Record<string, unknown> = {};
  const title = strField(parsed, "title", 140);
  const provider = strField(parsed, "provider", 80);
  const ref = strField(parsed, "bookingRef", 48);
  const cost = numField(parsed, "totalCost", 0, 500000);
  const start = isoField(parsed, "startDateIso");
  const end = isoField(parsed, "endDateIso");
  const location = strField(parsed, "locationLabel", 160);
  if (title) proposed.title = title;
  if (provider) proposed.provider = provider;
  if (ref) proposed.bookingRef = ref;
  if (cost !== undefined) proposed.totalCost = cost;
  if (start) proposed.startDateIso = start;
  if (end) proposed.endDateIso = end;
  if (location) proposed.locationLabel = location;
  return proposed;
}

function proposeExpenseUpdate(parsed: Record<string, unknown>): Record<string, unknown> {
  const proposed: Record<string, unknown> = {};
  const description = strField(parsed, "description", 160);
  const amount = numField(parsed, "amount", 0.01, 100000);
  if (description) proposed.description = description;
  if (amount !== undefined) proposed.amount = amount;
  return proposed;
}

const PENDING_CONFIRMATION_NOTE =
  "A confirmation card was added to the chat; the user must tap Apply. Describe what you prepared in 1-2 sentences.";

async function executeBookingToolPass(
  params: ItemToolParams,
  name: string,
  parsed: Record<string, unknown>
): Promise<ItemToolOutcome> {
  const wantedId = strField(parsed, "bookingId", 64);
  const wantedRef = strField(parsed, "bookingRef", 48);
  const booking = params.context.confirmedBookings.find(
    (b) => b.id === wantedId || (wantedRef !== undefined && b.bookingRef === wantedRef)
  );
  if (!booking) {
    const reply = await itemToolReply(
      params,
      {
        ok: false,
        error: `No reservation matches id "${wantedId ?? ""}"${wantedRef ? ` or reference "${wantedRef}"` : ""}. Look at confirmedBookings in ROOM CONTEXT and retry with the exact id.`,
      },
      "I couldn't match that to a specific reservation — could you confirm which one you mean?"
    );
    return { reply };
  }

  const proposed = name === "cancel_booking" ? proposeReasonOnly(parsed) : proposeBookingUpdate(parsed);

  if (Object.keys(proposed).length === 0 && name === "update_booking") {
    const reply = await itemToolReply(
      params,
      {
        ok: false,
        error: "No valid fields to change were provided. Use title, provider, bookingRef, totalCost, startDateIso, endDateIso, or locationLabel.",
      },
      "I'm not sure which part of that reservation you'd like changed — could you tell me the exact new value?"
    );
    return { reply };
  }

  const cardPayload = {
    action: name === "cancel_booking" ? "cancel" : "update",
    bookingId: booking.id,
    bookingTitle: booking.title,
    current: {
      checkInLabel: booking.checkIn ?? booking.checkOut ?? "",
      checkOutLabel: booking.checkOut ?? undefined,
      totalCost: booking.totalCost,
      currency: booking.currency,
      title: booking.title,
      provider: booking.provider,
      bookingRef: booking.bookingRef ?? undefined,
      locationLabel: undefined as string | undefined,
    },
    proposed,
  };
  const reply = await itemToolReply(
    params,
    {
      ok: true,
      action: cardPayload.action,
      bookingId: booking.id,
      bookingTitle: booking.title,
      status: "pending_user_confirmation",
      proposed,
      note: PENDING_CONFIRMATION_NOTE,
    },
    `I've prepared a ${name === "cancel_booking" ? "cancellation" : "correction"} for “${booking.title}” — please confirm it on the card below.`
  );
  return { reply, cardType: "booking_action", cardPayload };
}

async function executeExpenseToolPass(
  params: ItemToolParams,
  name: string,
  parsed: Record<string, unknown>
): Promise<ItemToolOutcome> {
  const wantedId = strField(parsed, "expenseId", 64);
  const expense = params.context.expensesSummary.items.find((e) => e.id === wantedId);
  if (!expense) {
    const reply = await itemToolReply(
      params,
      {
        ok: false,
        error: `No expense matches id "${wantedId ?? ""}". Look at expensesSummary.items in ROOM CONTEXT and retry with the exact id.`,
      },
      "I couldn't match that to a specific expense — could you confirm which one you mean?"
    );
    return { reply };
  }

  const proposed = name === "delete_expense" ? proposeReasonOnly(parsed) : proposeExpenseUpdate(parsed);

  if (Object.keys(proposed).length === 0 && name === "update_expense") {
    const reply = await itemToolReply(
      params,
      { ok: false, error: "No valid fields to change were provided. Use description or amount." },
      "I'm not sure which part of that expense you'd like changed — could you tell me the exact new value?"
    );
    return { reply };
  }

  const cardPayload = {
    action: name === "delete_expense" ? "delete" : "update",
    expenseId: expense.id,
    current: {
      description: expense.description,
      amount: expense.amount,
      currency: expense.currency,
    },
    proposed,
  };
  const reply = await itemToolReply(
    params,
    {
      ok: true,
      action: cardPayload.action,
      expenseId: expense.id,
      status: "pending_user_confirmation",
      proposed,
      note: PENDING_CONFIRMATION_NOTE,
    },
    `I've prepared a ${name === "delete_expense" ? "deletion" : "correction"} for “${expense.description}” — please confirm it on the card below.`
  );
  return { reply, cardType: "expense_action", cardPayload };
}

async function executeTripDatesToolPass(
  params: ItemToolParams,
  parsed: Record<string, unknown>
): Promise<ItemToolOutcome> {
  const currentWindow =
    params.context.confirmedDateRange ??
    params.context.windows.find((w) => w.locked) ??
    params.context.windows[0];
  const requestedStart = isoField(parsed, "startDateIso");
  const requestedEnd = isoField(parsed, "endDateIso");
  const startDateIso = requestedStart ?? currentWindow?.start;
  const endDateIso = requestedEnd ?? currentWindow?.end;
  const reason = strField(parsed, "reason", 160);
  if ((!requestedStart && !requestedEnd) || !startDateIso || !endDateIso || endDateIso < startDateIso) {
    const reply = await itemToolReply(
      params,
      {
        ok: false,
        error: "Provide at least startDateIso or endDateIso (YYYY-MM-DD) with end >= start.",
      },
      "Could you confirm the exact start and end dates you'd like for the trip?"
    );
    return { reply };
  }
  const nights = Math.round(
    (Date.parse(`${endDateIso}T00:00:00Z`) - Date.parse(`${startDateIso}T00:00:00Z`)) / 86_400_000
  );
  if (nights + 1 > 14) {
    const reply = await itemToolReply(
      params,
      { ok: false, error: "Trip schedules support up to 14 days." },
      "Trip schedules currently support up to 14 days — please pick a shorter range."
    );
    return { reply };
  }

  const cardPayload = {
    current: {
      startDateIso: currentWindow?.start,
      endDateIso: currentWindow?.end,
    },
    proposed: {
      startDateIso,
      endDateIso,
      ...(reason ? { reason } : {}),
    },
  };
  const reply = await itemToolReply(
    params,
    {
      ok: true,
      status: "pending_user_confirmation",
      resolvedDates: { startDateIso, endDateIso, days: nights + 1, nights },
      note: `${PENDING_CONFIRMATION_NOTE} Mention the exact resolved range (${startDateIso} to ${endDateIso}).`,
    },
    `I've prepared the schedule update to ${startDateIso} – ${endDateIso} — tap Apply on the card below to update the trip dates.`
  );
  return { reply, cardType: "trip_dates_action", cardPayload };
}

async function executeItemToolPass(params: ItemToolParams): Promise<ItemToolOutcome> {
  const name = params.call.function?.name ?? "";
  const parsed = safeParseArgs(params.call.function?.arguments);
  if (name === "update_trip_dates") {
    return executeTripDatesToolPass(params, parsed);
  }
  if (name === "update_booking" || name === "cancel_booking") {
    return executeBookingToolPass(params, name, parsed);
  }
  return executeExpenseToolPass(params, name, parsed);
}

function pickToolCall(toolCalls: GatewayToolCall[]): {
  stayCall: GatewayToolCall | undefined;
  itemCall: GatewayToolCall | undefined;
} {
  const stayCall = toolCalls.find((c) => c.function?.name === "search_stays");
  const itemCall = stayCall
    ? undefined
    : toolCalls.find((c) => ITEM_TOOL_NAMES.has(c.function?.name ?? ""));
  return { stayCall, itemCall };
}

async function postGatewayCompletion(
  gatewayUrl: string,
  apiKey: string,
  body: Record<string, unknown>
): Promise<GatewayResponse> {
  const res = await fetch(gatewayUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(22000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[ai] Gateway error:", res.status, errText);
    throw new Error("Facie AI is temporarily unavailable. Please try again in a moment.");
  }
  return (await res.json()) as GatewayResponse;
}

function buildFallbackStayReply(searchResult: StaySearchOutput): string {
  const { query, candidates, partnerLinks } = searchResult;
  const datePart =
    query.checkIn && query.checkOut ? ` for ${query.checkIn} to ${query.checkOut}` : "";
  if (candidates.length > 0) {
    const top = candidates[0];
    return `I found ${candidates.length} stay options in ${query.destination}${datePart} for ${query.guests} travelers, starting around ${top.currency} ${top.perPersonTotal}/pp (${top.title}). Save your favorites to the group shortlist below or compare across ${partnerLinks.map((p) => p.partnerLabel).join(", ")}.`;
  }
  return `I prepared live partner search links for ${query.destination}${datePart} (${query.guests} travelers) across ${partnerLinks.map((p) => p.partnerLabel).join(", ")}. Open any partner below to browse, then save your top picks (or paste any Airbnb link) into the Bookings shortlist so the crew can vote.`;
}

async function executeStayToolPass(params: {
  persistDeals: (deals: DealToPersist[]) => Promise<void>;
  tripId: string;
  context: AnonymizedRoomContext;
  stayCall: GatewayToolCall;
  firstContent: string;
  baseMessages: Array<Record<string, unknown>>;
  gatewayUrl: string;
  apiKey: string;
  model: string;
}): Promise<{ reply: string; cardType: string; cardPayload: Record<string, unknown> }> {
  const toolArgs = parseStayToolArgs(params.stayCall.function?.arguments);
  const searchResult = await runStaySearchForRoom(
    params.persistDeals,
    params.tripId,
    params.context,
    toolArgs
  );

  const cardPayload: Record<string, unknown> = {
    destination: searchResult.query.destination,
    checkIn: searchResult.query.checkIn,
    checkOut: searchResult.query.checkOut,
    guests: searchResult.query.guests,
    nights: searchResult.nights,
    currency: searchResult.query.currency,
    sourceMode: searchResult.sourceMode,
    isSandbox: searchResult.isSandbox,
    candidates: searchResult.candidates,
    partnerLinks: searchResult.partnerLinks,
    checkedAt: searchResult.checkedAt,
  };

  const toolSummary = {
    destination: searchResult.query.destination,
    checkIn: searchResult.query.checkIn,
    checkOut: searchResult.query.checkOut,
    guests: searchResult.query.guests,
    nights: searchResult.nights,
    sourceMode: searchResult.sourceMode,
    liveCandidates: searchResult.candidates.map((c) => ({
      title: c.title,
      propertyType: c.propertyType,
      perPersonTotal: c.perPersonTotal,
      totalCost: c.totalCost,
      currency: c.currency,
      rating: c.rating,
      fitLabel: c.fitLabel,
      freeCancellationUntil: c.freeCancellationUntil,
    })),
    affiliatePartnersReady: searchResult.partnerLinks.map((p) => p.partnerLabel),
  };

  const secondPass = await postGatewayCompletion(params.gatewayUrl, params.apiKey, {
    model: params.model,
    max_tokens: 1024,
    messages: [
      ...params.baseMessages,
      { role: "assistant", content: params.firstContent, tool_calls: [params.stayCall] },
      { role: "tool", tool_call_id: params.stayCall.id, content: JSON.stringify(toolSummary) },
    ],
  }).catch(() => null);

  const secondRaw = secondPass?.choices?.[0]?.message?.content?.trim();
  const reply = secondRaw ? stripFaciePrefix(secondRaw) : buildFallbackStayReply(searchResult);
  return { reply, cardType: "stay_search_results", cardPayload };
}

/**
 * Live Co-Organizer AI action powered by Vercel AI Gateway with anonymized Floor-Bound context
 * and `search_stays` tool calling.
 */
export const askCoOrganizer = actionGeneric({
  args: {
    tripId: v.id("trips"),
    prompt: v.string(),
  },
  handler: async (ctx, args) => {
    const cleanPrompt = redactPan(args.prompt.trim()).slice(0, 1000);
    if (!cleanPrompt) throw new Error("Prompt is required.");

    const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
    if (!apiKey) {
      throw new Error("Facie AI is not configured (missing VERCEL_AI_GATEWAY_KEY).");
    }

    const tripId = args.tripId as unknown as string;
    const context = await ctx.runQuery(getAnonymizedRoomContextRef, { tripId });
    const gatewayUrl = resolveGatewayCompletionsUrl();
    const model = process.env.FACIE_COORGANIZER_MODEL || "google/gemini-2.5-flash";
    const baseMessages = buildConversationMessages(context, cleanPrompt);

    const firstPass = await postGatewayCompletion(gatewayUrl, apiKey, {
      model,
      max_tokens: 1024,
      tools: ALL_TOOLS,
      tool_choice: "auto",
      messages: baseMessages,
    });

    const firstMsg = firstPass.choices?.[0]?.message;
    const toolCalls = firstMsg?.tool_calls ?? [];
    // One tool per turn: stays first (rich card flow), else the first item-editing call.
    const { stayCall, itemCall } = pickToolCall(toolCalls);

    let finalReply = firstMsg?.content?.trim() ? stripFaciePrefix(firstMsg.content.trim()) : "";
    let cardType: string | undefined;
    let cardPayload: unknown;

    if (stayCall) {
      const toolOutcome = await executeStayToolPass({
        persistDeals: (deals) => ctx.runMutation(createAffiliateDealsRef, { deals }),
        tripId,
        context,
        stayCall,
        firstContent: firstMsg?.content ?? "",
        baseMessages,
        gatewayUrl,
        apiKey,
        model,
      });
      finalReply = toolOutcome.reply;
      cardType = toolOutcome.cardType;
      cardPayload = toolOutcome.cardPayload;
    } else if (itemCall) {
      const toolOutcome = await executeItemToolPass({
        context,
        call: itemCall,
        firstContent: firstMsg?.content ?? "",
        baseMessages,
        gatewayUrl,
        apiKey,
        model,
      });
      finalReply = toolOutcome.reply;
      cardType = toolOutcome.cardType;
      cardPayload = toolOutcome.cardPayload;
    }

    if (!finalReply) {
      throw new Error("Facie AI returned an empty response. Please try again.");
    }

    const safeReply = redactPan(finalReply);
    await ctx.runMutation(recordAiMessageRef, {
      tripId,
      content: safeReply,
      cardType,
      cardPayload,
    });

    return { reply: safeReply, source: "gateway" as const };
  },
});
