import { describe, expect, it } from "vitest";
import {
  audioExtensionForMime,
  formatAudioDuration,
  isAllowedAudioMimeType,
  normalizeVoiceWakePhrase,
  pickSupportedAudioMimeType,
  validateVoiceBlob,
  VOICE_MAX_BYTES,
  VOICE_MAX_DURATION_SEC,
} from "@/lib/voice-recording";

describe("voice-recording helpers", () => {
  it("formats durations cleanly and clamps invalid values", () => {
    expect(formatAudioDuration(0)).toBe("0:00");
    expect(formatAudioDuration(7.4)).toBe("0:07");
    expect(formatAudioDuration(60)).toBe("1:00");
    expect(formatAudioDuration(125)).toBe("2:05");
    expect(formatAudioDuration(-3)).toBe("0:00");
    expect(formatAudioDuration(Number.NaN)).toBe("0:00");
  });

  it("picks the first supported MIME codec", () => {
    expect(pickSupportedAudioMimeType((m) => m === "audio/mp4")).toBe("audio/mp4");
    expect(pickSupportedAudioMimeType((m) => m.startsWith("audio/webm"))).toBe(
      "audio/webm;codecs=opus"
    );
    expect(pickSupportedAudioMimeType(() => false)).toBe("");
    expect(pickSupportedAudioMimeType(undefined)).toBe("");
  });

  it("validates audio blob size, emptiness, and max duration", () => {
    expect(validateVoiceBlob({ size: 0 }, 3)).toEqual({ ok: false, reason: "empty" });
    expect(validateVoiceBlob({ size: VOICE_MAX_BYTES + 1 }, 5)).toEqual({
      ok: false,
      reason: "too_large",
    });
    expect(validateVoiceBlob({ size: 1024 }, VOICE_MAX_DURATION_SEC + 5)).toEqual({
      ok: false,
      reason: "too_long",
    });
    expect(validateVoiceBlob({ size: 2048 }, 12)).toEqual({ ok: true });
  });

  it("validates MIME allowlist and maps file extensions", () => {
    expect(isAllowedAudioMimeType("audio/webm;codecs=opus")).toBe(true);
    expect(isAllowedAudioMimeType("audio/mp4")).toBe(true);
    expect(isAllowedAudioMimeType("video/mp4")).toBe(false);
    expect(audioExtensionForMime("audio/mp4")).toBe("m4a");
    expect(audioExtensionForMime("audio/webm;codecs=opus")).toBe("webm");
    expect(audioExtensionForMime("audio/ogg")).toBe("ogg");
  });

  it("normalizes EN and UA wake phrases onto @facie", () => {
    expect(normalizeVoiceWakePhrase("Hey Facie, find dinner near the port")).toBe(
      "@facie find dinner near the port"
    );
    expect(normalizeVoiceWakePhrase("OK facie suggest a beach")).toBe("@facie suggest a beach");
    expect(normalizeVoiceWakePhrase("Ей Фейсі знайди вечерю")).toBe("@facie знайди вечерю");
    expect(normalizeVoiceWakePhrase("I paid 40 euros for taxi")).toBe(
      "I paid 40 euros for taxi"
    );
  });
});
