"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Link2,
  MapPin,
  Sparkles,
  Vote,
} from "lucide-react";
import {
  cleanTripSynopsis,
  type RoomChecklistState,
  type RoomChecklistStep,
} from "@/lib/room-overview-guide";
import {
  buildShortInviteUrl,
  formatCurrencyAmount,
  formatTripDateLine,
  pickCoverGradient,
  resolveHostDisplay,
  type ViewerIdentity,
} from "@/lib/trip-card-display";
import type { TripRoom } from "@/lib/types";

export function RoomOverviewHero({
  trip,
  currentUser,
  checklist,
  copiedInvite,
  onCopyInvite,
}: {
  trip: TripRoom;
  currentUser: ViewerIdentity;
  checklist: RoomChecklistState;
  copiedInvite: boolean;
  onCopyInvite: () => void;
}) {
  const t = useTranslations("overview");
  const tDash = useTranslations("dashboard");
  const tPart = useTranslations("participants");
  const { isSelfHost, hostLabel, participants } = resolveHostDisplay(trip, currentUser);
  const localizedHostLabel = isSelfHost
    ? tDash("hostedByYou")
    : hostLabel.startsWith("Host: ")
      ? tDash("hostedBy", { name: hostLabel.slice(6) })
      : tDash("groupTrip");
  const coverGradient = pickCoverGradient(trip.slug, trip.coverGradient);
  const dateLine = formatTripDateLine(trip.dateRangeLabel, trip.nightsCount);
  const budgetLabel = formatCurrencyAmount(trip.budgetRule.floorCapComputed, trip.currency);
  const joinedCount = trip.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
  const targetSize = Math.max(1, trip.expectedGroupSize);
  const pendingSlots = Math.max(0, targetSize - participants.length);
  const progressPct = Math.round((checklist.completedCount / checklist.totalCount) * 100);
  const synopsis = cleanTripSynopsis(trip.synopsis);
  const isBooked =
    trip.status === "booked" || trip.status === "active" || trip.status === "settled";

  return (
    <section className="rounded-2xl bg-surface-container-lowest overflow-hidden border border-outline-variant">
      <div
        className={`relative bg-gradient-to-br ${coverGradient} px-5 py-5 sm:px-6 sm:py-6 text-white overflow-hidden`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(255,255,255,0.18),transparent_48%),linear-gradient(to_top,rgba(12,24,24,0.58),rgba(12,24,24,0.08)_60%,transparent)]"
        />

        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md inline-flex items-center gap-1.5 ${
                isBooked
                  ? "bg-secondary-container/95 text-on-secondary-container"
                  : "bg-white/90 text-on-surface"
              }`}
            >
              {isBooked ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-warning-ochre" />
              )}
              {isBooked ? t("confirmedAndBooked") : t("inPlanning")}
            </span>

            <button
              type="button"
              onClick={onCopyInvite}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md transition-colors ${
                copiedInvite
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-black/25 hover:bg-black/40 text-white ring-1 ring-white/25"
              }`}
            >
              {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedInvite ? tPart("inviteCopied") : tDash("copyInviteLink")}</span>
            </button>
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-snug">
              {trip.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-white/90 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-white/80 shrink-0" />
                {dateLine}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-white/80 shrink-0" />
                {trip.locationSummary}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-stone/50 bg-surface-container-lowest">
        <div className="px-5 py-3.5 flex items-center gap-3">
          <div className="flex -space-x-2 shrink-0">
            {participants.slice(0, 4).map((p) => (
              <div
                key={p.userId}
                title={p.name}
                className="w-8 h-8 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-surface-container-lowest"
              >
                {p.initials}
              </div>
            ))}
            {pendingSlots > 0 && (
              <div
                title={`Waiting on ${pendingSlots} more`}
                className="w-8 h-8 rounded-full bg-surface-sandstone/80 border border-dashed border-border-stone text-on-surface-variant text-[10px] font-bold flex items-center justify-center"
              >
                +{pendingSlots}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-on-surface">
              {t("joinedOfTotal", { joined: joinedCount, total: targetSize })}
            </div>
            <div className="text-[11px] text-on-surface-variant truncate">{localizedHostLabel}</div>
          </div>
        </div>

        <div className="px-5 py-3.5 flex flex-col justify-center min-w-0">
          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span className="font-display text-base font-bold text-on-surface tabular-nums">
              ≤ {budgetLabel}
            </span>
            <span className="text-[11px] text-on-surface-variant font-medium">{tDash("perPerson")}</span>
          </div>
          <span className="text-[11px] text-on-surface-variant truncate">
            {t("groupBudgetHidden")}
          </span>
        </div>

        <div className="px-5 py-3.5 flex flex-col justify-center gap-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-on-surface-variant font-medium">{t("tripReadiness")}</span>
            <span className="font-bold text-on-surface tabular-nums">
              {checklist.allReady
                ? t("allSet")
                : t("readinessOf", { done: checklist.completedCount, total: checklist.totalCount })}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-sandstone overflow-hidden">
            <div
              className="h-full rounded-full bg-secondary transition-all duration-300"
              style={{ width: `${progressPct > 0 ? Math.max(progressPct, 8) : 0}%` }}
            />
          </div>
        </div>
      </div>

      {synopsis && (
        <div className="px-5 py-3 border-t border-border-stone/40 bg-surface-sandstone/30 text-xs text-on-surface-variant leading-relaxed">
          {synopsis}
        </div>
      )}
    </section>
  );
}

function ActiveChecklistStepRow({
  step,
  index,
  inviteUrl,
  copiedInvite,
  onCopyInvite,
}: {
  step: RoomChecklistStep;
  index: number;
  inviteUrl: string;
  copiedInvite: boolean;
  onCopyInvite: () => void;
}) {
  const t = useTranslations("overview");
  const tNav = useTranslations("nav");
  return (
    <div className="rounded-xl bg-surface-sandstone/65 ring-1 ring-primary/25 p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="w-7 h-7 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-sm sm:text-[15px] font-bold text-on-surface">
              {step.title}
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-primary-fixed/80 text-primary text-[10px] font-bold uppercase tracking-wide">
              {t("upNext")}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">{step.guidance}</p>
        </div>
      </div>

      <div className="pl-10 flex flex-wrap items-center gap-2.5">
        {step.actionKind === "copy_invite" ? (
          <>
            <button
              type="button"
              onClick={onCopyInvite}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors ${
                copiedInvite
                  ? "bg-secondary text-white"
                  : "bg-primary text-white hover:bg-on-primary-fixed-variant"
              }`}
            >
              {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedInvite ? tNav("copiedBang") : step.ctaLabel}</span>
            </button>
            <span className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest text-[11px] font-mono text-on-surface-variant ring-1 ring-border-stone/60 truncate max-w-[240px]">
              {inviteUrl.replace(/^https?:\/\//, "")}
            </span>
          </>
        ) : step.actionKind === "open_poll" && step.linkedPollId ? (
          <a
            href={`#poll-${step.linkedPollId}`}
            onClick={() => window.dispatchEvent(new Event("facie:open-coorganizer"))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold shadow-xs transition-colors"
          >
            <Vote className="w-3.5 h-3.5" />
            <span>{step.ctaLabel}</span>
          </a>
        ) : (
          <Link
            href={step.href}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold shadow-xs transition-colors"
          >
            <span>{step.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}

        {step.secondaryHref && step.secondaryLabel && (
          <Link
            href={step.secondaryHref}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-lowest/80 transition-colors"
          >
            <span>{step.secondaryLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

export function RoomGuidedChecklist({
  inviteCode,
  checklist,
  copiedInvite,
  onCopyInvite,
}: {
  inviteCode: string;
  checklist: RoomChecklistState;
  copiedInvite: boolean;
  onCopyInvite: () => void;
}) {
  const t = useTranslations("overview");
  if (checklist.allReady) {
    return (
      <section className="rounded-2xl bg-secondary-container/40 ring-1 ring-secondary/25 px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-secondary text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-on-surface">
              {t("allSetTitle")}
            </h2>
            <p className="text-xs text-on-surface-variant">
              {t("allSetBody")}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest text-secondary text-xs font-bold shrink-0">
          {t("checklistDoneShort", { done: checklist.completedCount, total: checklist.totalCount })}
        </span>
      </section>
    );
  }

  const inviteUrl = buildShortInviteUrl(inviteCode);

  return (
    <section
      aria-label="Trip planning checklist"
      className="rounded-2xl bg-surface-container-lowest p-5 border border-outline-variant flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-on-surface">
            {checklist.completedCount === 0 ? t("whereToStart") : t("nextSteps")}
          </h2>
          <p className="text-xs text-on-surface-variant">
            {t("checklistSubtitle")}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-surface-sandstone text-on-surface-variant text-[11px] font-semibold tabular-nums shrink-0">
          {t("checklistDoneFull", { done: checklist.completedCount, total: checklist.totalCount })}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {checklist.steps.map((step, idx) =>
          step.status === "current" ? (
            <ActiveChecklistStepRow
              key={step.id}
              step={step}
              index={idx}
              inviteUrl={inviteUrl}
              copiedInvite={copiedInvite}
              onCopyInvite={onCopyInvite}
            />
          ) : (
            <Link
              key={step.id}
              href={step.href}
              className="group flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl hover:bg-surface-sandstone/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {step.status === "done" ? (
                  <CheckCircle2 className="w-5 h-5 text-secondary shrink-0" />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                )}
                <div className="min-w-0">
                  <div
                    className={`text-xs sm:text-sm font-semibold truncate ${
                      step.status === "done" ? "text-on-surface-variant" : "text-on-surface"
                    }`}
                  >
                    {step.title}
                  </div>
                  <div className="text-[11px] text-on-surface-variant truncate">{step.summary}</div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-on-surface-variant group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
            </Link>
          )
        )}
      </div>
    </section>
  );
}
