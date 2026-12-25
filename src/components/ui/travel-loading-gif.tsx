"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

export interface TravelLoadingGifItem {
  src: string;
  width: number;
  height: number;
}

export const TRAVEL_LOADING_GIFS: readonly TravelLoadingGifItem[] = [
  { src: "/media/loading/paper-plane.gif", width: 220, height: 96 },
  { src: "/media/loading/route-pins.gif", width: 220, height: 96 },
  { src: "/media/loading/compass-spin.gif", width: 112, height: 112 },
  { src: "/media/loading/globe-orbit.gif", width: 132, height: 116 },
];

let nextGifCursor = 0;

function pickNextGifIndex(): number {
  const idx = nextGifCursor % TRAVEL_LOADING_GIFS.length;
  nextGifCursor = (nextGifCursor + 1) % TRAVEL_LOADING_GIFS.length;
  return idx;
}

export function TravelLoadingGif({
  label,
  size = "sm",
  rotateMs = 2800,
  announce = true,
}: {
  label: string;
  size?: "sm" | "md";
  rotateMs?: number;
  announce?: boolean;
}) {
  const [index, setIndex] = useState<number>(() => pickNextGifIndex());

  useEffect(() => {
    if (rotateMs <= 0) return;
    const timer = window.setInterval(() => {
      setIndex(pickNextGifIndex());
    }, rotateMs);
    return () => window.clearInterval(timer);
  }, [rotateMs]);

  const item = TRAVEL_LOADING_GIFS[index] ?? TRAVEL_LOADING_GIFS[0];
  const sizeClass = size === "md" ? "h-12 max-w-[112px]" : "h-8 max-w-[74px]";

  return (
    <div
      role={announce ? "status" : undefined}
      aria-live={announce ? "polite" : undefined}
      className="inline-flex items-center gap-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 pl-1.5 pr-3 py-1 text-xs font-medium text-on-surface"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.src}
        alt=""
        width={item.width}
        height={item.height}
        aria-hidden="true"
        className={`${sizeClass} w-auto rounded-lg object-contain shrink-0 motion-reduce:hidden`}
      />
      <Sparkles
        className="hidden motion-reduce:inline-flex w-3.5 h-3.5 text-secondary shrink-0"
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
    </div>
  );
}
