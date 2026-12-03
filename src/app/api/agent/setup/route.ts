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
  dateNote: string;
}

const VALID_ICONS = new Set(["sunny", "restaurant", "hiking", "waves", "wine"]);

async function tryGatewaySetup(
  prompt: string,
  fallback: SetupPlanPayload
): Promise<SetupPlanPayload | null> {
  const apiKey = process.env.VERCEL_AI_GATEWAY_KEY;
  if (!apiKey) return null;

  const rawGateway = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1").trim();
  const gatewayUrl = rawGateway.endsWith("/chat/completions")
    ? rawGateway
    : `${rawGateway.replace(/\/+$/, "")}/chat/completions`;
  const model = process.env.FACIE_SETUP_MODEL || "google/gemini-2.0-flash";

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
          {
            role: "system",
            content:
              "You are Facie AI, a group travel planner. Return valid JSON with keys: title (string), dateNote (string), destinations (array of 3 objects with id, name, subRegion, highlightIcon in ['sunny','restaurant','hiking','waves','wine'], highlightText, summaryLine, estimatedCostPerPerson, fitLabel). Never expose private budgets.",
          },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const completion = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = completion.choices?.[0]?.message?.content;
    if (!rawContent) return null;

    const parsed = JSON.parse(rawContent) as Partial<SetupPlanPayload>;
    if (
      typeof parsed.title !== "string" ||
      !Array.isArray(parsed.destinations) ||
      parsed.destinations.length === 0
    ) {
      return null;
    }

    const sanitizedDests: DestinationCandidate[] = parsed.destinations.slice(0, 4).map((d, idx) => ({
      id: typeof d.id === "string" && d.id ? d.id : `dest_ai_${idx + 1}`,
      name: typeof d.name === "string" ? d.name : fallback.destinations[0].name,
      subRegion: typeof d.subRegion === "string" ? d.subRegion : "Curated Region",
      highlightIcon: VALID_ICONS.has(d.highlightIcon) ? d.highlightIcon : "sunny",
      highlightText: typeof d.highlightText === "string" ? d.highlightText : "AI top pick",
      summaryLine: typeof d.summaryLine === "string" ? d.summaryLine : "Tailored to your brief",
      estimatedCostPerPerson:
        typeof d.estimatedCostPerPerson === "number" && d.estimatedCostPerPerson > 0
          ? Math.min(fallback.budgetRange.max, Math.round(d.estimatedCostPerPerson))
          : fallback.budgetRange.max,
      fitLabel: typeof d.fitLabel === "string" ? d.fitLabel : `${95 - idx * 3}% fit`,
      votes: 0,
      aiSuggested: true,
    }));

    return {
      ...fallback,
      title: parsed.title.trim() || fallback.title,
      destinations: sanitizedDests,
      dateNote: typeof parsed.dateNote === "string" ? parsed.dateNote : fallback.dateNote,
    };
  } catch {
    return null;
  }
}

/**
 * Parses an organizer's natural-language trip prompt into structured Turn 2–5 cards.
 * Uses Vercel AI Gateway when VERCEL_AI_GATEWAY_KEY is configured, with deterministic
 * preset fallback for offline/local prototyping.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as SetupRequest;
  const prompt = (body.prompt || "").trim();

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

  const livePlan = await tryGatewaySetup(prompt, fallbackPlan);
  return NextResponse.json(livePlan ?? fallbackPlan, {
    headers: { "X-Facie-Setup-Source": livePlan ? "gateway" : "preset" },
  });
}
