"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Archive, Compass, Download, History, PlusCircle, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  ActiveTripCard,
  PastTripCard,
  PlanNextTripCard,
} from "@/components/dashboard/trip-cards";
import { triggerBrowserDownload } from "@/lib/client-download";
import { useFacieStore } from "@/lib/store";

type TripTab = "active" | "past" | "archived";

function TripsLoadingSkeleton() {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6"
      aria-label="Loading trips"
      aria-busy="true"
    >
      {[0, 1].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/50 overflow-hidden animate-pulse"
        >
          <div className="h-44 bg-surface-sandstone/80" />
          <div className="p-5 space-y-3">
            <div className="h-12 rounded-xl bg-surface-sandstone/60" />
            <div className="h-10 rounded-xl bg-surface-container-low" />
            <div className="h-10 rounded-xl bg-surface-sandstone/70" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyTripsState({
  tab,
  hasQuery,
  onClearQuery,
}: {
  tab: TripTab;
  hasQuery: boolean;
  onClearQuery: () => void;
}) {
  const t = useTranslations("dashboard");
  const Icon = tab === "archived" ? Archive : tab === "past" ? History : Sparkles;
  const copy = hasQuery
    ? { title: t("emptySearchTitle"), body: t("emptySearchBody") }
    : tab === "active"
      ? { title: t("emptyActiveTitle"), body: t("emptyActiveBody") }
      : tab === "past"
        ? { title: t("emptyPastTitle"), body: t("emptyPastBody") }
        : { title: t("emptyArchivedTitle"), body: t("emptyArchivedBody") };

  return (
    <section className="rounded-2xl border border-dashed border-border-stone/80 bg-surface-container-lowest/80 p-10 sm:p-14 text-center flex flex-col items-center gap-4">
      <div className="w-12 h-12 rounded-2xl bg-surface-sandstone text-primary flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </div>
      <div className="space-y-1.5 max-w-md">
        <h2 className="font-display text-lg font-bold text-on-surface">{copy.title}</h2>
        <p className="text-sm text-on-surface-variant leading-relaxed">{copy.body}</p>
      </div>
      {hasQuery ? (
        <button
          type="button"
          onClick={onClearQuery}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-container text-on-surface hover:bg-surface-container-high transition-colors text-xs font-semibold"
        >
          {t("clearFilter")}
        </button>
      ) : (
        tab === "active" && (
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant transition-colors font-display text-sm font-semibold shadow-xs"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t("planFirstTrip")}</span>
          </Link>
        )
      )}
    </section>
  );
}

export default function DashboardHomePage() {
  const t = useTranslations("dashboard");
  const { trips, currentUser, isTripsLoading, deleteTrip, archiveTrip, restoreTrip } =
    useFacieStore();
  const [tab, setTab] = useState<TripTab>("active");
  const [query, setQuery] = useState("");

  const activeTripsAll = useMemo(
    () => trips.filter((t) => t.status !== "settled" && t.status !== "archived"),
    [trips]
  );
  const pastTripsAll = useMemo(() => trips.filter((t) => t.status === "settled"), [trips]);
  const archivedTripsAll = useMemo(() => trips.filter((t) => t.status === "archived"), [trips]);

  const tabTrips = useMemo(() => {
    const base =
      tab === "active" ? activeTripsAll : tab === "past" ? pastTripsAll : archivedTripsAll;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.locationSummary.toLowerCase().includes(q) ||
        t.participants.some((p) => p.name.toLowerCase().includes(q))
    );
  }, [tab, activeTripsAll, pastTripsAll, archivedTripsAll, query]);

  const overviewSubtitle = useMemo(() => {
    if (activeTripsAll.length === 0) return t("subtitleEmpty");
    const openVotes = activeTripsAll.reduce(
      (sum, item) => sum + item.polls.filter((p) => p.status === "open").length,
      0
    );
    const waitingFriends = activeTripsAll.reduce((sum, item) => {
      if (item.status === "booked") return sum;
      const joined = item.participants.filter((p) => p.quizCompleted && !p.leftAt).length;
      return sum + Math.max(0, item.expectedGroupSize - joined);
    }, 0);
    const base = t("activeTripsCount", { count: activeTripsAll.length });
    const suffix =
      openVotes > 0
        ? t("openVotesCount", { count: openVotes })
        : waitingFriends > 0
          ? t("waitingFriendsCount", { count: waitingFriends })
          : t("allCaughtUp");
    return `${base} · ${suffix}`;
  }, [activeTripsAll, t]);

  const showInlineFilter = trips.length >= 4 || Boolean(query.trim());
  const canExportHistory = (tab === "past" || tab === "archived") && tabTrips.length > 0;

  const handleDownloadArchive = () => {
    const payload = tabTrips.map((t) => ({
      slug: t.slug,
      title: t.title,
      dateRangeLabel: t.dateRangeLabel,
      nightsCount: t.nightsCount,
      currency: t.currency,
      expenses: t.expenses,
      settlements: t.settlements,
    }));
    triggerBrowserDownload(
      JSON.stringify(payload, null, 2),
      "facie-trip-split-history.json",
      "application/json;charset=utf-8"
    );
  };

  const tabs: ReadonlyArray<{ id: TripTab; label: string; count: number }> = [
    { id: "active", label: t("tabActive"), count: activeTripsAll.length },
    { id: "past", label: t("tabPast"), count: pastTripsAll.length },
    { id: "archived", label: t("tabArchived"), count: archivedTripsAll.length },
  ];

  return (
    <main className="w-full px-4 sm:px-8 py-6 sm:py-8 bg-background flex-1">
      <div className="flex flex-col w-full max-w-6xl mx-auto gap-7">
        <header className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
                {t("title")}
              </h1>
              <p className="text-sm text-on-surface-variant">{overviewSubtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="tablist"
                aria-label="Trip status filter"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-sandstone/75 ring-1 ring-border-stone/40"
              >
                {tabs.map((item) => {
                  const selected = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-display text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                        selected
                          ? "bg-surface-container-lowest text-on-surface shadow-xs"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.count > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[11px] tabular-nums ${
                            selected
                              ? "bg-primary-fixed/70 text-primary font-bold"
                              : "text-on-surface-variant"
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {canExportHistory && (
                <button
                  type="button"
                  onClick={handleDownloadArchive}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/60 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-primary" />
                  <span>{t("exportSplits")}</span>
                </button>
              )}
            </div>
          </div>

          {showInlineFilter && (
            <div className="relative max-w-sm">
              <Compass className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("filterPlaceholder")}
                aria-label={t("filterPlaceholder")}
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 text-on-surface placeholder:text-on-surface-variant text-xs sm:text-[13px] focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear trip filter"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </header>

        {isTripsLoading && trips.length === 0 ? (
          <TripsLoadingSkeleton />
        ) : tabTrips.length === 0 ? (
          <EmptyTripsState
            tab={tab}
            hasQuery={Boolean(query.trim())}
            onClearQuery={() => setQuery("")}
          />
        ) : tab === "active" ? (
          <section
            aria-label="Active trips"
            className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6"
          >
            {tabTrips.map((trip) => (
              <ActiveTripCard
                key={trip.slug}
                trip={trip}
                currentUser={currentUser}
                onDelete={deleteTrip}
                onArchive={archiveTrip}
              />
            ))}
            {!query.trim() && <PlanNextTripCard />}
          </section>
        ) : (
          <section
            aria-label={tab === "past" ? "Past trips" : "Archived trips"}
            className="grid grid-cols-1 xl:grid-cols-2 gap-6"
          >
            {tabTrips.map((trip) => (
              <PastTripCard
                key={trip.slug}
                trip={trip}
                onArchive={tab === "past" ? archiveTrip : undefined}
                onRestore={
                  tab === "archived" ? (slug) => restoreTrip(slug, "planning") : undefined
                }
              />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
