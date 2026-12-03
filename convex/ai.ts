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

function buildFallbackReply(ctx: AnonymizedRoomContext, prompt: string): string {
  const lower = prompt.toLowerCase();
  const topDest = [...ctx.destinations].sort((a, b) => b.votes - a.votes)[0]?.name || ctx.title;
  const activeWin =
    ctx.windows.find((w) => w.locked)?.label || ctx.windows[0]?.label || "proposed dates";
  const dietaryNote =
    ctx.dietaryTags.length > 0 ? ` (keeping ${ctx.dietaryTags.join(", ")} options included)` : "";

  if (/dinner|food|restaurant|eat|lunch/.test(lower)) {
    return `For ${ctx.activeMemberCount} travelers in ${topDest}${dietaryNote}, aim for a shared €35–€50/pp local trattoria or family-style tasting menu so total trip spend stays comfortably under your anonymized ${ctx.currency} ${ctx.floorCapPerPerson}/pp floor-bound cap.`;
  }

  if (/budget|cost|price|cap|cheap/.test(lower)) {
    return `Group floor-bound target for ${ctx.title} is ${ctx.currency} ${ctx.floorCapPerPerson}/pp (anonymized across ${ctx.activeMemberCount} members). Individual ceilings remain strictly private (Self + AI only).`;
  }

  if (/summary|consensus|status|poll|vote/.test(lower)) {
    const pollNote =
      ctx.openPolls.length > 0
        ? ` Open poll: "${ctx.openPolls[0].title}".`
        : " All current polls are resolved.";
    return `Consensus snapshot for ${ctx.title}: ${topDest} is leading for ${activeWin} (${ctx.activeMemberCount}/${ctx.expectedGroupSize} members aligned, floor cap ≤ ${ctx.currency} ${ctx.floorCapPerPerson}/pp).${pollNote}`;
  }

  return `Got it! For ${ctx.title} (${topDest}, ${activeWin}), I've kept recommendations aligned with your group's ${ctx.currency} ${ctx.floorCapPerPerson}/pp floor-bound cap${dietaryNote}. Use "/paid 90 dinner" anytime to log a shared expense.`;
}

function resolveGatewayCompletionsUrl(): string {
  const raw = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  if (raw.endsWith("/chat/completions")) return raw;
  return `${raw.replace(/\/+$/, "")}/chat/completions`;
}

async function callVercelAiGateway(
  context: AnonymizedRoomContext,
  prompt: string
): Promise<string | null> {
  const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
  if (!apiKey) return null;

  const gatewayUrl = resolveGatewayCompletionsUrl();
  const model = process.env.FACIE_COORGANIZER_MODEL || "google/gemini-2.5-flash";

  const systemPrompt = [
    "You are Facie AI, a concise, warm Mediterranean group travel Co-Organizer.",
    "STRICT RULES:",
    "1. Reply in 2-3 crisp sentences (under 80 words).",
    "2. ONLY reference the anonymized group floor-bound cap; NEVER ask for or reveal individual budgets.",
    "3. NEVER claim to have logged an expense or processed money; remind users to use `/paid <amount> <item>` for expenses.",
    `ROOM CONTEXT: ${JSON.stringify({
      title: context.title,
      currency: context.currency,
      floorCapPerPerson: context.floorCapPerPerson,
      members: `${context.activeMemberCount}/${context.expectedGroupSize}`,
      destinations: context.destinations,
      windows: context.windows,
      dietaryTags: context.dietaryTags,
      vibeTags: context.vibeTags,
      openPolls: context.openPolls,
    })}`,
  ].join("\n");

  try {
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
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text ? redactPan(text) : null;
  } catch {
    return null;
  }
}

/**
 * Live Co-Organizer AI action powered by Vercel AI Gateway with anonymized Floor-Bound context.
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

    const gatewayReply = await callVercelAiGateway(context, cleanPrompt);
    const reply = gatewayReply ?? buildFallbackReply(context, cleanPrompt);

    await ctx.runMutation(recordAiMessageRef, {
      tripId: args.tripId as unknown as string,
      content: reply,
    });

    return {
      reply,
      source: gatewayReply ? ("gateway" as const) : ("fallback" as const),
    };
  },
});
