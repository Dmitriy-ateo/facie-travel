"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { BadgeCheck, CalendarDays, Check, ChevronRight, Download, Share2 } from "lucide-react";
import {
  ConstraintMatrixCard,
  ParticipantRosterCard,
  ReadinessRibbon,
} from "@/components/dashboard/participants-sections";
import { useFacieStore } from "@/lib/store";
import { maskRosterForViewer } from "@/lib/consensus-math";
import { copyToClipboard } from "@/lib/clipboard";
import { buildShortInviteUrl, getTripInviteCode } from "@/lib/short-code";

export default function RoomParticipantsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const { getTripBySlug, currentUser } = useFacieStore();
  const trip = getTripBySlug(slug);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const participants = useMemo(() => trip?.participants ?? [], [trip?.participants]);

  // CRITICAL BA/PRIVACY GUARDRAIL: strictly mask budgetMaxPrivate for all users except caller
  const maskedRoster = useMemo(
    () => maskRosterForViewer(participants, currentUser.userId),
    [participants, currentUser.userId]
  );

  const dietarySummary = useMemo(() => {
    const tags: { name: string; tag: string }[] = [];
    for (const p of participants) {
      for (const tag of p.dietaryTags) {
        tags.push({ name: p.name.split(" ")[0], tag });
      }
    }
    return tags;
  }, [participants]);

  if (!trip) return null;

  const totalDeposits = participants.reduce((s, p) => s + p.depositPaid, 0);
  const driversCount = participants.filter((p) => p.isDriver).length;

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(buildShortInviteUrl(getTripInviteCode(trip)));
    if (ok) {
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1 text-xs text-on-surface-variant">
            <span>Trips</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span>{trip.regionLabel}</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-on-surface font-semibold">{trip.title}</span>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap mt-1">
            <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
              Expedition Roster &amp; Consensus
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
              <BadgeCheck className="w-3.5 h-3.5" />
              {trip.participants.length} / {trip.expectedGroupSize} Locked
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface-variant text-[11px] font-semibold">
              <CalendarDays className="w-3.5 h-3.5" />
              {trip.dateRangeLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-sandstone transition-colors font-display text-xs font-semibold"
          >
            {copiedInvite ? (
              <Check className="w-4 h-4 text-secondary" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>{copiedInvite ? "Invite Link Copied!" : "Invite Guest"}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-white hover:bg-primary transition-colors font-display text-xs font-semibold shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Export Manifest</span>
          </button>
        </div>
      </div>

      <ReadinessRibbon trip={trip} />

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-lg font-semibold text-on-surface">
            Confirmed Roster ({maskedRoster.length})
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface text-[11px] font-semibold">
            Deposit: €{totalDeposits.toLocaleString("en-US")} pooled
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-on-surface-variant">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-tertiary" /> {maskedRoster.length} Confirmed
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-secondary-container" /> {driversCount} Drivers
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {maskedRoster.map((member) => (
          <ParticipantRosterCard key={member.userId} member={member} />
        ))}
      </div>

      <ConstraintMatrixCard trip={trip} dietarySummary={dietarySummary} />
    </div>
  );
}
