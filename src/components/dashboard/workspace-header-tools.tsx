"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Bell, CalendarDays, Search, Vote } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useFacieStore } from "@/lib/store";

export function WorkspaceSearchBox({ compact = false }: { compact?: boolean }) {
  const { trips } = useFacieStore();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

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
      className="relative max-w-md w-full"
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setFocused(false);
        }
      }}
    >
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search trips, itineraries, flights..."
        aria-label="Search trips, itineraries, flights"
        className={`w-full pl-9 pr-4 ${
          compact ? "py-1.5" : "py-2"
        } rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant text-[13px] focus:outline-none focus:ring-1 focus:ring-primary-container border border-border-stone/40`}
      />
      {focused && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 bg-surface-container-lowest rounded-xl border border-border-stone shadow-lg overflow-hidden z-50">
          {matches.length === 0 ? (
            <p className="px-3.5 py-3 text-xs text-on-surface-variant">
              No matching trips for &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-surface-container">
              {matches.map((trip) => (
                <li key={trip.slug}>
                  <Link
                    href={`/dashboard/rooms/${trip.slug}`}
                    onClick={() => setQuery("")}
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

export function NotificationsButton({ compact = false }: { compact?: boolean }) {
  const { trips } = useFacieStore();
  const [open, setOpen] = useState(false);

  const items = useMemo(() => {
    const list: Array<{
      id: string;
      slug: string;
      tripTitle: string;
      kind: "poll" | "milestone";
      title: string;
      subtitle: string;
    }> = [];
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

  return (
    <>
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen(true)}
        className={`relative ${
          compact ? "w-8 h-8" : "w-9 h-9"
        } rounded-lg bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors`}
      >
        <Bell className="w-4 h-4" />
        {items.length > 0 && (
          <span
            className={`absolute ${
              compact ? "top-1.5 right-1.5" : "top-2 right-2"
            } w-2 h-2 rounded-full bg-primary-container`}
          />
        )}
      </button>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Trip Updates & Open Votes"
        subtitle={`${items.length} active items across your trip rooms`}
      >
        {items.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-3">
            You&apos;re all caught up — no pending polls or milestones.
          </p>
        ) : (
          <ul className="divide-y divide-surface-container max-h-80 overflow-y-auto -mx-1 px-1">
            {items.map((item) => (
              <li key={item.id} className="py-2.5">
                <Link
                  href={`/dashboard/rooms/${item.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-2.5 group"
                >
                  <div className="w-7 h-7 rounded-lg bg-surface-sandstone flex items-center justify-center text-secondary shrink-0 mt-0.5">
                    {item.kind === "poll" ? (
                      <Vote className="w-3.5 h-3.5" />
                    ) : (
                      <CalendarDays className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-on-surface group-hover:text-primary transition-colors truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {item.tripTitle} · {item.subtitle}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant mt-1 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </ModalDialog>
    </>
  );
}
