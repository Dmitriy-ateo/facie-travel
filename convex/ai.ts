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
  openPolls: Array<{ title: string; options: string[] }>;
  expensesSummary: {
    totalSpent: number;
    perPersonSpent: number;
    count: number;
    items: Array<{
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
    "4. Use `expensesSummary` to calculate shared spending accurately when asked. NEVER claim to have processed money or logged an unconfirmed expense.",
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
      tools: [SEARCH_STAYS_TOOL],
      tool_choice: "auto",
      messages: baseMessages,
    });

    const firstMsg = firstPass.choices?.[0]?.message;
    const stayCall = firstMsg?.tool_calls?.find((c) => c.function?.name === "search_stays");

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
