"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  CalendarCheck2,
  CalendarDays,
  ExternalLink,
  FileDown,
  Lightbulb,
  Plus,
  Sparkles,
  Users,
  Utensils,
} from "lucide-react";
import { ScheduleActivityModal } from "@/components/dashboard/schedule/schedule-activity-modal";
import { ScheduleDayCard } from "@/components/dashboard/schedule/schedule-day-card";
import { downloadTripIcs } from "@/lib/client-download";
import {
  extractTripAnchorsForDay,
  scaffoldTripDays,
  type ScheduleActivityInput,
} from "@/lib/schedule-planner";
import { useFacieStore } from "@/lib/store";
import type { ItineraryActivity, ItineraryDay, ScheduleSlot, TripRoom } from "@/lib/types";

function ScheduleHeader({
  trip,
  dayCount,
  activeTravelers,
  totalScheduledStops,
  isOrganizer,
  onAddStop,
  onDownloadIcs,
}: {
  trip: TripRoom;
  dayCount: number;
  activeTravelers: number;
  totalScheduledStops: number;
  isOrganizer: boolean;
  onAddStop: () => void;
  onDownloadIcs: () => void;
}) {
  return (
    <section className="w-full bg-surface-sandstone rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
            {trip.status === "booked" ? "Confirmed Trip" : "Collaborative Plan"}
          </span>
          <span className="text-[11px] font-medium text-on-surface-variant">
            {isOrganizer
              ? "Organizer: full schedule edit & lock controls"
              : "Member: propose stops, vote & edit your own picks"}
          </span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-on-surface tracking-tight truncate">
          {trip.title}
        </h1>
        <p className="text-xs text-on-surface-variant flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            {trip.dateRangeLabel} · {dayCount} {dayCount === 1 ? "Day" : "Days"}
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            {activeTravelers} {activeTravelers === 1 ? "Traveler" : "Travelers"}
          </span>
          <span>·</span>
          <span className="font-semibold text-on-surface">
            {totalScheduledStops} {totalScheduledStops === 1 ? "Stop" : "Stops"} Planned
          </span>
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <button
          type="button"
          onClick={onAddStop}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold shadow-xs"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Stop
        </button>
        <button
          type="button"
          disabled={totalScheduledStops === 0}
          title={
            totalScheduledStops === 0
              ? "Add at least one scheduled stop to export"
              : "Download .ics for Apple or Google Calendar"
          }
          onClick={onDownloadIcs}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface hover:bg-surface-container-high text-xs font-semibold ring-1 ring-border-stone/70 disabled:opacity-45"
        >
          <CalendarCheck2 className="w-4 h-4 text-primary" aria-hidden="true" />
          Sync Cal (.ics)
        </button>
        <button
          type="button"
          disabled={totalScheduledStops === 0}
          title={
            totalScheduledStops === 0
              ? "Add at least one scheduled stop to export"
              : "Open print-ready itinerary"
          }
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface hover:bg-surface-container-high text-xs font-semibold ring-1 ring-border-stone/70 disabled:opacity-45"
        >
          <FileDown className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
          Export PDF
        </button>
      </div>
    </section>
  );
}

