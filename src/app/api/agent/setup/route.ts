import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_PRESET,
  parseBudgetMaxFromPrompt,
  TRIP_PRESETS,
} from "@/lib/setup-presets";
import type { DestinationCandidate, TravelWindow } from "@/lib/types";

interface SetupRequest {
  prompt: string;
}

interface SetupPlanPayload {
  title: string;
  slug: string;
  windows: TravelWindow[];
  destinations: DestinationCandidate[];
  budgetRange: { min: number; max: number; currency: string };
  groupSize?: number;
  vibeTags?: string[];
  dateNote: string;
}

const VALID_ICONS = new Set(["sunny", "restaurant", "hiking", "waves", "wine"]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function slugifyTitle(title: string, suffix: number): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return `${base || "facie-trip"}-${suffix}`;
}

function sanitizeGatewayWindows(
  raw: unknown,
  fallback: TravelWindow[]
): TravelWindow[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const cleaned: TravelWindow[] = [];
  for (let i = 0; i < Math.min(raw.length, 3); i++) {
    const w = raw[i] as Partial<TravelWindow> | null;
    if (!w || typeof w.start !== "string" || typeof w.end !== "string") continue;
    if (!ISO_DATE_RE.test(w.start) || !ISO_DATE_RE.test(w.end) || w.start > w.end) continue;
    cleaned.push({
      id: typeof w.id === "string" && w.id ? w.id : `win_${i + 1}`,
      label:
        typeof w.label === "string" && w.label.trim()
          ? w.label.trim()
          : `Window ${i + 1}: ${w.start} – ${w.end}`,
      start: w.start,
      end: w.end,
      timezone: typeof w.timezone === "string" && w.timezone ? w.timezone : "CET",
      locked: i === 0,
    });
  }
  return cleaned.length > 0 ? cleaned : fallback;
}

