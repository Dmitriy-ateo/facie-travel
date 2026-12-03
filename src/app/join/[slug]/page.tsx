"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { PlaneTakeoff } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { InviteeChatDialog } from "@/components/onboarding/invitee-chat-dialog";
import { getInvitePreviewRef, type InvitePreviewPayload } from "@/lib/convex-sync";
import { useFacieStore } from "@/lib/store";
import type { TripRoom } from "@/lib/types";

const HAS_CONVEX = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

const PLACEHOLDER_HOST_NAMES = new Set(["trip organizer", "your friend", "organizer", ""]);

function formatHostDisplayName(rawName: string): string {
  const clean = rawName.trim();
  if (PLACEHOLDER_HOST_NAMES.has(clean.toLowerCase())) {
    return "Your friend";
  }
  return clean;
}

function formatHostFirstName(rawName: string): string {
  const display = formatHostDisplayName(rawName);
  return display === "Your friend" ? display : display.split(" ")[0];
}

function mapPreviewToTripRoom(preview: InvitePreviewPayload): TripRoom {
  const firstWindow = preview.candidateWindows[0];
  const topDest = preview.destinationCandidates[0];
  const hostDisplay = formatHostDisplayName(preview.organizerName);
  return {
    convexId: preview.tripId,
    slug: preview.inviteSlug,
    title: preview.title,
    regionLabel: topDest?.subRegion || "Group Trip",
    locationSummary: topDest?.name || preview.title,
    dateRangeLabel: firstWindow?.label || "Dates TBD",
    nightsCount: 5,
    synopsis: preview.hostNote || `Join ${preview.title} on Facie Travel.`,
    coverGradient: "from-[#1c5e56] via-[#006b5d] to-[#a13e27]",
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
  const preview = useQuery(getInvitePreviewRef, slug ? { inviteSlug: slug } : "skip");
  const mapped = useMemo(() => (preview ? mapPreviewToTripRoom(preview) : null), [preview]);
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
      <main className="w-full flex-1 pt-24 pb-16 flex flex-col items-center justify-center bg-surface px-4 text-center">
        <p className="font-display text-lg font-semibold text-on-surface">
          Loading trip invite...
        </p>
      </main>
    );
  }

  if (!trip) {
    return (
      <main className="w-full flex-1 pt-24 pb-16 flex flex-col items-center justify-center bg-surface px-4 text-center gap-4">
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
    <main className="facie-ambient-canvas w-full flex-1 pt-16 flex flex-col items-center">
      <div
        className={`w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col flex-1 transition-all duration-300 ${
          started ? "py-5 gap-4" : "justify-center py-10 gap-6"
        }`}
      >
        <div className="text-center">
          {!started && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-fixed/60 border border-primary-container/30 text-on-primary-fixed text-[11px] font-semibold mb-4">
              <PlaneTakeoff className="w-3.5 h-3.5 text-primary" />
              <span>60-Second Group Alignment</span>
            </div>
          )}

          <h1
            className={`font-display text-on-surface font-bold tracking-tight transition-all ${
              started ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"
            }`}
          >
            {formatHostFirstName(trip.organizerName)} invited you to {trip.title}
          </h1>

          {!started && (
            <p className="mt-2 text-on-surface-variant text-sm sm:text-[15px] max-w-2xl mx-auto">
              {trip.dateRangeLabel} · Chat with Facie step by step in under a minute to align
              dates, destinations, and your private floor-bound budget cap.
            </p>
          )}
        </div>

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
    <>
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
    </>
  );
}
