"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, Download, History, PlusCircle, SlidersHorizontal } from "lucide-react";
import { ActiveTripCard, PastTripCard } from "@/components/dashboard/trip-cards";
import { useFacieStore } from "@/lib/store";
import { triggerBrowserDownload } from "@/lib/client-download";

export default function DashboardHomePage() {
  const { trips } = useFacieStore();
  const [segment, setSegment] = useState<"all" | "active" | "past">("all");
  const [query, setQuery] = useState("");

  const filteredTrips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter((t) => {
      if (segment === "active" && t.status === "settled") return false;
      if (segment === "past" && t.status !== "settled") return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.locationSummary.toLowerCase().includes(q) ||
        t.participants.some((p) => p.name.toLowerCase().includes(q))
      );
    });
  }, [trips, segment, query]);

  const activeTrips = filteredTrips.filter((t) => t.status !== "settled");
  const pastTrips = filteredTrips.filter((t) => t.status === "settled");
  const totalActiveCount = trips.filter((t) => t.status !== "settled").length;
  const totalPastCount = trips.filter((t) => t.status === "settled").length;

  const handleDownloadArchive = () => {
    const payload = pastTrips.map((t) => ({
      slug: t.slug,
      title: t.title,
      dateRangeLabel: t.dateRangeLabel,
      currency: t.currency,
      expenses: t.expenses,
      settlements: t.settlements,
    }));
    triggerBrowserDownload(
      JSON.stringify(payload, null, 2),
      "facie-settled-trip-archives.json",
      "application/json;charset=utf-8"
    );
  };

  return (
    <main className="w-full px-4 sm:px-8 py-6 bg-background flex-1">
      <div className="flex flex-col w-full max-w-7xl mx-auto">
        <section className="flex flex-col gap-6 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                <span className="text-primary">Workspace // Facie Group AI</span>
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
                <span className="text-on-surface-variant">Live Synchronized</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
                My Trips
              </h1>
              <p className="text-sm sm:text-[15px] text-on-surface-variant max-w-2xl">
                Manage your active group adventures and past travels with Facie AI co-pilot,
                consensus voting, and non-custodial cost split engines.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSegment(segment === "all" ? "active" : "all")}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container text-on-surface hover:bg-surface-container-high transition-colors font-display text-sm font-semibold"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Filter</span>
              </button>
              <Link
                href="/"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-container text-white hover:bg-primary transition-colors font-display text-sm font-semibold shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create new trip</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-1.5 rounded-xl bg-surface-sandstone">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-surface-container-lowest/60 overflow-x-auto">
              {[
                { id: "all", label: "All Trips", count: trips.length },
                { id: "active", label: "Active & Upcoming", count: totalActiveCount },
                { id: "past", label: "Past Trips", count: totalPastCount },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSegment(tab.id as "all" | "active" | "past")}
                  className={`px-4 py-1.5 rounded-lg font-display text-sm font-semibold whitespace-nowrap transition-colors ${
                    segment === tab.id
                      ? "bg-surface-container-lowest text-on-surface shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {tab.label}{" "}
                  <span
                    className={`text-xs ml-1 ${
                      segment === tab.id ? "text-primary font-bold" : "text-on-surface-variant"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative min-w-[260px]">
              <Compass className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search destination or friend..."
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-on-surface-variant text-[13px] focus:outline-none focus:ring-1 focus:ring-primary-container"
              />
            </div>
          </div>
        </section>

        {activeTrips.length > 0 && (
          <section className="flex flex-col gap-4 mb-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-tertiary-container animate-pulse" />
                <h2 className="font-display text-2xl font-semibold text-on-surface">
                  Active &amp; Upcoming
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                  {activeTrips.length} Active
                </span>
              </div>
              <span className="text-[11px] text-on-surface-variant hidden sm:inline">
                Auto-syncing itineraries &amp; group polls
              </span>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {activeTrips.map((trip) => (
                <ActiveTripCard key={trip.slug} trip={trip} />
              ))}
            </div>
          </section>
        )}

        {pastTrips.length > 0 && (
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-on-surface-variant" />
                <h2 className="font-display text-2xl font-semibold text-on-surface">
                  Past Journeys
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-sandstone text-on-surface-variant text-[11px] font-semibold">
                  {pastTrips.length} Completed
                </span>
              </div>
              <button
                type="button"
                onClick={handleDownloadArchive}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>Download Tax &amp; Split Archives</span>
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {pastTrips.map((trip) => (
                <PastTripCard key={trip.slug} trip={trip} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
