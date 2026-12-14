"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Bot, MessageCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { RoomHeader, type RoomTabItem } from "@/components/dashboard/room-header";
import { RoomRightRail } from "@/components/dashboard/room-right-rail";
import { useFacieStore } from "@/lib/store";

export default function TripRoomLayout({ children }: { children: ReactNode }) {
  const tNav = useTranslations("nav");
  const params = useParams<{ slug: string }>();
  const pathname = usePathname();
  const slug = params?.slug || "";
  const { getTripBySlug, isTripsLoading } = useFacieStore();
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  useEffect(() => {
    const openSheet = () => setMobileChatOpen(true);
    window.addEventListener("facie:open-coorganizer", openSheet);
    return () => window.removeEventListener("facie:open-coorganizer", openSheet);
  }, []);

  const trip = getTripBySlug(slug);
  if (!trip) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
        <h1 className="font-display text-2xl font-bold text-on-surface">
          {isTripsLoading ? tNav("loadingRoom") : tNav("roomNotFound")}
        </h1>
        <p className="text-sm text-on-surface-variant max-w-md">
          {isTripsLoading ? tNav("syncingRoom") : tNav("roomNotFoundBody")}
        </p>
        {!isTripsLoading && (
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-lg bg-primary-container text-white text-sm font-semibold hover:bg-primary transition-colors"
          >
            {tNav("backToMyTrips")}
          </Link>
        )}
      </main>
    );
  }

  const basePath = `/dashboard/rooms/${encodeURIComponent(trip.slug)}`;
  const rawBasePath = `/dashboard/rooms/${slug}`;

  const tabs: RoomTabItem[] = [
    { href: basePath, label: tNav("overview"), key: "overview" },
    { href: `${basePath}/participants`, label: tNav("participants"), key: "participants" },
    { href: `${basePath}/transport`, label: tNav("transport"), key: "transport" },
    { href: `${basePath}/schedule`, label: tNav("schedule"), key: "schedule" },
    { href: `${basePath}/bookings`, label: tNav("bookings"), key: "bookings" },
  ];

  const activeTab =
    tabs.find((t) =>
      t.key === "overview"
        ? pathname === basePath || pathname === rawBasePath
        : pathname.startsWith(t.href) || pathname.startsWith(`${rawBasePath}/${t.key}`)
    ) ?? tabs[0];

  const openPollCount = trip.polls.filter((p) => p.status === "open").length;

  return (
    <div className="flex flex-col flex-1 w-full">
      <RoomHeader
        trip={trip}
        tabs={tabs}
        activeTabKey={activeTab.key}
        openPollCount={openPollCount}
        onOpenMobileCoOrganizer={() => setMobileChatOpen(true)}
      />

      {/* Main 12-Column Split Workspace + Persistent Right Rail */}
      <main className="w-full px-4 sm:px-8 py-6 bg-background flex-1">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 min-w-0 flex flex-col gap-6">{children}</div>
          <div className="hidden xl:block xl:col-span-4 min-w-0 xl:sticky xl:top-28">
            <RoomRightRail trip={trip} variant={activeTab.key} />
          </div>
        </div>
      </main>

      {/* Mobile Floating Co-Organizer Chat Trigger */}
      <button
        type="button"
        onClick={() => setMobileChatOpen(true)}
        className="xl:hidden fixed bottom-20 right-4 z-40 px-4 py-2.5 rounded-full bg-primary text-white shadow-lg flex items-center gap-2 text-xs font-semibold"
      >
        <Bot className="w-4 h-4" />
        <span>{tNav("coOrganizer")}</span>
        {openPollCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
            {openPollCount} poll
          </span>
        )}
      </button>

      {/* Mobile Co-Organizer Sheet */}
      {mobileChatOpen && (
        <div className="xl:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-on-surface/40 backdrop-blur-xs"
            onClick={() => setMobileChatOpen(false)}
          />
          <div className="relative z-10 bg-background rounded-t-2xl max-h-[88dvh] overflow-y-auto p-4 shadow-2xl border-t border-border-stone">
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-sm font-bold flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-primary" />
                {tNav("coOrganizerLedger")}
              </span>
              <button
                type="button"
                aria-label="Close Co-Organizer sheet"
                onClick={() => setMobileChatOpen(false)}
                className="p-1.5 rounded-lg bg-surface-container text-on-surface-variant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <RoomRightRail trip={trip} variant={activeTab.key} />
          </div>
        </div>
      )}
    </div>
  );
}
