"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Archive,
  Bell,
  CalendarDays,
  Check,
  Link2,
  MoreHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import { BookingCategoryIconTile } from "@/components/dashboard/booking-category-icon";
import { isTransportCategory } from "@/lib/transport-helpers";
import type { TripNextStep } from "@/lib/trip-card-display";
import type { TripBooking } from "@/lib/types";

export function TripCardOverflowMenu({
  tripTitle,
  copied,
  canArchive,
  canDelete,
  onCopyInvite,
  onArchive,
  onRequestDelete,
}: {
  tripTitle: string;
  copied: boolean;
  canArchive: boolean;
  canDelete: boolean;
  onCopyInvite: () => void;
  onArchive?: () => void;
  onRequestDelete: () => void;
}) {
  const t = useTranslations("dashboard");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`More actions for ${tripTitle}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 text-white backdrop-blur-md flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-48 rounded-xl bg-surface-container-lowest text-on-surface shadow-xl ring-1 ring-border-stone/70 py-1.5 z-30"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyInvite();
              setOpen(false);
            }}
            className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-surface-sandstone/70 flex items-center gap-2.5 transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-secondary shrink-0" />
            ) : (
              <Link2 className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
            )}
            <span>{copied ? t("inviteLinkCopied") : t("copyInviteLink")}</span>
          </button>

          {canArchive && onArchive && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onArchive();
              }}
              className="w-full px-3 py-2 text-left text-xs font-medium hover:bg-surface-sandstone/70 flex items-center gap-2.5 transition-colors"
            >
              <Archive className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
              <span>{t("archiveTrip")}</span>
            </button>
          )}

          {canDelete && (
            <>
              <div className="my-1 border-t border-border-stone/50" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onRequestDelete();
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-error hover:bg-error-container/30 flex items-center gap-2.5 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t("deleteTrip")}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function TripNextStepSection({
  nextStep,
  bookings,
  copied,
  onCopyInvite,
}: {
  nextStep: TripNextStep;
  bookings: TripBooking[];
  copied: boolean;
  onCopyInvite: () => void;
}) {
  const t = useTranslations("dashboard");
  const tNav = useTranslations("nav");
  if (nextStep.kind === "invite") {
    return (
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-border-stone/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-warning-ochre/15 text-warning-ochre flex items-center justify-center shrink-0">
            <UserPlus className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-medium text-on-surface truncate">
            {t("waitingFriendsStep", { count: nextStep.missingCount })}
          </span>
        </div>
        <button
          type="button"
          onClick={onCopyInvite}
          className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
            copied
              ? "bg-secondary-container text-on-secondary-container"
              : "bg-surface-container-lowest text-primary ring-1 ring-border-stone/70 hover:bg-primary-fixed/40"
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
          <span>{copied ? tNav("copiedBang") : t("copyInvite")}</span>
        </button>
      </div>
    );
  }

  if (nextStep.kind === "votes") {
    return (
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-border-stone/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-warning-ochre/15 text-warning-ochre flex items-center justify-center shrink-0">
            <Bell className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-medium text-on-surface truncate">{nextStep.message}</span>
        </div>
        <span className="shrink-0 px-2 py-0.5 rounded-full bg-warning-ochre/15 text-warning-ochre text-[11px] font-semibold">
          {t("votesCount", { count: nextStep.openVotes })}
        </span>
      </div>
    );
  }

  if (nextStep.kind === "bookings") {
    const confirmedBookings = bookings.filter(
      (b) => b.status === "confirmed" || b.status === "locked"
    );
    return (
      <div className="flex flex-col gap-2">
        {confirmedBookings.slice(0, 2).map((bk) => {
          const isTransport = isTransportCategory(bk.category);
          return (
            <div
              key={bk.id}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/60"
            >
              <BookingCategoryIconTile category={bk.category} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-on-surface truncate">{bk.title}</div>
                <div className="text-[11px] text-on-surface-variant truncate">{bk.checkInLabel}</div>
              </div>
              <span
                className={`text-[11px] font-semibold shrink-0 ${
                  isTransport ? "text-primary" : "text-secondary"
                }`}
              >
                {isTransport ? t("transportBadge") : t("bookedBadge")}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  const fallbackMessage =
    nextStep.kind === "itinerary"
      ? t("itineraryReadyOffline", { count: nextStep.daysCount })
      : t("everyoneAlignedStep");

  return (
    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-border-stone/50">
      <div className="w-7 h-7 rounded-lg bg-secondary-container/70 text-secondary flex items-center justify-center shrink-0">
        {nextStep.kind === "itinerary" ? (
          <CalendarDays className="w-3.5 h-3.5" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
      </div>
      <span className="text-xs font-medium text-on-surface-variant truncate">
        {fallbackMessage}
      </span>
    </div>
  );
}
