import { NextResponse, type NextRequest } from "next/server";
import type { DestinationCandidate, TravelWindow } from "@/lib/types";

interface SetupRequest {
  prompt: string;
}

interface TripPreset {
  id: string;
  keywords: string[];
  slugPrefix: string;
  title: string;
  windows: TravelWindow[];
  buildDestinations: (targetMax: number) => DestinationCandidate[];
}

const TRIP_PRESETS: TripPreset[] = [
  {
    id: "alps_ski",
    keywords: ["ski", "alps", "chalet", "snowboard", "powder"],
    slugPrefix: "alps-ski",
    title: "Alps Ski Chalet 2027",
    windows: [
      {
        id: "win_1",
        label: "Window 1: Feb 6–13 (7 nights)",
        start: "2027-02-06",
        end: "2027-02-13",
        timezone: "CET",
        locked: true,
      },
      {
        id: "win_2",
        label: "Window 2: Feb 13–20 (7 nights)",
        start: "2027-02-13",
        end: "2027-02-20",
        timezone: "CET",
        locked: false,
      },
    ],
    buildDestinations: (targetMax) => [
      {
        id: "dest_chamonix",
        name: "Chamonix, France",
        subRegion: "Mont Blanc Valley",
        highlightIcon: "hiking",
        highlightText: "Powder runs + alpine spas",
        summaryLine: "Direct GVA transfer + chalet fondue",
        estimatedCostPerPerson: Math.min(1250, targetMax),
        fitLabel: "Top Match",
        votes: 0,
        aiSuggested: true,
      },
      {
        id: "dest_stanton",
        name: "St. Anton, Austria",
        subRegion: "Arlberg Ski Circuit",
        highlightIcon: "wine",
        highlightText: "300km linked pistes",
        summaryLine: "Classic Tyrolean après-ski huts",
        estimatedCostPerPerson: Math.min(1190, targetMax),
        fitLabel: "93% fit",
        votes: 0,
        aiSuggested: true,
      },
      {
        id: "dest_cervinia",
        name: "Cervinia, Italy",
        subRegion: "Matterhorn South Side",
        highlightIcon: "sunny",
        highlightText: "High-altitude sunny slopes",
        summaryLine: "Italian mountain pasta + great value",
        estimatedCostPerPerson: Math.min(1080, targetMax),
        fitLabel: "90% fit",
        votes: 0,
        aiSuggested: true,
      },
    ],
  },
  {
    id: "japan_loop",
    keywords: ["japan", "tokyo", "kyoto", "osaka", "shinkansen"],
    slugPrefix: "japan-loop",
    title: "Japan Foodie Loop 2026",
    windows: [
      {
        id: "win_1",
        label: "Window 1: Nov 10–20 (10 nights)",
        start: "2026-11-10",
        end: "2026-11-20",
        timezone: "JST",
        locked: true,
      },
      {
        id: "win_2",
        label: "Window 2: Nov 17–27 (10 nights)",
        start: "2026-11-17",
        end: "2026-11-27",
        timezone: "JST",
        locked: false,
      },
    ],
    buildDestinations: (targetMax) => [
      {
        id: "dest_tokyo_kyoto",
        name: "Tokyo → Kyoto → Osaka",
        subRegion: "Golden Culinary Corridor",
        highlightIcon: "restaurant",
        highlightText: "Izakayas + Nishiki Market",
        summaryLine: "Shinkansen rail loop + Machiya stay",
        estimatedCostPerPerson: Math.min(1650, targetMax),
        fitLabel: "Top Match",
        votes: 0,
        aiSuggested: true,
      },
      {
        id: "dest_kanazawa",
        name: "Kanazawa & Takayama",
        subRegion: "Japanese Alps & Sea of Japan",
        highlightIcon: "hiking",
        highlightText: "Omicho seafood + onsen ryokans",
        summaryLine: "Smaller crowds + heritage woodcraft",
        estimatedCostPerPerson: Math.min(1480, targetMax),
        fitLabel: "92% fit",
        votes: 0,
        aiSuggested: true,
      },
      {
        id: "dest_fukuoka",
        name: "Kyushu & Fukuoka",
        subRegion: "Ramen & Volcanic Springs",
        highlightIcon: "sunny",
        highlightText: "Yatai street stalls + Beppu",
        summaryLine: "Warm south + unbeatable food value",
        estimatedCostPerPerson: Math.min(1320, targetMax),
        fitLabel: "89% fit",
        votes: 0,
        aiSuggested: true,
      },
    ],
  },
];

