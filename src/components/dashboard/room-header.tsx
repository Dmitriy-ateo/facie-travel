"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  Bot,
  CalendarDays,
  Check,
  ChevronRight,
  LayoutGrid,
  Link2,
  PlaneTakeoff,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import { NotificationsButton, WorkspaceSearchBox } from "@/components/dashboard/workspace-header-tools";
import { RoomStatusSwitcher } from "@/components/dashboard/room-status-switcher";
import { copyToClipboard } from "@/lib/clipboard";
import { useFacieStore } from "@/lib/store";
import { getTripStatusMeta } from "@/lib/trip-status";
import { buildShortInviteUrl, getTripInviteCode } from "@/lib/short-code";
import { isActiveTransportBooking, isNonTransportBooking } from "@/lib/transport-helpers";
import type { TripRoom } from "@/lib/types";

export type RoomTabKey =
  | "overview"
  | "participants"
  | "transport"
  | "schedule"
  | "bookings"
  | "expenses";

export interface RoomTabItem {
  key: RoomTabKey;
  href: string;
  label: string;
}

const TAB_ICONS: Record<RoomTabKey, typeof LayoutGrid> = {
  overview: LayoutGrid,
  participants: Users,
  transport: PlaneTakeoff,
  schedule: CalendarDays,
  bookings: Receipt,
  expenses: Wallet,
};

function getTabBadge(key: RoomTabKey, trip: TripRoom): string | null {
  if (key === "participants") {
    const joined = trip.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
    return `${joined}/${Math.max(1, trip.expectedGroupSize)}`;
  }
  if (key === "transport") {
    const count = trip.bookings.filter(isActiveTransportBooking).length;
    return count > 0 ? String(count) : null;
  }
  if (key === "schedule" && trip.itinerary.length > 0) {
    return `${trip.itinerary.length}d`;
  }
  if (key === "bookings") {
    const count = trip.bookings.filter(isNonTransportBooking).length;
    return count > 0 ? String(count) : null;
  }
  if (key === "expenses") {
    return trip.expenses.length > 0 ? String(trip.expenses.length) : null;
  }
  return null;
}

export function RoomHeader({
  trip,
  tabs,
  activeTabKey,
  openPollCount,
  onOpenMobileCoOrganizer,
}: {
  trip: TripRoom;
  tabs: ReadonlyArray<RoomTabItem>;
  activeTabKey: RoomTabKey;
  openPollCount: number;
  onOpenMobileCoOrganizer: () => void;
}) {
  const tNav = useTranslations("nav");
  const { currentUser, updateTripStatus } = useFacieStore();
  const [copiedInvite, setCopiedInvite] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    []
  );

  const statusMeta = getTripStatusMeta(trip.status);
  const isOrganizer =
    trip.organizerId === currentUser.userId ||
    trip.participants.some((p) => p.userId === currentUser.userId && p.role === "organizer");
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
    <header className="sticky top-0 z-40 print:hidden bg-surface-container-lowest border-b border-outline-variant">
      {/* Tier 1: Room Wayfinding & Contextual Actions */}
      <div className="h-14 w-full px-4 sm:px-8 flex items-center justify-between gap-3 border-b border-outline-variant/60">
        <div className="flex items-center gap-1.5 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{tNav("trips")}</span>
          </Link>
          <ChevronRight
            className="w-3.5 h-3.5 text-on-surface-variant/50 shrink-0"
            aria-hidden="true"
          />
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 sm:hidden ${statusMeta.dotClass}`}
            />
            <span className="font-display text-xs sm:text-sm font-semibold text-on-surface truncate">
              {trip.title}
            </span>
            <div className="hidden sm:block">
              <RoomStatusSwitcher
                trip={trip}
                isOrganizer={isOrganizer}
                onChangeStatus={(status) => updateTripStatus(trip.slug, status)}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:block">
            <WorkspaceSearchBox compact enableShortcut />
          </div>

          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            title={`Copy ${inviteUrl.replace(/^https?:\/\//, "")}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              copiedInvite
                ? "bg-success-container text-on-success-container"
                : "bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low"
            }`}
          >
            {copiedInvite ? (
              <Check className="w-3.5 h-3.5 text-secondary" />
            ) : (
              <Link2 className="w-3.5 h-3.5 text-primary" />
            )}
            <span className="hidden sm:inline">
              {copiedInvite ? tNav("copiedBang") : tNav("share")}
            </span>
          </button>

          <NotificationsButton compact />
        </div>
      </div>

      {/* Tier 2: Crisp Room Section Navigation */}
      <div className="w-full px-4 sm:px-8 flex items-center justify-between gap-4">
        <nav
          className="flex items-center gap-1 overflow-x-auto no-scrollbar -ml-1.5"
          aria-label="Trip room sections"
        >
          {tabs.map((tab) => {
            const Icon = TAB_ICONS[tab.key];
            const isActive = tab.key === activeTabKey;
            const badge = getTabBadge(tab.key, trip);

            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-[13px] whitespace-nowrap transition-colors ${
                  isActive
                    ? "text-primary font-semibold"
                    : "text-on-surface-variant hover:text-on-surface font-medium"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? "text-primary" : "text-on-surface-variant/80"
                  }`}
                />
                <span>{tab.label}</span>
                {badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      isActive
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container-high text-on-surface"
                    }`}
                  >
                    {badge}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[2px] rounded-t-full bg-primary"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenMobileCoOrganizer}
          className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-semibold hover:bg-secondary-container transition-colors shrink-0"
        >
          <Bot className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ask Facie</span>
          {openPollCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold">
              {openPollCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
