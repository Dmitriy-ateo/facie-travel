import { NextResponse, type NextRequest } from "next/server";
import { redactCardPanStrings } from "@/lib/consensus-math";
import {
  audioExtensionForMime,
  isAllowedAudioMimeType,
  normalizeVoiceWakePhrase,
  VOICE_MAX_BYTES,
} from "@/lib/voice-recording";

function resolveTranscriptionEndpoint(): { url: string; apiKey: string | null; model: string } {
  const openAiKey = process.env.OPENAI_API_KEY?.trim() || "";
  const gatewayKey = process.env.VERCEL_AI_GATEWAY_KEY?.trim() || "";
  const customUrl = process.env.FACIE_TRANSCRIBE_URL?.trim() || "";

  if (customUrl && (openAiKey || gatewayKey)) {
    return {
      url: customUrl,
      apiKey: openAiKey || gatewayKey,
      model: process.env.FACIE_TRANSCRIBE_MODEL || "whisper-1",
    };
  }
  if (openAiKey) {
    return {
      url: "https://api.openai.com/v1/audio/transcriptions",
      apiKey: openAiKey,
      model: process.env.FACIE_TRANSCRIBE_MODEL || "whisper-1",
    };
  }
  if (gatewayKey) {
    const base = (process.env.VERCEL_AI_GATEWAY_URL || "https://ai-gateway.vercel.sh/v1")
      .trim()
      .replace(/\/+$/, "")
      .replace(/\/chat\/completions$/, "");
    return {
      url: `${base}/audio/transcriptions`,
      apiKey: gatewayKey,
      model: process.env.FACIE_TRANSCRIBE_MODEL || "openai/whisper-1",
    };
  }
  return { url: "", apiKey: null, model: "whisper-1" };
}

function validateAudioFormData(
  formData: FormData | null
):
  | { ok: true; blob: Blob; mimeType: string; language?: "en" | "uk" }
  | { ok: false; error: string; status: number } {
  const audioEntry = formData?.get("audio");
  if (!(audioEntry instanceof Blob) || audioEntry.size <= 0) {
    return { ok: false, error: "Please provide a non-empty audio recording.", status: 400 };
  }
  if (audioEntry.size > VOICE_MAX_BYTES) {
    return { ok: false, error: "Voice note exceeds the 4 MB limit.", status: 413 };
  }
  const mimeType = audioEntry.type || "audio/webm";
  if (!isAllowedAudioMimeType(mimeType)) {
    return { ok: false, error: "Unsupported audio format.", status: 415 };
  }
  const localeHint = formData?.get("locale");
  const language = localeHint === "uk" || localeHint === "en" ? localeHint : undefined;
  return { ok: true, blob: audioEntry, mimeType, language };
}

const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;
const rateBuckets = new Map<string, number[]>();

function isSameOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

function isRateLimited(request: NextRequest): boolean {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const now = Date.now();
  const recent = (rateBuckets.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) return true;
  recent.push(now);
  rateBuckets.set(ip, recent);
  return false;
}

/**
 * Transcribes short trip-chat voice notes (<= 60s / 4 MB) via Whisper-compatible API.
 * Always scrubs card PAN digits before returning transcripts.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginAllowed(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  if (isRateLimited(request)) {
    return NextResponse.json(
      { error: "Too many voice transcription requests. Please wait a moment." },
      { status: 429 }
    );
  }
  const validated = validateAudioFormData(await request.formData().catch(() => null));
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: validated.status });
  }

  const { url, apiKey, model } = resolveTranscriptionEndpoint();
  if (!apiKey || !url) {
    return NextResponse.json(
      { error: "Voice transcription is not configured on this server." },
      { status: 503 }
    );
  }

  const upstream = new FormData();
  upstream.append("file", validated.blob, `voice-note.${audioExtensionForMime(validated.mimeType)}`);
  upstream.append("model", model);
  if (validated.language) upstream.append("language", validated.language);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: upstream,
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[chat/transcribe] Upstream error:", res.status, errText);
      return NextResponse.json(
        { error: "Could not transcribe this voice note right now." },
        { status: 503 }
      );
    }

    const payload = (await res.json().catch(() => null)) as {
      text?: string;
      language?: string;
    } | null;
    const rawText = typeof payload?.text === "string" ? payload.text : "";
    const redacted = redactCardPanStrings(normalizeVoiceWakePhrase(rawText)).slice(0, 2000);
    return NextResponse.json({
      transcript: redacted,
      language: typeof payload?.language === "string" ? payload.language : validated.language || null,
    });
  } catch (err) {
    console.error("[chat/transcribe] Exception:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Transcription timed out or could not be reached." },
      { status: 503 }
    );
  }
}
