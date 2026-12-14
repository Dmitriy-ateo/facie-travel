"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  CalendarCheck2,
  CalendarDays,
  ChevronDown,
  Download,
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
import { ScheduleOverviewTimeline } from "@/components/dashboard/schedule/schedule-overview-timeline";
import { downloadTripIcs } from "@/lib/client-download";
import {
  extractTripAnchorsForDay,
  resolveTripDestinationLabel,
  resolveTripTimezone,
  scaffoldTripDays,
  type DayAnchorItem,
  type ScheduleActivityInput,
} from "@/lib/schedule-planner";
import { useFacieStore } from "@/lib/store";
import type { ItineraryActivity, ItineraryDay, TripRoom } from "@/lib/types";

function ScheduleExportMenu({
  disabled,
  onDownloadIcs,
}: {
  disabled: boolean;
  onDownloadIcs: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        title={disabled ? "Add at least one scheduled stop to export" : "Export schedule"}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest text-on-surface hover:bg-surface-sandstone/70 text-xs font-semibold ring-1 ring-border-stone/70 disabled:opacity-45 transition-colors"
      >
        <Download className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
        <span>Export</span>
        <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-48 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 shadow-lg p-1.5 z-30 flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDownloadIcs();
            }}
            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-surface-sandstone/70 text-xs font-semibold text-on-surface flex items-center gap-2 transition-colors"
          >
            <CalendarCheck2 className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            Sync Calendar (.ics)
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.print();
            }}
            className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-surface-sandstone/70 text-xs font-semibold text-on-surface flex items-center gap-2 transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
            Print / Save PDF
          </button>
        </div>
      )}
    </div>
  );
}