function ScheduleDayNav({
  days,
  ideasCount,
  selectedDay,
  onSelect,
}: {
  days: ItineraryDay[];
  ideasCount: number;
  selectedDay: number | "all";
  onSelect: (val: number | "all") => void;
}) {
  return (
    <nav aria-label="Filter itinerary by day" className="flex items-center gap-2 overflow-x-auto pb-1">
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
          selectedDay === "all"
            ? "bg-on-surface text-surface shadow-2xs"
            : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
        }`}
      >
        All Days ({days.length})
      </button>
      {days.map((d) => (
        <button
          key={d.day}
          type="button"
          onClick={() => onSelect(d.day)}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
            selectedDay === d.day
              ? "bg-primary text-white shadow-2xs"
              : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <span>
            Day {d.day} · {d.dateLabel}
          </span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              selectedDay === d.day ? "bg-white/20 text-white" : "bg-surface-sandstone text-on-surface"
            }`}
          >
            {d.activities.length}
          </span>
        </button>
      ))}
      <button
        type="button"
        onClick={() => onSelect(0)}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
          selectedDay === 0
            ? "bg-on-surface text-surface shadow-2xs"
            : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
        }`}
      >
        <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
        Ideas ({ideasCount})
      </button>
    </nav>
  );
}

function ScheduleStarterBanner({
  dayCount,
  defaultLoc,
  onQuickAdd,
}: {
  dayCount: number;
  defaultLoc: string;
  onQuickAdd: (slot: ScheduleSlot, preset: Partial<ScheduleActivityInput>) => void;
}) {
  return (
    <section className="rounded-2xl bg-gradient-to-br from-surface-sandstone/75 to-surface-container-lowest ring-1 ring-border-stone/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          All {dayCount} days are ready to plan together
        </div>
        <p className="text-xs text-on-surface-variant max-w-xl">
          Anyone on the trip can propose restaurants, attractions, or timing ideas and vote on
          favorites. Click any day&apos;s + Add button or start with a quick template:
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() =>
            onQuickAdd("afternoon", {
              day: 1,
              slot: "afternoon",
              category: "stay",
              title: "Arrival & Hotel Check-in",
              location: defaultLoc,
            })
          }
          className="px-3 py-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 hover:ring-primary/50 text-xs font-semibold text-on-surface"
        >
          + Arrival &amp; Check-in
        </button>
        <button
          type="button"
          onClick={() =>
            onQuickAdd("evening", {
              day: 1,
              slot: "evening",
              category: "food",
              title: "Welcome Group Dinner",
              location: defaultLoc,
            })
          }
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 hover:ring-primary/50 text-xs font-semibold text-on-surface"
        >
          <Utensils className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          Welcome Dinner
        </button>
        <a
          href="/api/go/klook-activities?src=schedule_empty"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/70 hover:ring-primary/50 text-xs font-semibold text-primary"
        >
          Browse Tours on Klook
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

export default function RoomSchedulePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "";
  const {
    getTripBySlug,
    currentUser,
    addScheduleActivity,
    updateScheduleActivity,
    removeScheduleActivity,
    moveScheduleActivity,
    toggleScheduleVote,
    toggleScheduleLock,
    updateScheduleDayMeta,
  } = useFacieStore();
  const trip = getTripBySlug(slug);

  const [selectedDay, setSelectedDay] = useState<number | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDay, setModalDay] = useState(1);
  const [modalSlot, setModalSlot] = useState<ScheduleSlot>("morning");
  const [preset, setPreset] = useState<Partial<ScheduleActivityInput> | null>(null);
  const [editing, setEditing] = useState<{
    dayNumber: number;
    activity: ItineraryActivity;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const { days, ideasDay } = useMemo(() => {
    if (!trip) {
      return {
        days: [] as ItineraryDay[],
        ideasDay: {
          day: 0,
          dateLabel: "Flexible Backlog",
          isoDate: "",
          title: "Unscheduled Ideas",
          status: "voting" as const,
          statusBadge: "Ideas",
          locationTag: "Destination",
          activities: [],
        },
      };
    }
    return scaffoldTripDays(trip);
  }, [trip]);

  if (!trip) return null;

  const isOrganizer =
    trip.organizerId === currentUser.userId ||
    trip.participants.some((p) => p.userId === currentUser.userId && p.role === "organizer");
  const activeTravelers = Math.max(1, trip.participants.filter((p) => !p.leftAt).length);
  const totalScheduledStops = days.reduce((sum, d) => sum + d.activities.length, 0);
  const defaultLoc =
    trip.locationSummary && trip.locationSummary !== "Voting Open" ? trip.locationSummary : "";

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const openAddModal = (
    dayNumber = 1,
    slot: ScheduleSlot = "morning",
    quickPreset?: Partial<ScheduleActivityInput>
  ) => {
    setEditing(null);
    setPreset(quickPreset ?? null);
    setModalDay(dayNumber);
    setModalSlot(slot);
    setModalOpen(true);
  };

  const visibleDays =
    selectedDay === "all"
      ? [...days, ...(ideasDay.activities.length > 0 ? [ideasDay] : [])]
      : selectedDay === 0
        ? [ideasDay]
        : days.filter((d) => d.day === selectedDay);

  return (
    <div className="flex flex-col gap-5">
      <ScheduleHeader
        trip={trip}
        dayCount={days.length}
        activeTravelers={activeTravelers}
        totalScheduledStops={totalScheduledStops}
        isOrganizer={isOrganizer}
        onAddStop={() => openAddModal(selectedDay === "all" ? 1 : selectedDay, "morning")}
        onDownloadIcs={() => {
          downloadTripIcs({ ...trip, itinerary: days });
          showToast(`Downloaded ${trip.slug}-itinerary.ics`);
        }}
      />

      <ScheduleDayNav
        days={days}
        ideasCount={ideasDay.activities.length}
        selectedDay={selectedDay}
        onSelect={setSelectedDay}
      />

      {totalScheduledStops === 0 && (
        <ScheduleStarterBanner
          dayCount={days.length}
          defaultLoc={defaultLoc}
          onQuickAdd={(slot, quickPreset) => openAddModal(1, slot, quickPreset)}
        />
      )}

      <div className="flex flex-col gap-4">
        {visibleDays.map((day) => (
          <ScheduleDayCard
            key={day.day}
            day={day}
            allDays={days}
            anchors={extractTripAnchorsForDay(trip, day.day, day.isoDate, days.length)}
            currency={trip.currency}
            currentUserId={currentUser.userId}
            isOrganizer={isOrganizer}
            onAddStop={(dNum, slot) => openAddModal(dNum, slot)}
            onEditStop={(dayNumber, activity) => {
              setEditing({ dayNumber, activity });
              setPreset(null);
              setModalOpen(true);
            }}
            onRemoveStop={(dayNumber, activityId) => {
              removeScheduleActivity(trip.slug, dayNumber, activityId);
              showToast("Stop removed.");
            }}
            onMoveStop={(moveParams) => moveScheduleActivity(trip.slug, moveParams)}
            onToggleVote={(dayNumber, activityId) =>
              toggleScheduleVote(trip.slug, dayNumber, activityId)
            }
            onToggleLock={(dayNumber, activityId) =>
              toggleScheduleLock(trip.slug, dayNumber, activityId)
            }
            onUpdateDayMeta={(dayNumber, patch) =>
              updateScheduleDayMeta(trip.slug, dayNumber, patch)
            }
          />
        ))}
      </div>

      <ScheduleActivityModal
        open={modalOpen}
        days={days}
        currency={trip.currency}
        defaultDay={modalDay}
        defaultSlot={modalSlot}
        defaultLocation={defaultLoc}
        initialPreset={preset}
        editingContext={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
          setPreset(null);
        }}
        onCreate={(input) => {
          addScheduleActivity(trip.slug, input);
          showToast("Stop added to schedule.");
        }}
        onUpdate={(dayNum, actId, patch) => {
          updateScheduleActivity(trip.slug, dayNum, actId, patch);
          showToast("Stop updated.");
        }}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-on-surface text-surface text-xs font-semibold shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
