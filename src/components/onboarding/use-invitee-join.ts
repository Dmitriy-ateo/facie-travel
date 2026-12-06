"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toJoinErrorMessage } from "@/lib/join-error";

export type InviteeJoinState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "redirecting" }
  | { status: "error"; message: string };

/** Short pause so the invitee sees the "Welcome to the trip room!" confirmation before navigating. */
const REDIRECT_DELAY_MS = 1200;

/**
 * Persists the invitee's onboarding (awaiting the Convex write so the room exists
 * in `listMyTrips`) and then redirects to `/dashboard/rooms/[slug]`.
 */
export function useInviteeJoinRedirect(slug: string) {
  const router = useRouter();
  const [joinState, setJoinState] = useState<InviteeJoinState>({ status: "idle" });
  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const cancelledRef = useRef(false);
  const roomPath = `/dashboard/rooms/${encodeURIComponent(slug)}`;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const joinAndRedirect = useCallback(
    async (persist: () => Promise<void>) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      cancelledRef.current = false;
      clearTimer();
      setJoinState({ status: "saving" });
      try {
        await persist();
        if (cancelledRef.current) return;
        setJoinState({ status: "redirecting" });
        router.prefetch(roomPath);
        timerRef.current = window.setTimeout(() => router.push(roomPath), REDIRECT_DELAY_MS);
      } catch (err) {
        if (!cancelledRef.current) {
          setJoinState({ status: "error", message: toJoinErrorMessage(err) });
        }
      } finally {
        inFlightRef.current = false;
      }
    },
    [router, roomPath, clearTimer]
  );

  /** Aborts a pending auto-redirect (e.g. when the invitee chooses "Start over"). */
  const cancelJoin = useCallback(() => {
    cancelledRef.current = true;
    clearTimer();
    setJoinState({ status: "idle" });
  }, [clearTimer]);

  return { joinState, joinAndRedirect, cancelJoin, roomPath };
}
