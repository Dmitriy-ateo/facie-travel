"use node";

import { actionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";

interface AnonymizedRoomContext {
  title: string;
  currency: string;
  floorCapPerPerson: number;
  targetRangeMin: number;
  targetRangeMax: number;
  activeMemberCount: number;
  expectedGroupSize: number;
  destinations: Array<{ name: string; votes: number; estimatedCostPerPerson: number }>;
  windows: Array<{ label: string; locked: boolean }>;
  dietaryTags: string[];
  vibeTags: string[];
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
  { tripId: string; content: string; cardType?: string },
  void
>("aiHelpers:recordAiMessage");

function redactPan(input: string): string {
  return input.replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED-CARD]");
}

function resolveGatewayCompletionsUrl(): string {
  const raw = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  if (raw.endsWith("/chat/completions")) return raw;
  return `${raw.replace(/\/+$/, "")}/chat/completions`;
}

async function callVercelAiGateway(
  context: AnonymizedRoomContext,
  prompt: string
): Promise<string> {
  const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
  if (!apiKey) {
    throw new Error("Facie AI is not configured (missing VERCEL_AI_GATEWAY_KEY).");
  }

  const gatewayUrl = resolveGatewayCompletionsUrl();
  const model = process.env.FACIE_COORGANIZER_MODEL || "google/gemini-2.5-flash";

  const systemPrompt = [
    "You are Facie AI, a concise, warm group travel teammate who only speaks when mentioned via @facie.",
    "STRICT RULES:",
    "1. Reply in 2-3 crisp, natural sentences (under 85 words). Avoid jargon or slash commands.",
    "2. ONLY reference the anonymized group budget cap; NEVER ask for or reveal individual private budgets.",
    "3. Use `expensesSummary` to calculate shared spending or category totals accurately when asked. NEVER claim to have processed money or logged an unconfirmed expense; users confirm new expenses in the confirmation card or Bookings/Ledger.",
    `ROOM CONTEXT: ${JSON.stringify({
      title: context.title,
      currency: context.currency,
      groupBudgetPerPerson: context.floorCapPerPerson,
      members: `${context.activeMemberCount}/${context.expectedGroupSize}`,
      destinations: context.destinations,
      windows: context.windows,
      dietaryTags: context.dietaryTags,
      vibeTags: context.vibeTags,
      openPolls: context.openPolls,
      expensesSummary: context.expensesSummary,
    })}`,
  ].join("\n");

  const res = await fetch(gatewayUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 180,
      messages: [
        { role: "system", content: systemPrompt },
        ...context.recentMessages.slice(-4).map((m) => ({
          role: m.sender === "Facie AI" ? "assistant" : "user",
          content: `${m.sender}: ${m.content}`,
        })),
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[ai] Gateway error:", res.status, errText);
    throw new Error("Facie AI is temporarily unavailable. Please try again in a moment.");
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error("Facie AI returned an empty response. Please try again.");
  }
  return redactPan(text);
}

/**
 * Live Co-Organizer AI action powered by Vercel AI Gateway with anonymized Floor-Bound context.
 * Throws an explicit error instead of posting canned fallback replies when AI is unavailable.
 */
export const askCoOrganizer = actionGeneric({
  args: {
    tripId: v.id("trips"),
    prompt: v.string(),
  },
  handler: async (ctx, args) => {
    const cleanPrompt = redactPan(args.prompt.trim()).slice(0, 1000);
    if (!cleanPrompt) {
      throw new Error("Prompt is required.");
    }

    const context = await ctx.runQuery(getAnonymizedRoomContextRef, {
      tripId: args.tripId as unknown as string,
    });

    const reply = await callVercelAiGateway(context, cleanPrompt);

    await ctx.runMutation(recordAiMessageRef, {
      tripId: args.tripId as unknown as string,
      content: reply,
    });

    return { reply, source: "gateway" as const };
  },
});
