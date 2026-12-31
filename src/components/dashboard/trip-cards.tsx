"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  Plus,
  Receipt,
  Star,
  Wallet,
} from "lucide-react";
import {
  TripCardOverflowMenu,
  TripNextStepSection,
} from "@/components/dashboard/trip-card-parts";
import { copyToClipboard } from "@/lib/clipboard";
import {
  buildShortInviteUrl,
  formatCurrencyAmount,
  formatTripDateLine,
  getTripInviteCode,
  pickCoverGradient,
  pickTripNextStep,
  resolveHostDisplay,
  type ViewerIdentity,
} from "@/lib/trip-card-display";
import { getTripStatusMeta } from "@/lib/trip-status";
import type { TripRoom } from "@/lib/types";

const DELETABLE_PLANNING_STATUSES = new Set([
  "draft_setup",
  "onboarding",
  "consensus_reached",
  "planning",
  "booked",
]);

export function ActiveTripCard({
  trip,
  currentUser,
  onDelete,
  onArchive,
}: {
  trip: TripRoom;
  currentUser: ViewerIdentity;
  onDelete?: (slug: string) => void;
  onArchive?: (slug: string) => void;
}) {
  const t = useTranslations("dashboard");
  const tStatus = useTranslations("tripStatus");
  const tCommon = useTranslations("common");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const openVotes = trip.polls.filter((p) => p.status === "open").length;
  const joinedCount = trip.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
  const isBooked = trip.status === "booked" && openVotes === 0;
  const isActive = trip.status === "active";
  const statusMeta = getTripStatusMeta(trip.status);
  const canDelete = Boolean(onDelete && DELETABLE_PLANNING_STATUSES.has(trip.status));

  const { isSelfHost, hostLabel, participants } = resolveHostDisplay(trip, currentUser);
  const localizedHostLabel = isSelfHost
    ? t("hostedByYou")
    : hostLabel.startsWith("Host: ")
      ? t("hostedBy", { name: hostLabel.slice(6) })
      : t("groupTrip");
  const nextStep = pickTripNextStep(trip);
  const coverGradient = pickCoverGradient(trip.slug, trip.coverGradient);
  const dateLine = formatTripDateLine(trip.dateRangeLabel, trip.nightsCount);
  const budgetLabel = formatCurrencyAmount(trip.budgetRule.floorCapComputed, trip.currency);
  const pendingSlots = Math.max(0, trip.expectedGroupSize - participants.length);
  const roomHref = `/dashboard/rooms/${encodeURIComponent(trip.slug)}`;

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(buildShortInviteUrl(getTripInviteCode(trip)));
    if (ok) {
      setCopiedInvite(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  return (
    <article className="group flex flex-col rounded-2xl bg-surface-container-lowest overflow-hidden border border-outline-variant hover:border-primary/40 transition-colors duration-200">
      <div
        className={`relative h-44 w-full bg-gradient-to-br ${coverGradient} p-4 flex flex-col justify-between`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-t-2xl bg-[radial-gradient(circle_at_85%_15%,rgba(255,255,255,0.18),transparent_48%),linear-gradient(to_top,rgba(12,24,24,0.62),rgba(12,24,24,0.08)_55%,transparent)]"
        />

        <div className="relative z-20 flex items-center justify-between gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md shadow-xs inline-flex items-center gap-1.5 ${
              isActive
                ? "bg-primary-fixed/95 text-on-primary-fixed"
                : isBooked
                  ? "bg-secondary-container/95 text-on-secondary-container"
                  : "bg-surface-container-lowest/90 text-on-surface"
            }`}
          >
            {isBooked ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
            ) : (
              <span className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`} />
            )}
            {isActive
              ? tStatus("active")
              : isBooked
                ? t("bookedAndConfirmed")
                : t("planningJoined", { joined: joinedCount, total: trip.expectedGroupSize })}
          </span>

          <TripCardOverflowMenu
            tripTitle={trip.title}
            copied={copiedInvite}
            canArchive={Boolean(onArchive)}
            canDelete={canDelete}
            onCopyInvite={() => void handleCopyInvite()}
            onArchive={onArchive ? () => onArchive(trip.slug) : undefined}
            onRequestDelete={() => setConfirmingDelete(true)}
          />
        </div>

        <Link
          href={roomHref}
          className="relative z-10 text-white focus-visible:outline-none group/title"
        >
          <div className="flex items-center gap-1 text-white/85 text-xs font-medium mb-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{trip.locationSummary}</span>
          </div>
          <h3 className="font-display text-xl font-bold tracking-tight leading-snug line-clamp-2 group-hover/title:underline decoration-white/60 underline-offset-4">
            {trip.title}
          </h3>
          <p className="text-xs text-white/85 mt-1 font-medium">{dateLine}</p>
        </Link>
      </div>

      <div className="p-4 sm:p-5 flex flex-col gap-3.5 flex-1 justify-between">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-surface-sandstone/65">
            <div className="flex items-center gap-2.5 min-w-0">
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
                    className="w-8 h-8 rounded-full bg-surface-container-lowest border border-dashed border-border-stone text-on-surface-variant text-[10px] font-bold flex items-center justify-center"
                  >
                    +{pendingSlots}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-semibold text-on-surface truncate">
                  {tCommon("travelersCount", { count: trip.expectedGroupSize })}
                </div>
                <div className="text-[11px] text-on-surface-variant truncate">{localizedHostLabel}</div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[11px] text-on-surface-variant block">{t("budgetTarget")}</span>
              <span className="font-display text-sm font-bold text-on-surface tabular-nums">
                ≤ {budgetLabel}
                <span className="text-[11px] font-normal text-on-surface-variant">{t("perPerson")}</span>
              </span>
            </div>
          </div>

          <TripNextStepSection
            nextStep={nextStep}
            bookings={trip.bookings}
            copied={copiedInvite}
            onCopyInvite={() => void handleCopyInvite()}
          />
        </div>

        <div className="flex flex-col gap-2 pt-1">
          {confirmingDelete && canDelete ? (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-error-container/30 border border-error/30 text-xs">
              <span className="font-semibold text-error">{t("deleteTripConfirm")}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-medium hover:bg-surface-container transition-colors"
                >
                  {tCommon("cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDelete?.(trip.slug);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-error text-white font-semibold hover:opacity-90 transition-opacity"
                >
                  {tCommon("remove")}
                </button>
              </div>
            </div>
          ) : (
            <Link
              href={roomHref}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary text-on-primary hover:bg-primary-container transition-colors font-sans text-sm font-bold"
            >
              <span>{t("openTripRoom")}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function PlanNextTripCard() {
  const t = useTranslations("dashboard");
  return (
    <Link
      href="/"
      className="group flex flex-col items-center justify-center text-center gap-3.5 p-8 min-h-[260px] rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest/50 hover:bg-surface-container-lowest hover:border-primary/50 hover:shadow-sm transition-all duration-200"
    >
      <div className="w-11 h-11 rounded-2xl bg-surface-sandstone text-primary group-hover:bg-primary group-hover:text-white flex items-center justify-center transition-colors">
        <Plus className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-[240px]">
        <h3 className="font-display text-base font-bold text-on-surface">{t("planAnotherTrip")}</h3>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t("planAnotherBody")}
        </p>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:gap-1.5 transition-all">
        <Compass className="w-3.5 h-3.5" />
        <span>{t("startWithFacieAi")}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </span>
    </Link>
  );
}

export function PastTripCard({
  trip,
  onArchive,
  onRestore,
}: {
  trip: TripRoom;
  onArchive?: (slug: string) => void;
  onRestore?: (slug: string) => void;
}) {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const isArchived = trip.status === "archived";
  const coverGradient = pickCoverGradient(trip.slug, trip.coverGradient);
  const dateLine = formatTripDateLine(trip.dateRangeLabel, trip.nightsCount);
  const budgetLabel = formatCurrencyAmount(trip.budgetRule.floorCapComputed, trip.currency);
  const roomHref = `/dashboard/rooms/${encodeURIComponent(trip.slug)}`;

  return (
    <article className="flex flex-col sm:flex-row rounded-2xl bg-surface-container-lowest overflow-hidden border border-outline-variant">
      <div
        className={`relative sm:w-2/5 min-h-[150px] bg-gradient-to-br ${coverGradient} p-4 flex flex-col justify-between overflow-hidden`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent"
        />
        <span className="relative z-10 self-start px-2.5 py-0.5 rounded-full bg-surface-container-lowest/90 text-on-surface text-[11px] font-semibold">
          {trip.regionLabel}
        </span>
        <div className="relative z-10 sm:hidden text-white">
          <h3 className="font-display text-lg font-bold leading-snug">{trip.title}</h3>
          <p className="text-xs text-white/85">{dateLine}</p>
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold inline-flex items-center gap-1">
              {isArchived ? (
                <Archive className="w-3.5 h-3.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
              )}
              {isArchived ? t("statusArchived") : t("statusCompleted")}
            </span>
            {trip.rating && (
              <div className="flex items-center gap-1 text-warning-ochre text-xs font-bold">
                <Star className="w-3.5 h-3.5 fill-warning-ochre" />
                <span>{trip.rating}</span>
                <span className="text-[11px] text-on-surface-variant font-normal">/ 5</span>
              </div>
            )}
          </div>

          <div className="hidden sm:block">
            <h3 className="font-display text-lg font-bold text-on-surface leading-snug">
              {trip.title}
            </h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {trip.locationSummary} · {dateLine}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 px-3 py-2 rounded-xl bg-surface-sandstone/65 text-xs">
            <div>
              <span className="text-[10px] text-on-surface-variant block">{t("budgetTarget")}</span>
              <span className="font-display font-bold text-on-surface tabular-nums">
                {budgetLabel}{t("perPerson")}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-on-surface-variant block">{t("travelersLabel")}</span>
              <span className="font-display font-bold text-on-surface">
                {tCommon("travelersCount", { count: trip.expectedGroupSize })}
              </span>
            </div>
          </div>

          {trip.settledSummary && (
            <p className="text-xs text-secondary flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span>{trip.settledSummary}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={roomHref}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl bg-surface-container-high text-on-surface hover:bg-surface-sandstone transition-colors font-display text-xs sm:text-sm font-semibold"
          >
            <span>{t("viewTripRecap")}</span>
            <Receipt className="w-3.5 h-3.5" />
          </Link>

          {!isArchived && onArchive && (
            <button
              type="button"
              onClick={() => onArchive(trip.slug)}
              className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors text-xs font-semibold"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{t("archiveAction")}</span>
            </button>
          )}

          {isArchived && onRestore && (
            <button
              type="button"
              onClick={() => onRestore(trip.slug)}
              className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-secondary-container text-on-secondary-container hover:opacity-90 transition-opacity text-xs font-semibold"
            >
              <ArchiveRestore className="w-3.5 h-3.5" />
              <span>{t("restoreAction")}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
