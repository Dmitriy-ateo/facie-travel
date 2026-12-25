"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Send, Square, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { TravelLoadingGif } from "@/components/ui/travel-loading-gif";
import { redactCardPanStrings } from "@/lib/consensus-math";
import {
  formatAudioDuration,
  normalizeVoiceWakePhrase,
  pickSupportedAudioMimeType,
  validateVoiceBlob,
  VOICE_MAX_DURATION_SEC,
} from "@/lib/voice-recording";

export interface RecordedVoiceDraft {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  previewUrl: string;
  transcript: string;
}

function VoiceReviewStrip({
  draft,
  transcribing,
  transcribeNote,
  sending,
  onTranscriptChange,
  onDiscard,
  onSend,
}: {
  draft: RecordedVoiceDraft;
  transcribing: boolean;
  transcribeNote: string | null;
  sending?: boolean;
  onTranscriptChange: (val: string) => void;
  onDiscard: () => void;
  onSend: () => void;
}) {
  const tChat = useTranslations("chat");
  return (
    <div className="w-full rounded-xl bg-surface-container-low/90 border border-outline-variant/70 p-2.5 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <audio src={draft.previewUrl} controls className="h-8 flex-1 min-w-0" />
        <span className="text-[11px] font-mono text-on-surface-variant shrink-0 tabular-nums">
          {formatAudioDuration(draft.durationSec)}
        </span>
      </div>

      {transcribing ? (
        <TravelLoadingGif label={tChat("voiceTranscribing")} size="sm" />
      ) : (
        <input
          type="text"
          value={draft.transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder={tChat("voiceTranscriptPlaceholder")}
          aria-label={tChat("voiceTranscriptPlaceholder")}
          className="w-full px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs text-on-surface focus:outline-none focus:border-secondary"
        />
      )}

      {transcribeNote && <p className="text-[10px] text-on-surface-variant">{transcribeNote}</p>}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-on-surface-variant hover:bg-surface-container cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{tChat("voiceDiscard")}</span>
        </button>
        <button
          type="button"
          disabled={sending || transcribing}
          onClick={onSend}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-3 h-3" aria-hidden="true" />
          <span>{tChat("voiceSend")}</span>
        </button>
      </div>
    </div>
  );
}

function VoiceRecordingBar({
  elapsedSec,
  onCancel,
  onStop,
}: {
  elapsedSec: number;
  onCancel: () => void;
  onStop: () => void;
}) {
  const tChat = useTranslations("chat");
  return (
    <div className="w-full rounded-xl bg-error-container/35 border border-error/30 px-3 py-2 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
        <span className="w-2.5 h-2.5 rounded-full bg-error animate-pulse shrink-0" aria-hidden="true" />
        <span className="font-mono tabular-nums">
          {formatAudioDuration(elapsedSec)} / {formatAudioDuration(VOICE_MAX_DURATION_SEC)}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          aria-label={tChat("voiceDiscard")}
          className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-error text-white text-[11px] font-semibold cursor-pointer"
        >
          <Square className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>{tChat("voiceStop")}</span>
        </button>
      </div>
    </div>
  );
}

export function VoiceRecorderControl({
  disabled,
  sending,
  onSendVoice,
  onError,
}: {
  disabled?: boolean;
  sending?: boolean;
  onSendVoice: (draft: RecordedVoiceDraft) => Promise<boolean> | boolean | void;
  onError?: (msg: string | null) => void;
}) {
  const tChat = useTranslations("chat");
  const locale = useLocale();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startMsRef = useRef<number>(0);
  const transcribeAbortRef = useRef<AbortController | null>(null);

  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeNote, setTranscribeNote] = useState<string | null>(null);
  const [draft, setDraft] = useState<RecordedVoiceDraft | null>(null);

  const stopTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopTracks();
      transcribeAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!draft?.previewUrl) return;
    const url = draft.previewUrl;
    return () => URL.revokeObjectURL(url);
  }, [draft?.previewUrl]);

  const transcribeBlob = async (blob: Blob) => {
    transcribeAbortRef.current?.abort();
    const controller = new AbortController();
    transcribeAbortRef.current = controller;
    setTranscribing(true);
    setTranscribeNote(null);

    try {
      const form = new FormData();
      form.append("audio", blob);
      form.append("locale", locale === "uk" ? "uk" : "en");
      const res = await fetch("/api/chat/transcribe", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as {
        transcript?: string;
        error?: string;
      } | null;
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setTranscribeNote(data?.error || tChat("voiceTranscribeUnavailable"));
        return;
      }
      const clean = redactCardPanStrings(normalizeVoiceWakePhrase(data?.transcript || ""));
      if (clean) {
        setDraft((prev) => (prev ? { ...prev, transcript: clean } : prev));
      }
    } catch {
      if (!controller.signal.aborted) {
        setTranscribeNote(tChat("voiceTranscribeUnavailable"));
      }
    } finally {
      if (!controller.signal.aborted) setTranscribing(false);
    }
  };

  const stopRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") rec.stop();
  };

  const cancelRecording = () => {
    chunksRef.current = [];
    const rec = recorderRef.current;
    if (rec) {
      rec.onstop = null;
      if (rec.state !== "inactive") rec.stop();
    }
    stopTracks();
    setRecording(false);
    setElapsedSec(0);
    onError?.(null);
  };

  const startRecording = async () => {
    if (disabled || recording || sending) return;
    onError?.(null);
    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onError?.(tChat("voiceUnsupported"));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickSupportedAudioMimeType(
        typeof MediaRecorder.isTypeSupported === "function"
          ? (m) => MediaRecorder.isTypeSupported(m)
          : undefined
      );
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      streamRef.current = stream;
      recorderRef.current = recorder;
      startMsRef.current = Date.now();
      setElapsedSec(0);
      setDraft(null);
      setTranscribeNote(null);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const durationSec = Math.max(0.5, (Date.now() - startMsRef.current) / 1000);
        const resolvedMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: resolvedMime });
        chunksRef.current = [];
        stopTracks();
        setRecording(false);

        const validation = validateVoiceBlob(blob, durationSec);
        if (!validation.ok) {
          onError?.(
            validation.reason === "too_large"
              ? tChat("voiceTooLarge")
              : tChat("voiceRecordFailed")
          );
          return;
        }
        const previewUrl = URL.createObjectURL(blob);
        setDraft({ blob, mimeType: resolvedMime, durationSec, previewUrl, transcript: "" });
        void transcribeBlob(blob);
      };

      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        const sec = (Date.now() - startMsRef.current) / 1000;
        setElapsedSec(sec);
        if (sec >= VOICE_MAX_DURATION_SEC) stopRecording();
      }, 250);
    } catch {
      stopTracks();
      onError?.(tChat("voiceMicDenied"));
    }
  };

  const handleDiscard = () => {
    transcribeAbortRef.current?.abort();
    setTranscribing(false);
    setTranscribeNote(null);
    setDraft(null);
  };

  const handleConfirmSend = async () => {
    if (!draft || sending) return;
    const toSend: RecordedVoiceDraft = {
      ...draft,
      transcript: redactCardPanStrings(normalizeVoiceWakePhrase(draft.transcript.trim())),
    };
    const ok = await onSendVoice(toSend);
    if (ok !== false) handleDiscard();
  };

  if (draft) {
    return (
      <VoiceReviewStrip
        draft={draft}
        transcribing={transcribing}
        transcribeNote={transcribeNote}
        sending={sending}
        onTranscriptChange={(val) =>
          setDraft((prev) => (prev ? { ...prev, transcript: val } : prev))
        }
        onDiscard={handleDiscard}
        onSend={() => void handleConfirmSend()}
      />
    );
  }

  if (recording) {
    return (
      <VoiceRecordingBar
        elapsedSec={elapsedSec}
        onCancel={cancelRecording}
        onStop={stopRecording}
      />
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || sending}
      onClick={() => void startRecording()}
      title={tChat("voiceRecordTooltip")}
      aria-label={tChat("voiceRecordTooltip")}
      className="h-9 w-9 rounded-xl bg-surface-container-low text-on-surface-variant hover:text-primary hover:bg-surface-container flex items-center justify-center transition-colors disabled:opacity-45 cursor-pointer shrink-0"
    >
      <Mic className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}
