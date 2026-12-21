"use client";

import { useConvex, useQuery } from "convex/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { PlaneTakeoff } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { InviteeChatDialog } from "@/components/onboarding/invitee-chat-dialog";
import {
  getInvitePreviewRef,
  syncInviteOpenToConvex,
  type InvitePreviewPayload,
} from "@/lib/convex-sync";
import { formatHostDisplayName, formatHostFirstName } from "@/lib/invitee-agent";
import { useFacieStore } from "@/lib/store";
import type { TripRoom } from "@/lib/types";

const HAS_CONVEX = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

function mapPreviewToTripRoom(preview: InvitePreviewPayload): TripRoom {
  const firstWindow = preview.candidateWindows[0];
  const topDest = preview.destinationCandidates[0];
  const hostDisplay = formatHostDisplayName(preview.organizerName);
  return {
    convexId: preview.tripId,
    slug: preview.inviteSlug,
    shortCode: preview.shortCode,
    title: preview.title,
    regionLabel: topDest?.subRegion || "Group Trip",
    locationSummary: topDest?.name || preview.title,
    dateRangeLabel: firstWindow?.label || "Dates TBD",
    nightsCount: 5,
    synopsis: preview.hostNote || `Join ${preview.title} on Facie Travel.`,
    coverGradient: "from-[#00355F] via-[#0F4C81] to-[#006C53]",
    organizerId: "organizer",
    organizerName: hostDisplay,
    hostNote: preview.hostNote || `Welcome to ${preview.title}!`,
    expectedGroupSize: preview.expectedGroupSize,
    status: "onboarding",
    currency: preview.budgetRule.currency,
    tripBriefPrompt: preview.title,
    candidateWindows: preview.candidateWindows,
    destinationCandidates: preview.destinationCandidates,
    allowDestinationWriteIns: preview.allowDestinationWriteIns,
    budgetRule: {
      ...preview.budgetRule,
      floorCapComputed: preview.budgetRule.targetRangeMax,
    },
    participants: preview.onboardedFirstNames.map((firstName, idx) => {
      const safeFirst =
        firstName.trim().toLowerCase() === "trip" && idx === 0 ? "Host" : firstName.trim() || "Guest";
      return {
        userId: `preview_${idx}`,
        name: safeFirst,
        initials: safeFirst.slice(0, 2).toUpperCase(),
        role: idx === 0 ? "organizer" : "member",
        roleBadge: idx === 0 ? "Organizer" : "Member",
        depositPaid: 0,
        quizCompleted: true,
        selectedWindowIds: [],
        availability: [],
        votedDestinationIds: [],
        travelVibe: [],
        dietaryTags: [],
      };
    }),
    itinerary: [],
    bookings: [],
    transportLegs: [],
    polls: [],
    milestones: [],
    expenses: [],
    settlements: [],
    messages: [],
  };
}

function ConvexInviteLoader({
  slug,
  onRender,
}: {
  slug: string;
  onRender: (trip: TripRoom | null, loading: boolean) => React.ReactNode;
}) {
  const convex = useConvex();
  const preview = useQuery(getInvitePreviewRef, slug ? { inviteSlug: slug } : "skip");
  const mapped = useMemo(() => (preview ? mapPreviewToTripRoom(preview) : null), [preview]);

  // Funnel (Acquisition KPI): record `invite_opened` once per invite load — the server
  // applies a 1 h dedup window, so `useQuery` refires cannot inflate the count.
  const trackedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!preview || trackedRef.current === preview.inviteSlug) return;
    trackedRef.current = preview.inviteSlug;
    syncInviteOpenToConvex(convex, preview.inviteSlug || slug);
  }, [preview, convex, slug]);

  return <>{onRender(mapped, preview === undefined)}</>;
}

function InvitePageBody({
  trip,
  loading,
}: {
  trip: TripRoom | null;
  loading: boolean;
}) {
  const [started, setStarted] = useState(false);

  if (loading) {
    return (
      <main className="w-full flex-1 py-16 flex flex-col items-center justify-center px-4 text-center">
        <p className="font-display text-lg font-semibold text-on-surface">
          Loading trip invite...
        </p>
      </main>
    );
  }

  if (!trip) {
    return (
      <main className="w-full flex-1 py-16 flex flex-col items-center justify-center px-4 text-center gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-on-surface">
          Trip invite not found
        </h1>
        <p className="text-sm text-on-surface-variant max-w-md">
          This invite link may have been removed by the organizer or does not exist.
        </p>
        <Link
          href="/"
          className="px-4 py-2 rounded-lg bg-primary-container text-white text-sm font-semibold hover:bg-primary transition-colors"
        >
          Plan a new trip
        </Link>
      </main>
    );
  }

  return (
    <main className="w-full flex-1 flex flex-col items-center min-h-[calc(100dvh-4rem)]">
      <div
        className={`w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col flex-1 transition-all duration-300 ${
          started ? "py-5 gap-4" : "justify-center py-10 gap-6"
        }`}
      >
        {started ? (
          <h1 className="sr-only">
            {formatHostFirstName(trip.organizerName)} invited you to {trip.title}
          </h1>
        ) : (
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-lowest/90 border border-border-stone/70 shadow-xs text-on-surface-variant text-xs font-semibold">
              <PlaneTakeoff className="w-3.5 h-3.5 text-primary" />
              <span>60-Second Group Alignment</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-on-surface tracking-tight leading-[1.12]">
              {formatHostFirstName(trip.organizerName)} invited you to {trip.title}
            </h1>

            <p className="text-on-surface-variant text-sm sm:text-base leading-relaxed">
              {trip.dateRangeLabel} · Chat with Facie step by step in under a minute to align
              dates, destinations, and your private floor-bound budget cap.
            </p>
          </div>
        )}

        <InviteeChatDialog trip={trip} started={started} onStartedChange={setStarted} />
      </div>
    </main>
  );
}

export default function InvitePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const { getTripBySlug } = useFacieStore();
  const localTrip = useMemo(() => (slug ? getTripBySlug(slug) ?? null : null), [getTripBySlug, slug]);

  return (
    <div className="facie-ambient-canvas min-h-dvh w-full flex flex-col">
      <PublicHeader
        badgeText="Onboarding"
        secondaryLink={{ label: "Create Trip", href: "/" }}
      />

      {localTrip || !HAS_CONVEX ? (
        <InvitePageBody trip={localTrip} loading={false} />
      ) : (
        <ConvexInviteLoader
          slug={slug}
          onRender={(remoteTrip, loading) => <InvitePageBody trip={remoteTrip} loading={loading} />}
        />
      )}

      <PublicFooter />
    </div>
  );
}
