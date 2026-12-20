"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { SharedExpensesOverviewCard } from "@/components/dashboard/expenses/shared-expenses-overview-card";
import { RoomHighlightsSection } from "@/components/dashboard/room-overview-highlights";
import {
  RoomGuidedChecklist,
  RoomOverviewHero,
} from "@/components/dashboard/room-overview-sections";
import { copyToClipboard } from "@/lib/clipboard";
import { buildRoomChecklist } from "@/lib/room-overview-guide";
import { useFacieStore } from "@/lib/store";
import { buildShortInviteUrl, getTripInviteCode } from "@/lib/trip-card-display";

export default function RoomOverviewPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const { getTripBySlug, currentUser } = useFacieStore();
  const [copiedInvite, setCopiedInvite] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const trip = getTripBySlug(slug);
  if (!trip) return null;

  const basePath = `/dashboard/rooms/${encodeURIComponent(trip.slug)}`;
  const inviteCode = getTripInviteCode(trip);
  const checklist = buildRoomChecklist(trip, basePath);

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(buildShortInviteUrl(inviteCode));
    if (ok) {
      setCopiedInvite(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <RoomOverviewHero
        trip={trip}
        currentUser={currentUser}
        checklist={checklist}
        copiedInvite={copiedInvite}
        onCopyInvite={() => void handleCopyInvite()}
      />

      <RoomGuidedChecklist
        inviteCode={inviteCode}
        checklist={checklist}
        copiedInvite={copiedInvite}
        onCopyInvite={() => void handleCopyInvite()}
      />

      <RoomHighlightsSection trip={trip} basePath={basePath} />

      <SharedExpensesOverviewCard
        trip={trip}
        basePath={basePath}
        currentUserId={currentUser.userId}
        currentUserName={currentUser.name}
      />
    </div>
  );
}
