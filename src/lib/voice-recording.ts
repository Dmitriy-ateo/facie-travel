export const VOICE_MAX_DURATION_SEC = 60;
export const VOICE_MAX_BYTES = 4 * 1024 * 1024; // 4 MB

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
] as const;

const ALLOWED_BASE_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/m4a",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
]);

export function pickSupportedAudioMimeType(
  isTypeSupported?: (mime: string) => boolean
): string {
  if (typeof isTypeSupported !== "function") return "";
  for (const candidate of MIME_CANDIDATES) {
    try {
      if (isTypeSupported(candidate)) return candidate;
    } catch {
      // Ignore browser quirks when probing MIME codecs
    }
  }
  return "";
}

export function isAllowedAudioMimeType(rawMime: string): boolean {
  const base = rawMime.split(";")[0]?.trim().toLowerCase() || "";
  return ALLOWED_BASE_MIMES.has(base);
}

export function formatAudioDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function validateVoiceBlob(
  blob: { size: number; type?: string },
  durationSec: number
): { ok: true } | { ok: false; reason: "empty" | "too_large" | "too_long" } {
  if (!blob || blob.size <= 0) return { ok: false, reason: "empty" };
  if (blob.size > VOICE_MAX_BYTES) return { ok: false, reason: "too_large" };
  if (!Number.isFinite(durationSec) || durationSec > VOICE_MAX_DURATION_SEC + 1) {
    return { ok: false, reason: "too_long" };
  }
  return { ok: true };
}

/**
 * Normalizes spoken English & Ukrainian wake phrases ("Hey Facie ...", "OK Facie ...",
 * "Ей Фейсі ...") onto `@facie ...` so voice commands trigger the Co-Organizer reliably.
 */
export function normalizeVoiceWakePhrase(rawTranscript: string): string {
  const trimmed = rawTranscript.trim();
  if (!trimmed) return "";
  const wakeRe =
    /^(?:hey|ok|okay|hi|ей|окей|ок|привіт)?[\s,]*(?:facie|faci|фейсі|фесі)[\s,:.-]+(.+)$/iu;
  const match = trimmed.match(wakeRe);
  if (match?.[1]?.trim()) {
    return `@facie ${match[1].trim()}`;
  }
  return trimmed;
}

export function audioExtensionForMime(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase() || "";
  if (base.includes("mp4") || base.includes("m4a")) return "m4a";
  if (base.includes("ogg")) return "ogg";
  if (base.includes("mpeg")) return "mp3";
  if (base.includes("wav")) return "wav";
  return "webm";
}
