import { NextResponse, type NextRequest } from "next/server";
import { redactCardPanStrings } from "@/lib/consensus-math";
import {
  isSupportedLocale,
  LOCALE_COOKIE_NAME,
  resolveLocaleFromAcceptLanguage,
} from "@/lib/i18n/config";
import type { DestinationCandidate } from "@/lib/types";

type SetupChatStep = "where" | "when" | "who" | "budget" | "ready";

interface SetupChatRequest {
  step?: string;
  message?: string;
  draft?: {
    title?: string;
    destinations?: Array<{ name?: string; subRegion?: string; estimatedCostPerPerson?: number }>;
    windows?: Array<{ label?: string; start?: string; end?: string; locked?: boolean }>;
    groupSize?: number;
    vibeTags?: string[];
    budgetMax?: number;
    currency?: string;
  };
}

interface RawSuggestedDestination {
  name?: unknown;
  subRegion?: unknown;
  highlightIcon?: unknown;
  highlightText?: unknown;
  summaryLine?: unknown;
  estimatedCostPerPerson?: unknown;
}

const VALID_STEPS = new Set<SetupChatStep>(["where", "when", "who", "budget", "ready"]);
const VALID_ICONS = new Set(["sunny", "restaurant", "hiking", "waves", "wine"]);

function nonEmpty(value: unknown, fallback: string, maxLen = 160): string {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, maxLen) : fallback;
}

function resolveLanguageName(request: NextRequest): string {
  const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  const viewerLocale = isSupportedLocale(cookieLocale)
    ? cookieLocale
    : resolveLocaleFromAcceptLanguage(request.headers.get("accept-language"));
  return viewerLocale === "uk" ? "Ukrainian" : "English";
}

function sanitizeSuggestedDestinations(
  raw: unknown,
  fallbackBudget: number
): DestinationCandidate[] {
  if (!Array.isArray(raw)) return [];
  const results: DestinationCandidate[] = [];
  const now = Date.now();
  for (let i = 0; i < Math.min(raw.length, 3); i++) {
    const item = (raw[i] || {}) as RawSuggestedDestination;
    if (typeof item.name !== "string" || !item.name.trim()) continue;
    const icon =
      typeof item.highlightIcon === "string" && VALID_ICONS.has(item.highlightIcon)
        ? (item.highlightIcon as DestinationCandidate["highlightIcon"])
        : "sunny";
    const cost =
      typeof item.estimatedCostPerPerson === "number" &&
      Number.isFinite(item.estimatedCostPerPerson) &&
      item.estimatedCostPerPerson > 0
        ? Math.round(item.estimatedCostPerPerson)
        : fallbackBudget;
    results.push({
      id: `dest_ai_chat_${now}_${i}`,
      name: redactCardPanStrings(item.name.trim().slice(0, 60)),
      subRegion: redactCardPanStrings(nonEmpty(item.subRegion, "Suggested nearby", 60)),
      highlightIcon: icon,
      highlightText: redactCardPanStrings(nonEmpty(item.highlightText, "AI suggestion", 80)),
      summaryLine: redactCardPanStrings(
        nonEmpty(item.summaryLine, "Recommended in setup chat", 140)
      ),
      estimatedCostPerPerson: cost,
      fitLabel: "Suggested",
      votes: 0,
      aiSuggested: true,
    });
  }
  return results;
}

function formatDestinationLine(
  d: { name?: string; subRegion?: string; estimatedCostPerPerson?: number },
  currency: string
): string {
  const name = nonEmpty(d?.name, "", 50);
  if (!name) return "";
  const region = nonEmpty(d?.subRegion, "", 40);
  const cost =
    typeof d?.estimatedCostPerPerson === "number" && d.estimatedCostPerPerson > 0
      ? ` (~${currency} ${Math.round(d.estimatedCostPerPerson)}/pp)`
      : "";
  return `${name}${region ? ` (${region})` : ""}${cost}`;
}

function safePositiveInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const rounded = Math.round(value);
  return rounded >= min && rounded <= max ? rounded : fallback;
}

function buildDraftContextSummary(draft: SetupChatRequest["draft"]): string {
  const title = nonEmpty(draft?.title, "Group Trip", 80);
  const currency = nonEmpty(draft?.currency, "EUR", 8);
  const destinations = Array.isArray(draft?.destinations)
    ? draft.destinations
        .slice(0, 8)
        .map((d) => formatDestinationLine(d, currency))
        .filter(Boolean)
        .join(", ")
    : "";
  const windows = Array.isArray(draft?.windows)
    ? draft.windows.slice(0, 3).map((w) => nonEmpty(w?.label, "", 80)).filter(Boolean).join(" | ")
    : "";
  const groupSize = safePositiveInt(draft?.groupSize, 1, 20, 5);
  const vibes = Array.isArray(draft?.vibeTags)
    ? draft.vibeTags.filter((v): v is string => typeof v === "string").slice(0, 6).join(", ")
    : "";
  const budgetMax = safePositiveInt(draft?.budgetMax, 50, 50000, 1200);

  return [
    `Trip: ${title}`,
    `Current destinations: ${destinations || "none yet"}`,
    `Candidate dates: ${windows || "flexible"}`,
    `Group size: ${groupSize} travelers`,
    `Vibe tags: ${vibes || "flexible"}`,
    `Organizer target ceiling: <= ${currency} ${budgetMax}/pp`,
  ].join("\n");
}

