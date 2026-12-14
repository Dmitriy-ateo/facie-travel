"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronsUpDown,
  Luggage,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  User,
  Users,
  X,
} from "lucide-react";
import {
  NotificationsButton,
  WorkspaceSearchBox,
} from "@/components/dashboard/workspace-header-tools";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useTranslations } from "next-intl";
import { useFacieStore, type UserProfile } from "@/lib/store";

const SIDEBAR_STORAGE_KEY = "facie_sidebar_collapsed_v1";

interface NavItemConfig {
  href: string;
  labelKey: "trips" | "contacts" | "messages";
  icon: typeof Luggage;
  exact?: boolean;
}

const NAV_ITEMS: ReadonlyArray<NavItemConfig> = [
  { href: "/dashboard", labelKey: "trips", icon: Luggage, exact: true },
  { href: "/dashboard/contacts", labelKey: "contacts", icon: Users },
  { href: "/dashboard/messages", labelKey: "messages", icon: MessageSquare },
];

function isNavItemActive(item: NavItemConfig, pathname: string, isInRoom: boolean): boolean {
  return item.exact ? pathname === item.href || isInRoom : pathname.startsWith(item.href);
}

function SidebarNavList({
  pathname,
  isInRoom,
  collapsed,
  activeTripCount,
  onNavigate,
}: {
  pathname: string;
  isInRoom: boolean;
  collapsed: boolean;
  activeTripCount: number;
  onNavigate?: () => void;
}) {
  const tNav = useTranslations("nav");
  return (
    <nav className="flex flex-col gap-1.5" aria-label="Main workspace navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const label = tNav(item.labelKey);
        const active = isNavItemActive(item, pathname, isInRoom);
        const badgeCount = item.href === "/dashboard" && activeTripCount > 0 ? activeTripCount : 0;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={`group relative flex items-center rounded-xl transition-all duration-200 ${
              collapsed ? "justify-center w-11 h-11 mx-auto" : "justify-between px-3.5 py-2.5"
            } ${
              active
                ? "bg-surface-sandstone/90 text-on-surface font-semibold shadow-xs ring-1 ring-border-stone/60"
                : "text-on-surface-variant hover:bg-surface-container-high/80 hover:text-on-surface"
            }`}
          >
            {active && !collapsed && (
              <span
                className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary"
                aria-hidden="true"
              />
            )}

            <div className={`flex items-center ${collapsed ? "justify-center" : "gap-3 min-w-0"}`}>
              <Icon
                className={`w-[19px] h-[19px] shrink-0 transition-colors ${
                  active ? "text-primary" : "text-on-surface-variant group-hover:text-on-surface"
                }`}
              />
              {!collapsed && (
                <span className="font-display text-sm truncate">{label}</span>
              )}
            </div>

            {badgeCount > 0 && !collapsed && (
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed/80 text-on-primary-fixed text-[11px] font-bold tabular-nums">
                {badgeCount}
              </span>
            )}

            {badgeCount > 0 && collapsed && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-surface-container-low"
                aria-hidden="true"
              />
            )}

            {collapsed && (
              <span
                role="tooltip"
                className="pointer-events-none absolute left-full ml-3 px-2.5 py-1 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-semibold whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 shadow-md z-50"
              >
                {label}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function DesktopSidebar({
  pathname,
  isInRoom,
  collapsed,
  activeTripCount,
  currentUser,
  onToggleCollapse,
}: {
  pathname: string;
  isInRoom: boolean;
  collapsed: boolean;
  activeTripCount: number;
  currentUser: UserProfile;
  onToggleCollapse: () => void;
}) {
  const tNav = useTranslations("nav");
  return (
    <aside
      className={`hidden lg:flex fixed left-0 top-0 h-screen bg-surface-container-lowest/95 backdrop-blur-md border-r border-border-stone/60 z-50 flex-col justify-between transition-all duration-300 motion-reduce:transition-none ${
        collapsed ? "w-[76px] px-3 py-4" : "w-64 p-4"
      }`}
    >
      {/* Floating Edge Collapse/Expand Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Expand sidebar (Cmd+B)" : "Collapse sidebar (Cmd+B)"}
        title={collapsed ? "Expand sidebar (⌘B)" : "Collapse sidebar (⌘B)"}
        className="absolute -right-3.5 top-6 w-7 h-7 rounded-full bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-sm text-on-surface-variant hover:text-primary hover:ring-primary/40 flex items-center justify-center transition-all z-50"
      >
        {collapsed ? (
          <PanelLeftOpen className="w-3.5 h-3.5" />
        ) : (
          <PanelLeftClose className="w-3.5 h-3.5" />
        )}
      </button>

      <div className="flex flex-col gap-6">
        <div
          className={`flex items-center ${collapsed ? "justify-center" : "justify-between px-1.5"}`}
        >
          <Link href="/" className="flex items-center gap-2 group" aria-label="Facie Travel Home">
            {collapsed ? (
              <Image
                src="/brand/facie_icon_hd_transparent.png"
                alt="Facie"
                width={32}
                height={32}
                className="w-8 h-8 object-contain transition-transform group-hover:scale-105"
              />
            ) : (
              <Image
                src="/brand/facie_logo_hd_transparent.png"
                alt="Facie"
                width={102}
                height={32}
                className="h-7 w-auto object-contain transition-transform group-hover:scale-[1.02]"
              />
            )}
          </Link>
        </div>

        <SidebarNavList
          pathname={pathname}
          isInRoom={isInRoom}
          collapsed={collapsed}
          activeTripCount={activeTripCount}
        />
      </div>

      {/* Bottom Language + Profile Card */}
      <div className="pt-3 border-t border-surface-container flex flex-col gap-2.5">
        <div className={collapsed ? "flex justify-center" : "flex items-center justify-between px-1"}>
          {!collapsed && (
            <span className="text-[11px] font-semibold text-on-surface-variant">
              {tNav("language")}
            </span>
          )}
          <LanguageSwitcher variant="pill" collapsed={collapsed} />
        </div>
        <Link
          href="/dashboard/settings"
          aria-current={pathname.startsWith("/dashboard/settings") ? "page" : undefined}
          title={collapsed ? `${currentUser.name} · Profile & Settings` : undefined}
          aria-label={collapsed ? `${currentUser.name} profile and settings` : undefined}
          className={`group relative flex items-center rounded-xl transition-all ${
            collapsed
              ? pathname.startsWith("/dashboard/settings")
                ? "justify-center p-1.5 bg-surface-sandstone ring-1 ring-primary/40"
                : "justify-center p-1.5 hover:bg-surface-sandstone/70"
              : pathname.startsWith("/dashboard/settings")
                ? "gap-2.5 p-2 bg-surface-sandstone ring-1 ring-primary/40 shadow-xs"
                : "gap-2.5 p-2 bg-surface-sandstone/70 hover:bg-surface-sandstone ring-1 ring-border-stone/40"
          }`}
        >
          <div className="relative shrink-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white text-xs font-bold shadow-xs">
              {currentUser.initials}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-secondary ring-2 ring-surface-container-lowest" />
          </div>
          {!collapsed && (
            <>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-display text-sm font-semibold text-on-surface truncate">
                  {currentUser.name}
                </span>
                <span className="text-[11px] text-on-surface-variant truncate">
                  {currentUser.email || currentUser.roleLabel}
                </span>
              </div>
              <ChevronsUpDown className="w-4 h-4 text-on-surface-variant shrink-0" />
            </>
          )}
          {collapsed && (
            <span
              role="tooltip"
              className="pointer-events-none absolute left-full ml-3 px-2.5 py-1 rounded-lg bg-inverse-surface text-inverse-on-surface text-xs font-semibold whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-all duration-150 shadow-md z-50"
            >
              {currentUser.name} · Settings
            </span>
          )}
        </Link>
      </div>
    </aside>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const { currentUser, trips } = useFacieStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const isInRoom = pathname.startsWith("/dashboard/rooms/");
  const activeTripCount = trips.filter(
    (t) => t.status !== "settled" && t.status !== "archived"
  ).length;

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1");
    } catch {
      // Ignore storage errors in private browsing
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "b") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      toggleCollapsed();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex bg-background text-on-surface">
      <DesktopSidebar
        pathname={pathname}
        isInRoom={isInRoom}
        collapsed={collapsed}
        activeTripCount={activeTripCount}
        currentUser={currentUser}
        onToggleCollapse={toggleCollapsed}
      />

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-on-surface/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full bg-surface-container-lowest p-4 flex flex-col justify-between shadow-2xl z-10">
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
              <SidebarNavList
                pathname={pathname}
                isInRoom={isInRoom}
                collapsed={false}
                activeTripCount={activeTripCount}
                onNavigate={() => setDrawerOpen(false)}
              />
            </div>

            <Link
              href="/dashboard/settings"
              onClick={() => setDrawerOpen(false)}
              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-sandstone/70 text-xs"
            >
              <div className="w-8 h-8 rounded-full bg-primary text-white font-bold flex items-center justify-center">
                {currentUser.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display font-semibold text-on-surface truncate">
                  {currentUser.name}
                </div>
                <div className="text-[11px] text-on-surface-variant truncate">
                  {currentUser.email || "Profile & Settings"}
                </div>
              </div>
            </Link>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={`min-h-screen flex-1 flex flex-col w-full bg-background pb-16 lg:pb-0 transition-all duration-300 motion-reduce:transition-none ${
          collapsed ? "lg:pl-[76px]" : "lg:pl-64"
        }`}
      >
        {!isInRoom && (
          <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-xl border-b border-border-stone/50">
            <div className="h-14 w-full px-4 sm:px-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  aria-label="Open menu"
                  onClick={() => setDrawerOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-surface-container-lowest/90 ring-1 ring-border-stone/60 text-on-surface"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <WorkspaceSearchBox enableShortcut />
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-display text-xs sm:text-sm font-semibold hover:brightness-105 transition-all shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">New trip</span>
                </Link>
                <NotificationsButton />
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
            const active = isNavItemActive(item, pathname, isInRoom);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold ${
                  active ? "text-primary" : "text-on-surface-variant"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tNav(item.labelKey)}</span>
              </Link>
            );
          })}
          <Link
            href="/dashboard/settings"
            aria-current={pathname.startsWith("/dashboard/settings") ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-semibold ${
              pathname.startsWith("/dashboard/settings") ? "text-primary" : "text-on-surface-variant"
            }`}
          >
            <User className="w-5 h-5" />
            <span>{tNav("profile")}</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}
