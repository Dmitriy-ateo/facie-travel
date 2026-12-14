"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Bell, CalendarDays, CheckCircle2, Search, Vote, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFacieStore } from "@/lib/store";

export function WorkspaceSearchBox({
  compact = false,
  enableShortcut = false,
}: {
  compact?: boolean;
  enableShortcut?: boolean;
}) {
  const tNav = useTranslations("nav");
  const { trips } = useFacieStore();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enableShortcut) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        // Don't hijack Cmd+K when the compact search box is hidden (e.g. mobile < md).
        if (!inputRef.current || inputRef.current.offsetParent === null) return;
        e.preventDefault();
        inputRef.current.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enableShortcut]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return trips
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.regionLabel.toLowerCase().includes(q) ||
          t.locationSummary.toLowerCase().includes(q) ||
          t.bookings.some((b) => b.title.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [trips, query]);

  return (
    <div
      className={`relative transition-all duration-200 ${
        compact
          ? focused || query
            ? "w-56 sm:w-68"
            : "w-44 sm:w-56"
          : "max-w-md w-full"
      }`}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setQuery("");
            inputRef.current?.blur();
          }
        }}
        placeholder={compact ? tNav("searchTripsCompact") : tNav("searchTripsFull")}
        aria-label={tNav("searchTripsFull")}
        className={`w-full pl-8.5 ${
          query ? "pr-8" : enableShortcut ? "pr-12" : "pr-3.5"
        } ${
          compact ? "py-1.5 text-xs" : "py-2 text-[13px]"
        } rounded-xl bg-surface-container-lowest/90 text-on-surface placeholder:text-on-surface-variant/80 ring-1 ring-border-stone/60 hover:ring-border-stone focus:outline-none focus:ring-2 focus:ring-primary/30 focus:bg-surface-container-lowest transition-all`}
      />

      {query ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      ) : (
        enableShortcut && (
          <kbd
            aria-hidden="true"
            className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-surface-sandstone/80 text-on-surface-variant text-[10px] font-semibold font-mono absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            ⌘K
          </kbd>
        )
      )}

      {focused && query.trim().length > 0 && (
        <div
          className={`absolute mt-1.5 bg-surface-container-lowest rounded-xl ring-1 ring-border-stone/80 shadow-xl overflow-hidden z-50 ${
            compact ? "right-0 w-72 max-w-[calc(100vw-2rem)]" : "left-0 right-0"
          }`}
        >
          {matches.length === 0 ? (
            <p className="px-3.5 py-3 text-xs text-on-surface-variant">
              {tNav("noMatchingTripsQuery", { query: query.trim() })}
            </p>
          ) : (
            <ul className="divide-y divide-surface-container">
              {matches.map((trip) => (
                <li key={trip.slug}>
                  <Link
                    href={`/dashboard/rooms/${encodeURIComponent(trip.slug)}`}
                    onClick={() => {
                      setQuery("");
                      setFocused(false);
                    }}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-surface-sandstone/50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-on-surface truncate">
                        {trip.title}
                      </div>
                      <div className="text-[11px] text-on-surface-variant truncate">
                        {trip.dateRangeLabel} · {trip.locationSummary}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

interface NotificationItem {
  id: string;
  slug: string;
  tripTitle: string;
  kind: "poll" | "milestone";
  title: string;
  subtitle: string;
}

function NotificationsDrawer({
  open,
  items,
  onClose,
}: {
  open: boolean;
  items: NotificationItem[];
  onClose: () => void;
}) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) closeBtnRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-on-surface/35 backdrop-blur-xs transition-opacity"
      />

      <aside className="relative z-10 w-full max-w-sm h-full bg-surface-container-lowest shadow-2xl border-l border-border-stone/60 flex flex-col animate-[slideInRight_200ms_ease-out] motion-reduce:animate-none">
        <div className="px-5 py-4 border-b border-border-stone/50 bg-surface-sandstone/40 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-base font-bold text-on-surface leading-tight"
            >
              Notifications
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {items.length === 0
                ? "All caught up across your trips"
                : `${items.length} active ${items.length === 1 ? "update" : "updates"} across your rooms`}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Close notifications"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {items.length === 0 ? (
            <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 gap-3">
              <div className="w-12 h-12 rounded-2xl bg-secondary-container/50 text-secondary flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-on-surface">
                  You&apos;re all caught up
                </p>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Open group votes, upcoming milestones, and trip updates will appear here.
                </p>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/dashboard/rooms/${encodeURIComponent(item.slug)}`}
                    onClick={onClose}
                    className="group flex items-start gap-3 p-3 rounded-xl bg-surface-container-low/70 hover:bg-surface-sandstone/70 ring-1 ring-border-stone/40 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/50 flex items-center justify-center text-secondary shrink-0 mt-0.5">
                      {item.kind === "poll" ? (
                        <Vote className="w-4 h-4" />
                      ) : (
                        <CalendarDays className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-on-surface-variant truncate mt-0.5">
                        {item.tripTitle} · {item.subtitle}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}

export function NotificationsButton({ compact = false }: { compact?: boolean }) {
  const { trips } = useFacieStore();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const items = useMemo(() => {
    const list: NotificationItem[] = [];
    for (const trip of trips) {
      for (const poll of trip.polls) {
        if (poll.status === "open") {
          list.push({
            id: `poll_${trip.slug}_${poll.id}`,
            slug: trip.slug,
            tripTitle: trip.title,
            kind: "poll",
            title: poll.title,
            subtitle: `${poll.closingLabel} · ${poll.options.length} options`,
          });
        }
      }
      for (const ms of trip.milestones.slice(0, 2)) {
        list.push({
          id: `ms_${trip.slug}_${ms.id}`,
          slug: trip.slug,
          tripTitle: trip.title,
          kind: "milestone",
          title: ms.title,
          subtitle: ms.description,
        });
      }
    }
    return list.slice(0, 8);
  }, [trips]);

  const handleClose = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={items.length > 0 ? `Notifications (${items.length} updates)` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`relative ${
          compact ? "w-8 h-8" : "w-9 h-9"
        } rounded-xl bg-surface-container-lowest/90 ring-1 ring-border-stone/60 flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors shrink-0`}
      >
        <Bell className="w-4 h-4" />
        {items.length > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-surface-container-lowest"
          />
        )}
      </button>

      <NotificationsDrawer open={open} items={items} onClose={handleClose} />
    </>
  );
}
