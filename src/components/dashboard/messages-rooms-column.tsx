"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Compass, Search, Vote, X } from "lucide-react";
import {
  pickCoverGradient,
  resolveHostDisplay,
  type ViewerIdentity,
} from "@/lib/trip-card-display";
import type { TripRoom } from "@/lib/types";

type RoomFilter = "active" | "past";

function formatLastMessagePreview(
  trip: TripRoom,
  currentUser: ViewerIdentity,
  youLabel: string,
  emptyLabel: string
): string {
  const last = trip.messages[trip.messages.length - 1];
  if (!last) return emptyLabel;

  const selfId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUser.userId;
  const isMe = last.senderId === selfId || last.senderId === currentUser.userId;

  let senderLabel = last.senderName;
  if (isMe) {
    senderLabel = youLabel;
  } else if (last.senderId === "ai_agent") {
    senderLabel = "Facie";
  } else {
    const { participants } = resolveHostDisplay(trip, currentUser);
    const matched = participants.find((p) => p.userId === last.senderId);
    senderLabel = matched ? matched.name.split(" ")[0] : last.senderName.split(" ")[0];
  }

  return `${senderLabel}: ${last.content}`;
}

export function MessagesRoomsColumn({
  trips,
  selectedSlug,
  currentUser,
  onSelectRoom,
}: {
  trips: TripRoom[];
  selectedSlug: string | null;
  currentUser: ViewerIdentity;
  onSelectRoom: (slug: string) => void;
}) {
  const t = useTranslations("messages");
  const tDash = useTranslations("dashboard");
  const tExp = useTranslations("expenses");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RoomFilter>("active");

  const activeTrips = useMemo(
    () => trips.filter((t) => t.status !== "settled" && t.status !== "archived"),
    [trips]
  );
  const pastTrips = useMemo(
    () => trips.filter((t) => t.status === "settled" || t.status === "archived"),
    [trips]
  );

  const hasActive = activeTrips.length > 0;
  const hasPast = pastTrips.length > 0;
  const effectiveFilter: RoomFilter =
    filter === "past" && !hasPast
      ? "active"
      : filter === "active" && !hasActive && hasPast
        ? "past"
        : filter;

  const visibleTrips = useMemo(() => {
    const base = effectiveFilter === "active" ? activeTrips : pastTrips;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.locationSummary.toLowerCase().includes(q) ||
        t.participants.some((p) => p.name.toLowerCase().includes(q))
    );
  }, [effectiveFilter, activeTrips, pastTrips, query]);

  return (
    <aside
      aria-label="Trip chat rooms"
      className="h-full flex flex-col bg-surface-container-low/65 border-r border-border-stone/50"
    >
      <div className="px-4 pt-4 pb-3 border-b border-border-stone/40 flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg font-bold text-on-surface tracking-tight">
              {t("title")}
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-surface-sandstone text-on-surface-variant text-[11px] font-bold tabular-nums">
              {trips.length}
            </span>
          </div>

          {hasActive && hasPast && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-surface-sandstone/80 text-[11px] font-semibold">
              {(["active", "past"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-2 py-0.5 rounded-md transition-colors ${
                    effectiveFilter === tab
                      ? "bg-surface-container-lowest text-on-surface shadow-2xs"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {tab === "active" ? tDash("tabActive") : tDash("tabPast")}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("filterPlaceholder")}
            aria-label={t("filterPlaceholder")}
            className="w-full pl-8.5 pr-7 py-1.5 rounded-xl bg-surface-container-lowest/90 ring-1 ring-border-stone/60 text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear room filter"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-2 flex flex-col gap-1">
        {visibleTrips.length === 0 ? (
          <div className="py-12 px-4 text-center flex flex-col items-center gap-2">
            <Compass className="w-5 h-5 text-on-surface-variant/70" />
            <p className="text-xs text-on-surface-variant">
              {query.trim()
                ? t("noRoomsMatching", { query: query.trim() })
                : t("noRoomsInList")}
            </p>
          </div>
        ) : (
          visibleTrips.map((trip) => {
            const isSelected = trip.slug === selectedSlug;
            const lastMsg = trip.messages[trip.messages.length - 1];
            const openPolls = trip.polls.filter((p) => p.status === "open").length;
            const gradient = pickCoverGradient(trip.slug, trip.coverGradient);
            const isBooked =
              trip.status === "booked" || trip.status === "active" || trip.status === "settled";
            const preview = formatLastMessagePreview(
              trip,
              currentUser,
              tExp("youBadge"),
              t("noMessagesYet")
            );

            return (
              <button
                key={trip.slug}
                type="button"
                onClick={() => onSelectRoom(trip.slug)}
                aria-current={isSelected ? "true" : undefined}
                className={`group relative w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-3 ${
                  isSelected
                    ? "bg-surface-container-lowest shadow-xs ring-1 ring-border-stone/70"
                    : "hover:bg-surface-container-lowest/70"
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-primary"
                  />
                )}

                <div
                  className={`relative w-10 h-10 rounded-xl bg-gradient-to-br ${gradient} text-white font-display text-xs font-bold flex items-center justify-center shrink-0 shadow-2xs`}
                >
                  {trip.title.slice(0, 2).toUpperCase()}
                  <span
                    aria-hidden="true"
                    className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-surface-container-lowest ${
                      isBooked ? "bg-secondary" : "bg-warning-ochre"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-xs sm:text-[13px] font-bold text-on-surface truncate">
                      {trip.title}
                    </span>
                    {lastMsg?.timestampLabel && (
                      <span className="text-[10px] text-on-surface-variant shrink-0">
                        {lastMsg.timestampLabel}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-on-surface-variant truncate mt-0.5">{preview}</p>

                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-on-surface-variant">
                    <span>
                      {t("joinedRatio", {
                        joined: trip.participants.filter((p) => !p.leftAt).length,
                        total: Math.max(1, trip.expectedGroupSize),
                      })}
                    </span>
                    {openPolls > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-warning-ochre/15 text-warning-ochre font-semibold">
                        <Vote className="w-2.5 h-2.5" />
                        {tDash("votesCount", { count: openPolls })}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