function ScheduleHeader({
  trip,
  dayCount,
  activeTravelers,
  totalScheduledStops,
  onAddStop,
  onDownloadIcs,
}: {
  trip: TripRoom;
  dayCount: number;
  activeTravelers: number;
  totalScheduledStops: number;
  onAddStop: () => void;
  onDownloadIcs: () => void;
}) {
  return (
    <section className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex flex-col gap-1 min-w-0">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
          Schedule
        </h1>
        <p className="text-xs text-on-surface-variant flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            {trip.dateRangeLabel} · {dayCount} {dayCount === 1 ? "day" : "days"}
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            {activeTravelers} {activeTravelers === 1 ? "traveler" : "travelers"}
          </span>
          <span>·</span>
          <span className="font-semibold text-on-surface">
            {totalScheduledStops} {totalScheduledStops === 1 ? "stop" : "stops"} planned
          </span>
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <ScheduleExportMenu disabled={totalScheduledStops === 0} onDownloadIcs={onDownloadIcs} />
        <button
          type="button"
          onClick={onAddStop}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Stop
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
    <nav
      aria-label="Filter itinerary by day"
      className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]"
    >
      <button
        type="button"
        onClick={() => onSelect("all")}
        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
          selectedDay === "all"
            ? "bg-on-surface text-surface shadow-2xs"
            : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
        }`}
      >
        Overview ({days.length}d)
      </button>
      {days.map((d) => (
        <button
          key={d.day}
          type="button"
          onClick={() => onSelect(d.day)}
          className={`px-2.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
            selectedDay === d.day
              ? "bg-primary text-white shadow-2xs"
              : "bg-surface-container-lowest ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <span>
            D{d.day} · {d.dateLabel}
          </span>
          {d.activities.length > 0 && (
            <span
              className={`px-1.5 rounded-full text-[10px] tabular-nums ${
                selectedDay === d.day
                  ? "bg-white/20 text-white"
                  : "bg-primary/12 text-primary font-bold"
              }`}
            >
              {d.activities.length}
            </span>
          )}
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
        Ideas{ideasCount > 0 ? ` (${ideasCount})` : ""}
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
  onQuickAdd: (time: string, preset: Partial<ScheduleActivityInput>) => void;
}) {
  return (
    <section className="rounded-2xl bg-gradient-to-br from-surface-sandstone/75 to-surface-container-lowest ring-1 ring-border-stone/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          All {dayCount} days ready — plan together or collect ideas below
        </div>
        <p className="text-xs text-on-surface-variant max-w-xl">
          Propose stops with destination local time (they sort automatically into Morning, Afternoon,
          and Evening) or drop unscheduled picks into Ideas.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() =>
            onQuickAdd("15:00", {
              day: 1,
              time: "15:00",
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
            onQuickAdd("19:30", {
              day: 1,
              time: "19:30",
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
  const [modalTime, setModalTime] = useState("09:00");
  const [preset, setPreset] = useState<Partial<ScheduleActivityInput> | null>(null);
  const [editing, setEditing] = useState<{
    dayNumber: number;
    activity: ItineraryActivity;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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

  const anchorsByDay = useMemo(() => {
    const map = new Map<number, DayAnchorItem[]>();
    if (!trip) return map;
    for (const d of days) {
      map.set(d.day, extractTripAnchorsForDay(trip, d.day, d.isoDate, days.length));
    }
    return map;
  }, [trip, days]);

  if (!trip) return null;

  const isOrganizer =
    trip.organizerId === currentUser.userId ||
    trip.participants.some((p) => p.userId === currentUser.userId && p.role === "organizer");
  const activeTravelers = Math.max(1, trip.participants.filter((p) => !p.leftAt).length);
  const totalScheduledStops = days.reduce((sum, d) => sum + d.activities.length, 0);
  const timezoneLabel = resolveTripTimezone(trip);
  const defaultLoc = resolveTripDestinationLabel(trip);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const openAddModal = (
    dayNumber = 1,
    presetTime = "09:00",
    quickPreset?: Partial<ScheduleActivityInput>
  ) => {
    setEditing(null);
    setPreset(quickPreset ?? null);
    setModalDay(dayNumber);
    setModalTime(presetTime);
    setModalOpen(true);
  };

  const focusedDay = selectedDay === "all" || selectedDay === 0 ? null : days.find((d) => d.day === selectedDay) ?? null;

  const dayCardActions = {
    currency: trip.currency,
    timezoneLabel,
    participants: trip.participants,
    currentUserId: currentUser.userId,
    isOrganizer,
    onAddStop: (dNum: number, timeStr?: string) => openAddModal(dNum, timeStr ?? "09:00"),
    onEditStop: (dayNumber: number, activity: ItineraryActivity) => {
      setEditing({ dayNumber, activity });
      setPreset(null);
      setModalOpen(true);
    },
    onRemoveStop: (dayNumber: number, activityId: string) => {
      removeScheduleActivity(trip.slug, dayNumber, activityId);
      showToast("Stop removed.");
    },
    onMoveStop: (moveParams: {
      fromDay: number;
      toDay: number;
      activityId: string;
      direction?: "up" | "down";
    }) => moveScheduleActivity(trip.slug, moveParams),
    onToggleVote: (dayNumber: number, activityId: string) =>
      toggleScheduleVote(trip.slug, dayNumber, activityId),
    onToggleLock: (dayNumber: number, activityId: string) =>
      toggleScheduleLock(trip.slug, dayNumber, activityId),
    onUpdateDayMeta: (dayNumber: number, patch: { title?: string; locationTag?: string }) =>
      updateScheduleDayMeta(trip.slug, dayNumber, patch),
  };

  return (
    <div className="flex flex-col gap-5">
      <ScheduleHeader
        trip={trip}
        dayCount={days.length}
        activeTravelers={activeTravelers}
        totalScheduledStops={totalScheduledStops}
        onAddStop={() =>
          openAddModal(
            selectedDay === "all" ? 1 : selectedDay,
            selectedDay === 0 ? "" : "09:00"
          )
        }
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

      {totalScheduledStops === 0 && selectedDay === "all" && (
        <ScheduleStarterBanner
          dayCount={days.length}
          defaultLoc={defaultLoc}
          onQuickAdd={(timeStr, quickPreset) => openAddModal(1, timeStr, quickPreset)}
        />
      )}

      {selectedDay === "all" && (
        <div className="flex flex-col gap-5">
          <ScheduleOverviewTimeline
            days={days}
            anchorsByDay={anchorsByDay}
            ideas={ideasDay.activities}
            onSelectDay={(d) => setSelectedDay(d)}
            onAddStop={(d) => openAddModal(d, "09:00")}
            onQuickAssignIdea={(activityId, toDay) => {
              moveScheduleActivity(trip.slug, { fromDay: 0, toDay, activityId });
              showToast(`Scheduled onto Day ${toDay}.`);
            }}
          />
          <ScheduleDayCard day={ideasDay} allDays={days} anchors={[]} {...dayCardActions} />
        </div>
      )}

      {focusedDay && (
        <ScheduleDayCard
          key={focusedDay.day}
          day={focusedDay}
          allDays={days}
          anchors={anchorsByDay.get(focusedDay.day) ?? []}
          onBackToAllDays={() => setSelectedDay("all")}
          {...dayCardActions}
        />
      )}

      {selectedDay === 0 && (
        <ScheduleDayCard
          day={ideasDay}
          allDays={days}
          anchors={[]}
          onBackToAllDays={() => setSelectedDay("all")}
          {...dayCardActions}
        />
      )}

      <ScheduleActivityModal
        open={modalOpen}
        days={days}
        currency={trip.currency}
        timezoneLabel={timezoneLabel}
        defaultDay={modalDay}
        defaultTime={modalTime}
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
