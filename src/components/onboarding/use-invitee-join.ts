"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type InviteeJoinState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "redirecting" }
  | { status: "error"; message: string };

/** Short pause so the invitee sees the "Welcome to the trip room!" confirmation before navigating. */
const REDIRECT_DELAY_MS = 1200;

function toJoinErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  // Convex wraps server errors as "[CONVEX M(...)] ... Uncaught Error: <message>"
  const cleaned = raw.split("Uncaught Error:").pop()?.split("\n")[0]?.trim();
  return cleaned || "We couldn't save your answers. Please try again.";
}

/**
 * Persists the invitee's onboarding (awaiting the Convex write so the room exists
 * in `listMyTrips`) and then redirects to `/dashboard/rooms/[slug]`.
 */
export function useInviteeJoinRedirect(slug: string) {
  const router = useRouter();
  const [joinState, setJoinState] = useState<InviteeJoinState>({ status: "idle" });
  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const roomPath = `/dashboard/rooms/${encodeURIComponent(slug)}`;

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const joinAndRedirect = useCallback(
    async (persist: () => Promise<void>) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setJoinState({ status: "saving" });
      try {
        await persist();
        setJoinState({ status: "redirecting" });
        router.prefetch(roomPath);
        timerRef.current = window.setTimeout(() => router.push(roomPath), REDIRECT_DELAY_MS);
      } catch (err) {
        setJoinState({ status: "error", message: toJoinErrorMessage(err) });
      } finally {
        inFlightRef.current = false;
      }
    },
    [router, roomPath]
  );

  return { joinState, joinAndRedirect, roomPath };
}
