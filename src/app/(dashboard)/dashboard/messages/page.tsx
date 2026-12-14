"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowUpRight,
  MessageSquare,
  PlusCircle,
  Users,
} from "lucide-react";
import { MessagesParticipantsColumn } from "@/components/dashboard/messages-participants-column";
import { MessagesRoomsColumn } from "@/components/dashboard/messages-rooms-column";
import { RoomChatPanel } from "@/components/dashboard/room-chat-panel";
import { useFacieStore } from "@/lib/store";
import { formatTripDateLine } from "@/lib/trip-card-display";

function MessagesLoadingSkeleton() {
  return (
    <div
      aria-label="Loading messages"
      aria-busy="true"
      className="h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-3.5rem)] w-full flex bg-surface-container-lowest animate-pulse"
    >
      <div className="w-full lg:w-72 xl:w-80 border-r border-border-stone/50 p-4 space-y-3">
        <div className="h-6 w-28 rounded-lg bg-surface-sandstone/80" />
        <div className="h-8 w-full rounded-xl bg-surface-sandstone/60" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 w-full rounded-xl bg-surface-sandstone/50" />
        ))}
      </div>
      <div className="hidden lg:flex flex-1 flex-col p-6 gap-4">
        <div className="h-12 w-1/2 rounded-xl bg-surface-sandstone/60" />
        <div className="flex-1 rounded-2xl bg-surface-sandstone/40" />
        <div className="h-12 w-full rounded-xl bg-surface-sandstone/60" />
      </div>
      <div className="hidden xl:block w-72 border-l border-border-stone/50 p-4 space-y-3">
        <div className="h-6 w-32 rounded-lg bg-surface-sandstone/80" />
        <div className="h-24 w-full rounded-xl bg-surface-sandstone/50" />
        <div className="h-16 w-full rounded-xl bg-surface-sandstone/50" />
      </div>
    </div>
  );
}

function EmptyMessagesState() {
  const t = useTranslations("messages");
  const tDash = useTranslations("dashboard");
  return (
    <main className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-background">
      <div className="max-w-md w-full rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest p-10 text-center flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-surface-sandstone text-primary flex items-center justify-center">
          <MessageSquare className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-bold text-on-surface">{t("emptyTitle")}</h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {t("emptyBody")}
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant transition-colors font-display text-sm font-semibold shadow-xs"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{tDash("planFirstTrip")}</span>
        </Link>
      </div>
    </main>
  );
}