const DEFAULT_PRESET: TripPreset = {
  id: "mediterranean",
  keywords: [],
  slugPrefix: "med-escape",
  title: "Sicily & Southern Europe 2026",
  windows: [
    {
      id: "win_1",
      label: "Window 1: Oct 10–19 (9 nights)",
      start: "2026-10-10",
      end: "2026-10-19",
      timezone: "CET",
      locked: true,
    },
    {
      id: "win_2",
      label: "Window 2: Oct 17–26 (9 nights)",
      start: "2026-10-17",
      end: "2026-10-26",
      timezone: "CET",
      locked: false,
    },
  ],
  buildDestinations: (targetMax) => [
    {
      id: "dest_sicily",
      name: "Sicily, Italy",
      subRegion: "Palermo & Val di Noto",
      highlightIcon: "sunny",
      highlightText: "23°C avg sea temp",
      summaryLine: "Market street food + coastal trails",
      estimatedCostPerPerson: Math.min(1100, targetMax),
      fitLabel: "Top Match",
      votes: 0,
      aiSuggested: true,
    },
    {
      id: "dest_crete",
      name: "Crete, Greece",
      subRegion: "Chania & Samaria",
      highlightIcon: "restaurant",
      highlightText: "Cretan farm tavernas",
      summaryLine: "Gorge hiking + crystal coves",
      estimatedCostPerPerson: Math.min(1050, targetMax),
      fitLabel: "94% fit",
      votes: 0,
      aiSuggested: true,
    },
    {
      id: "dest_mallorca",
      name: "Mallorca, Spain",
      subRegion: "Deià & Sóller",
      highlightIcon: "hiking",
      highlightText: "Tramuntana ridge walks",
      summaryLine: "Boutique fincas + calas",
      estimatedCostPerPerson: Math.min(1280, targetMax),
      fitLabel: "89% fit",
      votes: 0,
      aiSuggested: true,
    },
  ],
};

function parseBudgetMaxFromPrompt(prompt: string): number {
  // Prefer explicit currency/budget-prefixed figures so calendar years (e.g. "2026") are never misread
  const currencyMatches = Array.from(
    prompt.matchAll(/(?:€|\$|£|eur|usd|gbp|under|budget|max)\s*[€$£]?\s*(\d[\d,.]*)\s*(k)?/gi)
  );
  for (const m of currencyMatches) {
    const rawNum = parseFloat(m[1].replace(/,/g, ""));
    if (Number.isNaN(rawNum)) continue;
    const scaled = m[2] ? rawNum * 1000 : rawNum;
    if (scaled >= 150 && scaled <= 15000) {
      return Math.round(scaled);
    }
  }

  // Fallback: standalone numbers excluding likely calendar years (2020-2035)
  const fallbackMatches = Array.from(prompt.matchAll(/\b(\d[\d,.]*)\s*(k)?\b/gi));
  for (const m of fallbackMatches) {
    const rawNum = parseFloat(m[1].replace(/,/g, ""));
    if (Number.isNaN(rawNum)) continue;
    const scaled = m[2] ? rawNum * 1000 : rawNum;
    if (scaled >= 2020 && scaled <= 2035 && !m[2]) continue;
    if (scaled >= 200 && scaled <= 15000) {
      return Math.round(scaled);
    }
  }

  return 1300;
}

/**
 * Parses an organizer's natural-language trip prompt into structured Turn 2–5 cards.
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

  return NextResponse.json({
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
  });
}
