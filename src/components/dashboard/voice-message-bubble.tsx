"use client";

import { useQuery } from "convex/react";
import { Pause, Play, Volume2 } from "lucide-react";
import { useRef, useState } from "react";
import { getPrivateFileUrlRef, isConvexDocumentId } from "@/lib/convex-sync";
import { formatAudioDuration } from "@/lib/voice-recording";

export function VoiceMessageBubble({
  tripConvexId,
  audioFileId,
  durationSec,
  transcript,
  isMe,
}: {
  tripConvexId?: string;
  audioFileId: string;
  durationSec?: number;
  transcript?: string;
  isMe: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const canQuery = isConvexDocumentId(tripConvexId) && Boolean(audioFileId);
  const audioUrl = useQuery(
    getPrivateFileUrlRef,
    canQuery ? { tripId: tripConvexId as string, storageId: audioFileId } : "skip"
  );

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (playing) {
      el.pause();
    } else {
      void el.play().catch(() => setPlaying(false));
    }
  };

  return (
    <div className="space-y-1.5 min-w-[180px] max-w-[260px]">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!audioUrl}
          onClick={togglePlay}
          aria-label={playing ? "Pause voice message" : "Play voice message"}
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 ${
            isMe ? "bg-white/20 text-white hover:bg-white/30" : "bg-primary/10 text-primary hover:bg-primary/20"
          }`}
        >
          {playing ? (
            <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className={`h-1.5 rounded-full overflow-hidden ${isMe ? "bg-white/25" : "bg-outline-variant/60"}`}>
            <div
              className={`h-full transition-all ${isMe ? "bg-white" : "bg-secondary"}`}
              style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
            />
          </div>
        </div>

        <span className={`text-[10px] font-mono tabular-nums shrink-0 ${isMe ? "text-white/85" : "text-on-surface-variant"}`}>
          {formatAudioDuration(durationSec ?? 0)}
        </span>
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setProgress(0);
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const total =
              Number.isFinite(el.duration) && el.duration > 0 ? el.duration : (durationSec ?? 0);
            if (total > 0) setProgress(Math.min(1, el.currentTime / total));
          }}
        />
      )}

      {transcript ? (
        <p className={`text-[11px] leading-snug ${isMe ? "text-white/90" : "text-on-surface-variant"}`}>
          {transcript}
        </p>
      ) : (
        <div className={`inline-flex items-center gap-1 text-[10px] ${isMe ? "text-white/75" : "text-on-surface-variant"}`}>
          <Volume2 className="w-3 h-3" aria-hidden="true" />
          <span>Voice note</span>
        </div>
      )}
    </div>
  );
}
