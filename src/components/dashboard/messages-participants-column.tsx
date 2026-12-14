"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Leaf,
  Link2,
  Lock,
  MapPin,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { copyToClipboard } from "@/lib/clipboard";
import { buildParticipantsSummary } from "@/lib/participants-summary";
import { buildShortInviteUrl, getTripInviteCode } from "@/lib/short-code";
import {
  formatCurrencyAmount,
  formatTripDateLine,
  type ViewerIdentity,
} from "@/lib/trip-card-display";
import type { TripParticipant, TripRoom } from "@/lib/types";

function CompactParticipantCard({
  member,
  isSelf,
  currency,
  votedName,
}: {
  member: TripParticipant;
  isSelf: boolean;
  currency: string;
  votedName?: string;
}) {
  const tPart = useTranslations("participants");
  const tExp = useTranslations("expenses");
  const isDeparted = member.leftAt !== undefined;
  return (
    <div
      className={`p-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/45 flex flex-col gap-2 ${
        isDeparted ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-8 h-8 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${
            isDeparted ? "bg-on-surface-variant" : "bg-primary"
          }`}
        >
          {member.initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-on-surface truncate">{member.name}</span>
            {isSelf && (
              <span className="px-1.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface-variant text-[9px] font-semibold">
                {tExp("youBadge")}
              </span>
            )}
            {member.role === "organizer" && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary-fixed/80 text-primary text-[9px] font-bold">
                {tPart("hostBadge")}
              </span>
            )}
            {isDeparted && (
              <span className="px-1.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[9px] font-semibold">
                {tPart("departedBadge")}
              </span>
            )}
          </div>
          <div className="text-[10px] text-on-surface-variant truncate mt-0.5 flex items-center gap-1">
            <Lock className="w-2.5 h-2.5 text-secondary shrink-0" />
            <span>
              {member.budgetVisibility === "self" && typeof member.budgetMaxPrivate === "number"
                ? tPart("yourCap", { amount: formatCurrencyAmount(member.budgetMaxPrivate, currency) })
                : member.quizCompleted
                  ? tPart("privateBudgetSet")
                  : tPart("onboardingPending")}
            </span>
          </div>
        </div>
      </div>

      {(votedName || member.dietaryTags.length > 0) && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {votedName && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-low text-[10px] text-on-surface font-medium">
              <MapPin className="w-2.5 h-2.5 text-secondary shrink-0" />
              {votedName}
            </span>
          )}
          {member.dietaryTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-ochre/12 text-[10px] text-on-surface font-medium"
            >
              <Leaf className="w-2.5 h-2.5 text-warning-ochre shrink-0" />
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MessagesParticipantsColumn({
  trip,
  currentUser,
  onCloseDrawer,
}: {
  trip: TripRoom;
  currentUser: ViewerIdentity;
  onCloseDrawer?: () => void;
}) {
  const t = useTranslations("messages");
  const tPart = useTranslations("participants");
  const tDash = useTranslations("dashboard");
  const [copiedInvite, setCopiedInvite] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const summary = useMemo(() => buildParticipantsSummary(trip, currentUser), [trip, currentUser]);
  const destinationNamesById = useMemo(
    () =>
      new Map(trip.destinationCandidates.map((d) => [d.id, d.name.split(",")[0].trim()])),
    [trip.destinationCandidates]
  );

  const inviteUrl = buildShortInviteUrl(getTripInviteCode(trip));
  const dateLine = formatTripDateLine(trip.dateRangeLabel, trip.nightsCount);
  const roomHref = `/dashboard/rooms/${encodeURIComponent(trip.slug)}`;

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(inviteUrl);
    if (ok) {
      setCopiedInvite(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  return (
    <aside
      aria-label="Room participants"
      className="h-full flex flex-col bg-surface-container-low/55 border-l border-border-stone/50"
    >
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-border-stone/40 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-primary shrink-0" />
          <h2 className="font-display text-sm font-bold text-on-surface truncate">
            {tPart("title")}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-surface-sandstone text-on-surface-variant text-[10px] font-bold tabular-nums">
            {summary.joinedCount}/{summary.targetSize}
          </span>
        </div>

        {onCloseDrawer && (
          <button
            type="button"
            aria-label="Close participants panel"
            onClick={onCloseDrawer}
            className="w-7 h-7 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/60 text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 flex flex-col gap-4">
        {/* Compact Trip Context */}
        <div className="rounded-xl bg-surface-container-lowest p-3 ring-1 ring-border-stone/50 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
            <CalendarDays className="w-3.5 h-3.5 text-secondary shrink-0" />
            <span className="truncate font-medium text-on-surface">{dateLine}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
            <Wallet className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="font-semibold text-on-surface tabular-nums">
              ≤ {summary.budgetLabel}{tDash("perPerson")}
            </span>
            <span className="truncate">· {t("groupBudget")}</span>
          </div>
          <Link
            href={roomHref}
            className="mt-0.5 w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-surface-sandstone/75 hover:bg-surface-sandstone text-on-surface text-xs font-semibold transition-colors"
          >
            <span>{tDash("openTripRoom")}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-primary" />
          </Link>
        </div>

        {/* Joined Travelers */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
              {t("inThisRoom")}
            </span>
            <Link
              href={`${roomHref}/participants`}
              className="text-[11px] font-semibold text-primary hover:underline"
            >
              {t("details")}
            </Link>
          </div>

          <div className="flex flex-col gap-2">
            {summary.roster.map((member) => {
              const votedName = member.votedDestinationIds
                .map((id) => destinationNamesById.get(id))
                .find((name): name is string => Boolean(name));
              return (
                <CompactParticipantCard
                  key={member.userId}
                  member={member}
                  isSelf={member.userId === summary.effectiveUserId}
                  currency={trip.currency}
                  votedName={votedName}
                />
              );
            })}

            {/* Pending Invite Slot */}
            {summary.missingCount > 0 && (
              <div className="p-3 rounded-xl border border-dashed border-border-stone/80 bg-surface-sandstone/35 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-surface-container-lowest ring-1 ring-border-stone/60 text-on-surface-variant flex items-center justify-center shrink-0">
                    <UserPlus className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-on-surface">
                      {t("waitingMore", { count: summary.missingCount })}
                    </div>
                    <div className="text-[10px] text-on-surface-variant font-mono truncate">
                      {inviteUrl.replace(/^https?:\/\//, "")}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyInvite()}
                  className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    copiedInvite
                      ? "bg-secondary text-white"
                      : "bg-primary text-white hover:bg-on-primary-fixed-variant"
                  }`}
                >
                  {copiedInvite ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedInvite ? tPart("inviteCopied") : tDash("copyInviteLink")}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* AI Teammate Info */}
        <div className="mt-auto pt-2">
          <div className="p-3 rounded-xl bg-secondary-container/30 ring-1 ring-secondary/20 flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-on-surface">Facie AI · @facie</div>
              <p className="text-[11px] text-on-surface-variant leading-relaxed mt-0.5">
                {t("aiTeammateBody")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