function resolveGatewayEndpoint(): { gatewayUrl: string; model: string } {
  const rawGateway = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  const gatewayUrl = rawGateway.endsWith("/chat/completions")
    ? rawGateway
    : `${rawGateway.replace(/\/+$/, "")}/chat/completions`;
  return { gatewayUrl, model: process.env.FACIE_SETUP_MODEL || "google/gemini-2.5-flash" };
}

function filterStepSuggestions(
  suggestions: DestinationCandidate[],
  step: SetupChatStep,
  existingDestinations: SetupChatRequest["draft"]
): DestinationCandidate[] {
  if (step !== "where" && step !== "ready") return [];
  const existingNames = new Set(
    (Array.isArray(existingDestinations?.destinations) ? existingDestinations.destinations : [])
      .map((d) => (typeof d?.name === "string" ? d.name.trim().toLowerCase() : ""))
      .filter(Boolean)
  );
  return suggestions.filter((s) => !existingNames.has(s.name.trim().toLowerCase()));
}

function parseChatJson(rawContent: string, fallbackBudget: number) {
  const jsonText = rawContent.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const parsed = JSON.parse(jsonText) as {
    reply?: unknown;
    suggestedDestinations?: unknown;
  };
  const reply = nonEmpty(parsed.reply, "", 600);
  if (!reply) return null;
  return {
    reply: redactCardPanStrings(reply),
    suggestedDestinations: sanitizeSuggestedDestinations(
      parsed.suggestedDestinations,
      fallbackBudget
    ),
  };
}

/**
 * Answers open-ended organizer questions during the 4-step setup dialog via
 * Vercel AI Gateway without mutating state or auto-advancing steps.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as SetupChatRequest;
  const rawMessage = typeof body.message === "string" ? body.message.trim().slice(0, 600) : "";
  const message = redactCardPanStrings(rawMessage);
  if (!message) {
    return NextResponse.json({ error: "Please enter a question or message." }, { status: 400 });
  }

  const rawStep = typeof body.step === "string" ? body.step : "where";
  const step: SetupChatStep = VALID_STEPS.has(rawStep as SetupChatStep)
    ? (rawStep as SetupChatStep)
    : "where";

  const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Facie AI is not configured on this server (missing VERCEL_AI_GATEWAY_KEY)." },
      { status: 503 }
    );
  }

  const fallbackBudget =
    typeof body.draft?.budgetMax === "number" && body.draft.budgetMax > 0
      ? Math.round(body.draft.budgetMax)
      : 1200;
  const { gatewayUrl, model } = resolveGatewayEndpoint();
  const defaultLanguage = resolveLanguageName(request);
  const draftContext = buildDraftContextSummary(body.draft);

  const systemPrompt = [
    `You are Facie AI, a concise, practical group travel co-organizer helping the organizer during Step "${step}" of trip setup.`,
    `Reply in the same language as the user's message (defaulting to ${defaultLanguage} if ambiguous).`,
    "Do NOT claim you already edited the cards or advanced the step. Give concrete, actionable travel advice tailored to the current draft below.",
    "Return ONLY valid JSON (no markdown fences) with these exact keys:",
    '- reply: concise, helpful 1-3 sentence answer in plain text (no markdown bold/headings, max 450 chars)',
    "- suggestedDestinations: array of 0-3 specific destination objects ONLY when the user asks for place/town/alternative recommendations (otherwise empty array []). Each object: { name, subRegion, highlightIcon ('sunny'|'restaurant'|'hiking'|'waves'|'wine'), highlightText (short 3-6 words), summaryLine (1 short sentence), estimatedCostPerPerson (integer EUR estimate) }.",
    "Current trip draft:",
    draftContext,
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
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error("[setup/chat] AI Gateway error:", res.status, errBody);
      return NextResponse.json(
        { error: "Facie AI could not answer right now. Please try again in a moment." },
        { status: 503 }
      );
    }

    const completion = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = completion.choices?.[0]?.message?.content?.trim();
    const parsed = rawContent ? parseChatJson(rawContent, fallbackBudget) : null;

    if (!parsed) {
      console.error("[setup/chat] AI Gateway returned unparseable reply");
      return NextResponse.json(
        { error: "Facie AI returned an incomplete answer. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        reply: parsed.reply,
        suggestedDestinations: filterStepSuggestions(
          parsed.suggestedDestinations,
          step,
          body.draft
        ),
      },
      { headers: { "X-Facie-Setup-Chat-Source": "gateway" } }
    );
  } catch (err) {
    console.error("[setup/chat] AI Gateway exception:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Facie AI timed out or could not be reached. Please try again." },
      { status: 503 }
    );
  }
}
