import { NextResponse, type NextRequest } from "next/server";
import {
  isSupportedLocale,
  LOCALE_COOKIE_NAME,
  resolveLocaleFromAcceptLanguage,
} from "@/lib/i18n/config";
import { parseBudgetMaxFromPrompt } from "@/lib/setup-presets";
import { generateShortCode } from "@/lib/short-code";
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

function nonEmpty(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function sanitizeGatewayWindows(raw: unknown): TravelWindow[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const cleaned: TravelWindow[] = [];
  for (let i = 0; i < Math.min(raw.length, 3); i++) {
    const w = raw[i] as Partial<TravelWindow> | null;
    if (!w || typeof w.start !== "string" || typeof w.end !== "string") continue;
    if (!ISO_DATE_RE.test(w.start) || !ISO_DATE_RE.test(w.end) || w.start > w.end) continue;
    cleaned.push({
      id: typeof w.id === "string" && w.id ? w.id : `win_${i + 1}`,
      label: nonEmpty(w.label, `Window ${i + 1}: ${w.start} – ${w.end}`),
      start: w.start,
      end: w.end,
      timezone: nonEmpty(w.timezone, "CET"),
      locked: i === 0,
    });
  }
  return cleaned.length > 0 ? cleaned : null;
}

function sanitizeGatewayDestinations(
  raw: unknown,
  targetMax: number
): DestinationCandidate[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const dests: DestinationCandidate[] = [];
  for (let idx = 0; idx < Math.min(raw.length, 4); idx++) {
    const d = (raw[idx] || {}) as Partial<DestinationCandidate>;
    if (typeof d.name !== "string" || !d.name.trim()) continue;
    const icon =
      typeof d.highlightIcon === "string" && VALID_ICONS.has(d.highlightIcon)
        ? (d.highlightIcon as DestinationCandidate["highlightIcon"])
        : "sunny";
    const cost =
      typeof d.estimatedCostPerPerson === "number" && d.estimatedCostPerPerson > 0
        ? Math.min(targetMax, Math.round(d.estimatedCostPerPerson))
        : targetMax;
    dests.push({
      id: nonEmpty(d.id, `dest_ai_${idx + 1}`),
      name: d.name.trim(),
      subRegion: nonEmpty(d.subRegion, "Curated Region"),
      highlightIcon: icon,
      highlightText: nonEmpty(d.highlightText, "AI top pick"),
      summaryLine: nonEmpty(d.summaryLine, "Tailored to your trip brief"),
      estimatedCostPerPerson: cost,
      fitLabel: nonEmpty(d.fitLabel, idx === 0 ? "Top Match" : `${95 - idx * 3}% fit`),
      votes: 0,
      aiSuggested: true,
    });
  }
  return dests.length > 0 ? dests : null;
}

function parseGatewayPlan(
  rawContent: string,
  budgetRange: { min: number; max: number; currency: string }
): SetupPlanPayload | null {
  const jsonText = rawContent.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const parsed = JSON.parse(jsonText) as Partial<SetupPlanPayload>;
  const destinations = sanitizeGatewayDestinations(parsed.destinations, budgetRange.max);
  const windows = sanitizeGatewayWindows(parsed.windows);
  if (typeof parsed.title !== "string" || !parsed.title.trim() || !destinations || !windows) {
    return null;
  }

  const title = parsed.title.trim();
  const groupSize =
    typeof parsed.groupSize === "number" && parsed.groupSize >= 2 && parsed.groupSize <= 12
      ? Math.round(parsed.groupSize)
      : undefined;
  const vibeTags = Array.isArray(parsed.vibeTags)
    ? parsed.vibeTags.filter((v): v is string => typeof v === "string").slice(0, 4)
    : undefined;

  return {
    title,
    slug: generateShortCode(),
    windows,
    destinations,
    budgetRange,
    groupSize,
    vibeTags,
    dateNote: nonEmpty(
      parsed.dateNote,
      "I've mapped two candidate travel windows matching your trip brief."
    ),
  };
}

/**
 * Parses an organizer's natural-language trip prompt via Vercel AI Gateway (google/gemini-2.5-flash).
 * Never returns unrelated preset fallback destinations; returns an explicit 503 error if AI fails.
 */
function resolveSetupLanguageName(request: NextRequest): string {
  const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  const viewerLocale = isSupportedLocale(cookieLocale)
    ? cookieLocale
    : resolveLocaleFromAcceptLanguage(request.headers.get("accept-language"));
  return viewerLocale === "uk" ? "Ukrainian" : "English";
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as SetupRequest;
  const prompt = (body.prompt || "").trim().slice(0, 1000);

  if (!prompt) {
    return NextResponse.json({ error: "Please enter a trip brief to begin." }, { status: 400 });
  }

  const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Facie AI is not configured on this server (missing VERCEL_AI_GATEWAY_KEY)." },
      { status: 503 }
    );
  }

  const targetMax = parseBudgetMaxFromPrompt(prompt);
  const targetMin = Math.min(targetMax, Math.max(150, Math.round((targetMax * 0.78) / 50) * 50));
  const budgetRange = { min: targetMin, max: targetMax, currency: "EUR" };

  const rawGateway = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  const gatewayUrl = rawGateway.endsWith("/chat/completions")
    ? rawGateway
    : `${rawGateway.replace(/\/+$/, "")}/chat/completions`;
  const model = process.env.FACIE_SETUP_MODEL || "google/gemini-2.5-flash";
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultLanguageName = resolveSetupLanguageName(request);

  const systemPrompt = [
    `You are Facie AI, an expert group travel planner. Today's date is ${todayIso}.`,
    `Write natural text fields (title, dateNote, vibeTags, highlightText, summaryLine, fitLabel) in the same language as the user's trip brief (defaulting to ${defaultLanguageName} if ambiguous). Keep start/end dates strictly YYYY-MM-DD and highlightIcon strictly one of 'sunny','restaurant','hiking','waves','wine'.`,
    "Return ONLY valid JSON (no markdown fences) with these exact keys:",
    "- title: short trip title matching the user's destination/season (string)",
    "- dateNote: 1 friendly sentence summarizing the proposed dates (string)",
    "- groupSize: integer 2..12 if mentioned, otherwise 5",
    "- vibeTags: array of 2-3 short tags matching the prompt",
    "- windows: array of 2 candidate travel windows matching the user's requested dates (each with id, label like 'Window 1: Dec 22–26 (4 nights)', start 'YYYY-MM-DD', end 'YYYY-MM-DD', timezone, locked: true for first and false for second)",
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
      const errBody = await res.text().catch(() => "");
      console.error("[setup] AI Gateway error:", res.status, errBody);
      return NextResponse.json(
        { error: "Facie AI could not generate your trip right now. Please try again in a moment." },
        { status: 503 }
      );
    }

    const completion = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = completion.choices?.[0]?.message?.content?.trim();
    const livePlan = rawContent ? parseGatewayPlan(rawContent, budgetRange) : null;

    if (!livePlan) {
      console.error("[setup] AI Gateway returned unparseable plan");
      return NextResponse.json(
        { error: "Facie AI returned an incomplete trip plan. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json(livePlan, {
      headers: { "X-Facie-Setup-Source": "gateway" },
    });
  } catch (err) {
    console.error("[setup] AI Gateway exception:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Facie AI timed out or could not be reached. Please try again." },
      { status: 503 }
    );
  }
}