export default function MessagesInboxPage() {
  const t = useTranslations("messages");
  const {
    trips,
    currentUser,
    isTripsLoading,
    voteOnPoll,
    lockPollWinner,
    addRoomMessage,
    askCoOrganizer,
    logExpense,
  } = useFacieStore();

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"rooms" | "chat">("rooms");
  const [showDesktopRoster, setShowDesktopRoster] = useState(true);
  const [drawerRosterOpen, setDrawerRosterOpen] = useState(false);

  const orderedTrips = useMemo(() => {
    const active = trips.filter((t) => t.status !== "settled" && t.status !== "archived");
    const past = trips.filter((t) => t.status === "settled" || t.status === "archived");
    return [...active, ...past];
  }, [trips]);

  const activeTrip = useMemo(() => {
    if (orderedTrips.length === 0) return null;
    if (selectedSlug) {
      const found = orderedTrips.find((t) => t.slug === selectedSlug);
      if (found) return found;
    }
    return orderedTrips[0];
  }, [orderedTrips, selectedSlug]);

  useEffect(() => {
    if (!drawerRosterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerRosterOpen(false);
    };
    const xlQuery = window.matchMedia("(min-width: 1280px)");
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setDrawerRosterOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    xlQuery.addEventListener("change", onMediaChange);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      xlQuery.removeEventListener("change", onMediaChange);
    };
  }, [drawerRosterOpen]);

  if (isTripsLoading && trips.length === 0) {
    return <MessagesLoadingSkeleton />;
  }

  if (!activeTrip) {
    return <EmptyMessagesState />;
  }

  const activeParticipants = activeTrip.participants.filter((p) => !p.leftAt);
  const effectiveUserId =
    activeTrip.participants.find((p) => p.budgetVisibility === "self")?.userId ??
    currentUser.userId;
  const isOrganizer = activeTrip.organizerId === effectiveUserId;
  const roomHref = `/dashboard/rooms/${encodeURIComponent(activeTrip.slug)}`;
  const chatSubtitle = `${formatTripDateLine(activeTrip.dateRangeLabel, activeTrip.nightsCount)} · ${activeTrip.locationSummary}`;

  return (
    <div className="h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-3.5rem)] w-full flex overflow-hidden bg-surface-container-lowest">
      {/* Column 1: Rooms List */}
      <div
        className={`${
          mobileView === "rooms" ? "flex" : "hidden"
        } lg:flex flex-col w-full lg:w-72 xl:w-80 shrink-0 h-full`}
      >
        <MessagesRoomsColumn
          trips={orderedTrips}
          selectedSlug={activeTrip.slug}
          currentUser={currentUser}
          onSelectRoom={(slug) => {
            setSelectedSlug(slug);
            setMobileView("chat");
            setDrawerRosterOpen(false);
          }}
        />
      </div>

      {/* Column 2: Active Room Chat */}
      <section
        aria-label={`Chat for ${activeTrip.title}`}
        className={`${
          mobileView === "chat" ? "flex" : "hidden"
        } lg:flex flex-col flex-1 min-w-0 h-full`}
      >
        <RoomChatPanel
          key={activeTrip.slug}
          layout="inbox"
          trip={activeTrip}
          currentUser={currentUser}
          effectiveUserId={effectiveUserId}
          isOrganizer={isOrganizer}
          headerTitle={activeTrip.title}
          headerSubtitle={chatSubtitle}
          headerLeading={
            <button
              type="button"
              aria-label="Back to rooms"
              onClick={() => setMobileView("rooms")}
              className="lg:hidden w-8 h-8 -ml-1 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/60 text-on-surface flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          }
          headerActions={
            <>
              <Link
                href={roomHref}
                title={t("openFullRoom")}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-lowest ring-1 ring-border-stone/60 text-[11px] font-semibold text-on-surface hover:bg-surface-sandstone/70 transition-colors"
              >
                <span>{t("roomShort")}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-primary" />
              </Link>
              <button
                type="button"
                aria-label="Toggle participants panel"
                onClick={() => {
                  if (window.innerWidth >= 1280) {
                    setShowDesktopRoster((prev) => !prev);
                  } else {
                    setDrawerRosterOpen(true);
                  }
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ring-1 transition-colors ${
                  showDesktopRoster
                    ? "xl:bg-surface-sandstone/90 xl:text-on-surface xl:ring-border-stone/70 bg-surface-container-lowest text-on-surface-variant ring-border-stone/60"
                    : "bg-surface-container-lowest text-on-surface-variant ring-border-stone/60 hover:text-on-surface"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {activeParticipants.length}/{Math.max(1, activeTrip.expectedGroupSize)}
                </span>
              </button>
            </>
          }
          onVote={(pollId, optionId) => voteOnPoll(activeTrip.slug, pollId, optionId)}
          onLockWinner={(pollId) => lockPollWinner(activeTrip.slug, pollId)}
          onSendMessage={(content, asAi) => addRoomMessage(activeTrip.slug, content, asAi)}
          onAskCoOrganizer={(prompt) => askCoOrganizer(activeTrip.slug, prompt)}
          onConfirmExpense={(draft) => {
            const activeIds = activeParticipants.map((p) => p.userId);
            logExpense(activeTrip.slug, {
              payerId: effectiveUserId,
              payerName: currentUser.name,
              amount: draft.amount,
              currency: draft.currency,
              description: draft.description,
              splitType: "equal",
              taggedParticipantIds: activeIds.length > 0 ? activeIds : [effectiveUserId],
            });
          }}
        />
      </section>

      {/* Column 3: Docked Participants Sidebar (xl+) */}
      {showDesktopRoster && (
        <div className="hidden xl:flex flex-col w-72 2xl:w-80 shrink-0 h-full">
          <MessagesParticipantsColumn
            key={activeTrip.slug}
            trip={activeTrip}
            currentUser={currentUser}
          />
        </div>
      )}

      {/* Tablet / Mobile Participants Slide-Over Drawer (< xl) */}
      {drawerRosterOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Room participants"
        >
          <div
            aria-hidden="true"
            onClick={() => setDrawerRosterOpen(false)}
            className="fixed inset-0 bg-on-surface/35 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-xs h-full bg-surface-container-lowest shadow-2xl animate-[slideInRight_200ms_ease-out] motion-reduce:animate-none">
            <MessagesParticipantsColumn
              key={activeTrip.slug}
              trip={activeTrip}
              currentUser={currentUser}
              onCloseDrawer={() => setDrawerRosterOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
