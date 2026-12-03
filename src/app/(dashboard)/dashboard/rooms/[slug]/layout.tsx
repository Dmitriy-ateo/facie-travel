"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Bot, MessageCircle, Plus, X } from "lucide-react";
import { useFacieStore } from "@/lib/store";
import { RoomRightRail } from "@/components/dashboard/room-right-rail";
import {
  NotificationsButton,
  WorkspaceSearchBox,
} from "@/components/dashboard/workspace-header-tools";

export default function TripRoomLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ slug: string }>();
  const pathname = usePathname();
  const slug = params?.slug || "";
  const { getTripBySlug, currentUser, isTripsLoading } = useFacieStore();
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
          {isTripsLoading ? "Loading trip room..." : "Trip room not found"}
        </h1>
        <p className="text-sm text-on-surface-variant max-w-md">
          {isTripsLoading
            ? "Syncing your trip workspace from Convex."
            : "This trip may have been deleted or you may not have access to it."}
        </p>
        {!isTripsLoading && (
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-lg bg-primary-container text-white text-sm font-semibold hover:bg-primary transition-colors"
          >
            Back to My Trips
          </Link>
        )}
      </main>
    );
  }
  const basePath = `/dashboard/rooms/${slug}`;

  const tabs = [
    { href: basePath, label: "Overview", key: "overview" as const },
    { href: `${basePath}/participants`, label: "Participants", key: "participants" as const },
    { href: `${basePath}/transport`, label: "Transport", key: "transport" as const },
    { href: `${basePath}/schedule`, label: "Schedule", key: "schedule" as const },
    { href: `${basePath}/bookings`, label: "Bookings", key: "bookings" as const },
  ];

  const activeTab =
    tabs.find((t) => (t.key === "overview" ? pathname === basePath : pathname.startsWith(t.href))) ??
    tabs[0];

  const openPollCount = trip.polls.filter((p) => p.status === "open").length;

  return (
    <div className="flex flex-col flex-1 w-full">
      {/* Dual-Row Sticky Room Header (matches all 5 room prototypes) */}
      <header className="sticky top-0 z-40 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="w-full px-4 sm:px-8 pt-2.5 flex flex-col gap-2">
          {/* Row 1: Global Search + Actions */}
          <div className="flex items-center justify-between gap-4">
            <WorkspaceSearchBox compact />

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/"
                className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-primary-container text-white font-display text-xs sm:text-sm font-semibold hover:bg-primary transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">New trip</span>
              </Link>
              <NotificationsButton compact />
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                {currentUser.initials}
              </div>
            </div>
          </div>

          {/* Row 2: 5 Room Sub-Navigation Tabs + AI Active Badge */}
          <div className="flex items-center justify-between border-b border-border-stone gap-4">
            <nav className="flex items-center gap-2 overflow-x-auto no-scrollbar" aria-label="Trip room sections">
              {tabs.map((tab) => {
                const isActive = tab.key === activeTab.key;
                return (
                  <Link
                    key={tab.key}
                    href={tab.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`pb-2 px-2.5 text-[13px] whitespace-nowrap transition-colors border-b-2 ${
                      isActive
                        ? "text-primary-container border-primary-container font-semibold"
                        : "text-on-surface-variant border-transparent hover:text-on-surface font-medium"
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-1.5 pb-2 shrink-0">
              <span className="w-2 h-2 rounded-full bg-tertiary-container animate-pulse" />
              <span className="text-[11px] font-semibold text-tertiary">
                Facie AI Co-organizer Active
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main 12-Column Split Workspace + Persistent Right Rail */}
      <main className="w-full px-4 sm:px-8 py-6 bg-background flex-1">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 min-w-0 flex flex-col gap-6">{children}</div>
          <div className="hidden xl:block xl:col-span-4 min-w-0">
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
        <span>Co-Organizer</span>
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
                Facie Co-Organizer &amp; Ledger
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
