"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ChevronsUpDown,
  Luggage,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Users,
  X,
} from "lucide-react";
import {
  NotificationsButton,
  WorkspaceSearchBox,
} from "@/components/dashboard/workspace-header-tools";
import { useFacieStore } from "@/lib/store";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Trips", icon: Luggage, exact: true },
  { href: "/dashboard/contacts", label: "Contacts", icon: Users },
  { href: "/dashboard/messages", label: "Messages", icon: MessageSquare, badge: 3 },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { currentUser } = useFacieStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isInRoom = pathname.startsWith("/dashboard/rooms/");

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex flex-col gap-1" aria-label="Main workspace navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.exact
          ? pathname === item.href || isInRoom
          : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center justify-between px-4 py-2 rounded-lg transition-colors ${
              active
                ? "bg-surface-sandstone text-on-surface font-semibold shadow-[0_1px_8px_rgba(0,0,0,0.04)]"
                : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon className="w-5 h-5" />
              <span className="font-display text-[15px]">{item.label}</span>
            </div>
            {item.badge && (
              <span className="w-5 h-5 flex items-center justify-center rounded-full bg-primary-container text-on-primary text-[11px] font-semibold">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-background text-on-surface">
      {/* Desktop Left Persistent Sidebar (w-64) */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-64 bg-surface-container-low z-50 flex-col justify-between p-4 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between px-1">
            <Link href="/" className="flex items-center gap-2">
              <Image
                src="/brand/facie_logo_hd_transparent.png"
                alt="Facie"
                width={96}
                height={32}
                className="h-7 w-auto object-contain"
              />
            </Link>
            <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-semibold uppercase tracking-wider">
              AI Travel
            </span>
          </div>
          {renderNavLinks()}
        </div>

        <div className="flex flex-col gap-2 pt-4">
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface-container">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-tertiary-container" />
              <span className="text-[11px] font-semibold text-on-surface-variant">PWA Ready</span>
            </div>
            <span className="text-[11px] font-semibold text-tertiary">Offline Sync</span>
          </div>
          <Link
            href="/dashboard/settings"
            className="flex items-center gap-2.5 p-2 rounded-xl bg-surface-sandstone hover:bg-surface-sandstone/80 transition-colors"
          >
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                {currentUser.initials}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-tertiary-container ring-2 ring-surface-sandstone" />
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-display text-sm font-semibold text-on-surface truncate">
                {currentUser.name}
              </span>
              <span className="text-[11px] text-on-surface-variant">{currentUser.roleLabel}</span>
            </div>
            <ChevronsUpDown className="w-4 h-4 text-on-surface-variant" />
          </Link>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-surface-container-low p-4 flex flex-col justify-between shadow-2xl z-10">
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <Link href="/" onClick={() => setDrawerOpen(false)}>
                  <Image
                    src="/brand/facie_logo_hd_transparent.png"
                    alt="Facie"
                    width={96}
                    height={32}
                    className="h-7 w-auto object-contain"
                  />
                </Link>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface-container text-xs">
              <span className="text-on-surface-variant font-semibold">PWA Offline Sync</span>
              <span className="text-tertiary font-semibold">Active</span>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="lg:pl-64 min-h-screen flex-1 flex flex-col w-full bg-background pb-16 lg:pb-0">
        {/* Top Global Header Bar (shown directly on non-room pages; rooms render dual-row header in RoomShell) */}
        {!isInRoom && (
          <header className="sticky top-0 z-40 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <div className="h-16 w-full px-4 sm:px-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <button
                  type="button"
                  aria-label="Open menu"
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden p-2 rounded-lg bg-surface-container text-on-surface"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <WorkspaceSearchBox />
              </div>

              <div className="flex items-center gap-3">
                <Link
                  href="/"
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-on-primary font-display text-sm font-semibold hover:bg-primary transition-colors shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">New trip</span>
                </Link>
                <NotificationsButton />
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                  {currentUser.initials}
                </div>
              </div>
            </div>
          </header>
        )}

        {children}

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-md border-t border-border-stone px-2 py-1.5 flex items-center justify-around"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href || isInRoom
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold ${
                  active ? "text-primary" : "text-on-surface-variant"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