function nonEmpty(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function sanitizeGatewayDestinations(
  raw: unknown,
  fallback: SetupPlanPayload
): DestinationCandidate[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.slice(0, 4).map((item, idx) => {
    const d = (item || {}) as Partial<DestinationCandidate>;
    const icon =
      typeof d.highlightIcon === "string" && VALID_ICONS.has(d.highlightIcon)
        ? (d.highlightIcon as DestinationCandidate["highlightIcon"])
        : "sunny";
    const cost =
      typeof d.estimatedCostPerPerson === "number" && d.estimatedCostPerPerson > 0
        ? Math.min(fallback.budgetRange.max, Math.round(d.estimatedCostPerPerson))
        : fallback.budgetRange.max;
    return {
      id: nonEmpty(d.id, `dest_ai_${idx + 1}`),
      name: nonEmpty(d.name, fallback.destinations[0].name),
      subRegion: nonEmpty(d.subRegion, "Curated Region"),
      highlightIcon: icon,
      highlightText: nonEmpty(d.highlightText, "AI top pick"),
      summaryLine: nonEmpty(d.summaryLine, "Tailored to your trip brief"),
      estimatedCostPerPerson: cost,
      fitLabel: nonEmpty(d.fitLabel, idx === 0 ? "Top Match" : `${95 - idx * 3}% fit`),
      votes: 0,
      aiSuggested: true,
    };
  });
}

function parseGatewayPlan(
  rawContent: string,
  fallback: SetupPlanPayload,
  uniqueSuffix: number
): SetupPlanPayload | null {
  const jsonText = rawContent.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const parsed = JSON.parse(jsonText) as Partial<SetupPlanPayload>;
  const sanitizedDests = sanitizeGatewayDestinations(parsed.destinations, fallback);
  if (typeof parsed.title !== "string" || !sanitizedDests) return null;

  const title = parsed.title.trim() || fallback.title;
  const groupSize =
    typeof parsed.groupSize === "number" && parsed.groupSize >= 2 && parsed.groupSize <= 12
      ? Math.round(parsed.groupSize)
      : undefined;
  const vibeTags = Array.isArray(parsed.vibeTags)
    ? parsed.vibeTags.filter((v): v is string => typeof v === "string").slice(0, 4)
    : undefined;

  return {
    ...fallback,
    title,
    slug: slugifyTitle(title, uniqueSuffix),
    windows: sanitizeGatewayWindows(parsed.windows, fallback.windows),
    destinations: sanitizedDests,
    groupSize,
    vibeTags,
    dateNote: nonEmpty(parsed.dateNote, fallback.dateNote),
  };
}

async function tryGatewaySetup(
  prompt: string,
  fallback: SetupPlanPayload,
  uniqueSuffix: number
): Promise<SetupPlanPayload | null> {
  const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
  if (!apiKey) return null;

  const rawGateway = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  const gatewayUrl = rawGateway.endsWith("/chat/completions")
    ? rawGateway
    : `${rawGateway.replace(/\/+$/, "")}/chat/completions`;
  const model = process.env.FACIE_SETUP_MODEL || "google/gemini-2.5-flash";
  const todayIso = new Date().toISOString().slice(0, 10);

  const systemPrompt = [
    `You are Facie AI, an expert group travel planner. Today's date is ${todayIso}.`,
    "Return ONLY valid JSON (no markdown fences) with these exact keys:",
    "- title: short trip title matching the user's destination/season (string)",
    "- dateNote: 1 friendly sentence summarizing the proposed dates (string)",
    "- groupSize: integer 2..12 if mentioned, otherwise 5",
    "- vibeTags: array of 2-3 short tags matching the prompt",
    "- windows: array of 2 candidate travel windows matching the user's requested dates (each with id, label like 'Window 1: Dec 22–28 (6 nights)', start 'YYYY-MM-DD', end 'YYYY-MM-DD', timezone, locked: true for first and false for second)",
    "- destinations: array of 3 relevant destination cards. If the user named a specific city/country (e.g. Budapest), put that exact city FIRST as Top Match and suggest 2 closely related seasonal/regional alternatives (e.g. Vienna, Prague for winter markets). Each object must have: id, name, subRegion, highlightIcon (one of 'sunny','restaurant','hiking','waves','wine'), highlightText, summaryLine, estimatedCostPerPerson (number in EUR), fitLabel.",
    "Never invent unrelated summer beach destinations for a winter/city request. Never expose private budgets.",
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
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      console.error("[setup] AI Gateway error:", res.status, await res.text().catch(() => ""));
      return null;
    }

    const completion = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = completion.choices?.[0]?.message?.content?.trim();
    return rawContent ? parseGatewayPlan(rawContent, fallback, uniqueSuffix) : null;
  } catch (err) {
    console.error("[setup] AI Gateway exception:", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Parses an organizer's natural-language trip prompt into structured setup cards.
 * Uses Vercel AI Gateway (google/gemini-2.5-flash) when VERCEL_AI_GATEWAY_KEY is configured,
 * with deterministic preset fallback for offline/local prototyping.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as SetupRequest;
  const prompt = (body.prompt || "").trim().slice(0, 1000);

  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  const lower = prompt.toLowerCase();
  const targetMax = parseBudgetMaxFromPrompt(prompt);
  const targetMin = Math.min(targetMax, Math.max(150, Math.round((targetMax * 0.78) / 50) * 50));

  const preset =
    TRIP_PRESETS.find((p) => p.keywords.some((kw) => lower.includes(kw))) ?? DEFAULT_PRESET;
  const uniqueSuffix = Math.floor(100 + Math.random() * 900);
  const slug = `${preset.slugPrefix}-${uniqueSuffix}`;

  const fallbackPlan: SetupPlanPayload = {
    title: preset.title,
    slug,
    windows: preset.windows,
    destinations: preset.buildDestinations(targetMax),
    budgetRange: {
      min: targetMin,
      max: targetMax,
      currency: "EUR",
    },
    dateNote:
      "Love this plan! I've mapped two candidate travel windows in trip-local time. Tap dates to adjust or lock them in for your group's 60-second quiz.",
  };

  const livePlan = await tryGatewaySetup(prompt, fallbackPlan, uniqueSuffix);
  return NextResponse.json(livePlan ?? fallbackPlan, {
    headers: { "X-Facie-Setup-Source": livePlan ? "gateway" : "preset" },
  });
}
