"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Link2, Printer, Users } from "lucide-react";
import {
  GroupAlignmentCard,
  ParticipantRow,
  PendingInviteRow,
} from "@/components/dashboard/participants-sections";
import { copyToClipboard } from "@/lib/clipboard";
import { buildParticipantsSummary } from "@/lib/participants-summary";
import { buildShortInviteUrl, getTripInviteCode } from "@/lib/short-code";
import { useFacieStore } from "@/lib/store";

export default function RoomParticipantsPage() {
  const t = useTranslations("participants");
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const { getTripBySlug, currentUser } = useFacieStore();
  const trip = getTripBySlug(slug);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const summary = useMemo(
    () => (trip ? buildParticipantsSummary(trip, currentUser) : null),
    [trip, currentUser]
  );

  const destinationNamesById = useMemo(
    () =>
      new Map(
        (trip?.destinationCandidates ?? []).map((d) => [d.id, d.name.split(",")[0].trim()])
      ),
    [trip?.destinationCandidates]
  );

  if (!trip || !summary) return null;

  const inviteUrl = buildShortInviteUrl(getTripInviteCode(trip));

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(inviteUrl);
    if (ok) {
      setCopiedInvite(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight">
            {t("title")}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            {summary.missingCount === 0
              ? t("allAligned", { count: summary.joinedCount })
              : t("joinedWaiting", {
                  joined: summary.joinedCount,
                  total: summary.targetSize,
                  missing: summary.missingCount,
                })}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-display text-xs font-semibold shadow-xs transition-colors whitespace-nowrap ${
              copiedInvite
                ? "bg-secondary text-white"
                : "bg-primary text-white hover:bg-on-primary-fixed-variant"
            }`}
          >
            {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedInvite ? t("inviteCopied") : t("inviteFriend")}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Print traveler list"
            aria-label="Print traveler list"
            className="w-9 h-9 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 flex items-center justify-center transition-colors shrink-0"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* People-First Crew Roster */}
      <section
        aria-label="Trip travelers"
        className="rounded-2xl bg-surface-container-lowest shadow-xs ring-1 ring-border-stone/50 overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3 border-b border-border-stone/40 bg-surface-sandstone/35 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <h2 className="font-display text-sm font-bold text-on-surface">
              {t("travelersHeader", { joined: summary.joinedCount, total: summary.targetSize })}
            </h2>
          </div>
          <span className="text-[11px] text-on-surface-variant">
            {t("budgetPrivacyNote")}
          </span>
        </div>

        <div className="divide-y divide-border-stone/40">
          {summary.roster.map((member) => (
            <ParticipantRow
              key={member.userId}
              member={member}
              isSelf={member.userId === summary.effectiveUserId}
              currency={trip.currency}
              destinationNamesById={destinationNamesById}
            />
          ))}

          {summary.missingCount > 0 && (
            <PendingInviteRow
              missingCount={summary.missingCount}
              inviteUrl={inviteUrl}
              copiedInvite={copiedInvite}
              onCopyInvite={() => void handleCopyInvite()}
            />
          )}
        </div>
      </section>

      <GroupAlignmentCard summary={summary} />
    </div>
  );
}
