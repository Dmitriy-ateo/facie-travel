"use client";

import { useEffect, useRef, useState } from "react";

const MASK_STYLE = {
  WebkitMaskImage:
    "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.18) 18%, rgba(0,0,0,0.88) 48%, black 75%)",
  maskImage:
    "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.18) 18%, rgba(0,0,0,0.88) 48%, black 75%)",
};

/**
 * Lazy-loaded, muted, looping footer background video with instant WebP poster fallback.
 * Defers downloading `/media/footer_bg.mp4` until the footer nears the viewport and
 * respects `prefers-reduced-motion: reduce`.
 */
export function FooterVideoBackground() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoadVideo, setShouldLoadVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldLoadVideo(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadVideo(true);
          observer.disconnect();
        }
      },
      { rootMargin: "280px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center overflow-hidden"
    >
      <div className="relative w-full max-w-6xl h-[240px] sm:h-[340px] lg:h-[400px]" style={MASK_STYLE}>
        {/* Instant WebP fallback shown while video is lazy-loading or under reduced motion */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/media/footer_bg.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-cover object-bottom brightness-[1.05] contrast-[1.04] mix-blend-multiply transition-opacity duration-700 ${
            videoReady ? "opacity-0" : "opacity-85"
          }`}
        />

        {shouldLoadVideo && (
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            poster="/media/footer_bg.webp"
            onCanPlay={() => setVideoReady(true)}
            onPlaying={() => setVideoReady(true)}
            className={`absolute inset-0 w-full h-full object-cover object-bottom brightness-[1.05] contrast-[1.04] mix-blend-multiply transition-opacity duration-700 ${
              videoReady ? "opacity-85" : "opacity-0"
            }`}
          >
            <source src="/media/footer_bg.mp4" type="video/mp4" />
          </video>
        )}
      </div>
    </div>
  );
}
