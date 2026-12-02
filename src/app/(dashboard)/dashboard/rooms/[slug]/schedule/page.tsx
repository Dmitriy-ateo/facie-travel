"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  BadgeCheck,
  CalendarCheck2,
  CalendarDays,
  FileDown,
  Map as MapIcon,
  MapPin,
  Navigation,
  Users,
  WifiOff,
} from "lucide-react";
import { ScheduleDayAccordion } from "@/components/dashboard/schedule-day-accordion";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";
import { downloadTripIcs } from "@/lib/client-download";

export default function RoomSchedulePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "sicily-2026";
  const { getTripBySlug } = useFacieStore();
  const trip = getTripBySlug(slug) ?? SEED_TRIPS[0];

  const accordionRef = useRef<HTMLDivElement>(null);
  const [allExpanded, setAllExpanded] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const handleToggleAll = () => {
    const next = !allExpanded;
    setAllExpanded(next);
    if (accordionRef.current) {
      const items = accordionRef.current.querySelectorAll<HTMLDetailsElement>(
        "details.facie-accordion"
      );
      items.forEach((el) => {
        el.open = next;
      });
    }
  };

  const totalKm = trip.transportLegs.reduce((s, l) => s + l.distanceKm, 0);

  return (
    <div className="flex flex-col gap-6">
      <section className="w-full bg-surface-sandstone rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
              {trip.status === "booked" ? "Confirmed Trip" : "In Planning"}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-[11px] font-semibold flex items-center gap-1">
              <WifiOff className="w-3.5 h-3.5 text-tertiary" />
              Offline Cached for PWA Ready
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-on-surface tracking-tight truncate">
            {trip.title}
          </h1>
          <p className="text-xs text-on-surface-variant flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" /> {trip.dateRangeLabel} ({trip.itinerary.length}{" "}
              Days)
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> {trip.participants.length} Travelers
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-lowest shadow-xs">
            <BadgeCheck className="w-5 h-5 text-tertiary" />
            <div>
              <div className="text-xs font-semibold text-on-surface">
                {trip.itinerary.length} Days Curated
              </div>
              <div className="text-[10px] text-on-surface-variant">POI hours verified ≤72h TTL</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadTripIcs(trip);
              showToast(`Downloaded ${trip.slug}-itinerary.ics for Apple/Google Calendar!`);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container-high text-xs font-semibold shadow-xs"
          >
            <CalendarCheck2 className="w-4 h-4 text-primary" />
            <span>Sync Cal (.ics)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.print();
              showToast("Opening print-ready PDF itinerary...");
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary-container text-white hover:bg-primary text-xs font-semibold shadow-xs"
          >
            <FileDown className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </section>

      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-on-surface">
            Day-by-Day Curated Flow
          </h2>
          <p className="text-xs text-on-surface-variant">
            Optimized for route efficiency, POI open-hours freshness, and group dining preferences.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={allExpanded}
          onClick={handleToggleAll}
          className="text-xs font-semibold text-on-surface-variant hover:text-on-surface px-3 py-1.5 rounded-lg bg-surface-container-low transition-colors"
        >
          {allExpanded ? "Collapse All" : "Expand All"}
        </button>
      </div>

      <div ref={accordionRef} className="flex flex-col gap-3.5">
        {trip.itinerary.map((day) => (
          <ScheduleDayAccordion key={day.day} day={day} />
        ))}
      </div>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-border-stone/40 flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-tertiary-container/20 text-tertiary flex items-center justify-center">
              <MapIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-on-surface">
                Corridor Route &amp; Offline Waypoints
              </h3>
              <p className="text-xs text-on-surface-variant">
                Driving trail waypoints &amp; offline coordinates cached in PWA
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
            Offline Coordinates Saved
          </span>
        </div>

        <div className="rounded-xl bg-gradient-to-br from-surface-sandstone via-surface-container to-secondary-container/40 p-5 border border-border-stone/60 flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {trip.itinerary.map((d) => (
              <span
                key={d.day}
                className="inline-flex items-center gap-1.5 bg-surface-container-lowest px-2.5 py-1.5 rounded-lg shadow-xs text-xs font-semibold text-on-surface"
              >
                <MapPin className="w-3.5 h-3.5 text-primary" />
                Day {d.day}: {d.locationTag}
              </span>
            ))}
          </div>

          <div className="bg-surface-container-lowest/90 rounded-xl p-3.5 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-4 text-xs">
              <div>
                <span className="text-[10px] text-on-surface-variant block">Total Nights</span>
                <strong className="text-on-surface">{trip.nightsCount} nights</strong>
              </div>
              <div className="w-px h-6 bg-border-stone" />
              <div>
                <span className="text-[10px] text-on-surface-variant block">Total Distance</span>
                <strong className="text-on-surface">
                  {totalKm > 0 ? `${totalKm} km` : "TBD"}
                </strong>
              </div>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trip.locationSummary)}`}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container inline-flex items-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5" />
              Open in Maps Navigator
            </a>
          </div>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2"
        >
          <BadgeCheck className="w-4 h-4 text-secondary-fixed" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
