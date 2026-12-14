"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, Clock, Link2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { detectPartnerFromUrl } from "@/lib/affiliate/deeplinks";
import {
  parseLocalTimeMinutes,
  type ScheduleActivityInput,
  type ScheduleActivityPatch,
} from "@/lib/schedule-planner";
import type { ItineraryActivity, ItineraryDay, ScheduleCategory } from "@/lib/types";

interface ScheduleActivityModalProps {
  open: boolean;
  days: ItineraryDay[];
  currency: string;
  timezoneLabel: string;
  defaultDay: number;
  defaultTime?: string;
  defaultLocation?: string;
  initialPreset?: Partial<ScheduleActivityInput> | null;
  editingContext?: { dayNumber: number; activity: ItineraryActivity } | null;
  onClose: () => void;
  onCreate: (input: ScheduleActivityInput) => void;
  onUpdate: (dayNumber: number, activityId: string, patch: ScheduleActivityPatch) => void;
}

interface ActivityFormState {
  day: number;
  time: string;
  category: ScheduleCategory;
  title: string;
  location: string;
  description: string;
  estimatedCostPerPerson: string;
  externalUrl: string;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ScheduleCategory; label: string }> = [
  { value: "sightseeing", label: "Sightseeing & Markets" },
  { value: "food", label: "Food & Drink" },
  { value: "activity", label: "Tours & Activities" },
  { value: "transport", label: "Transit & Transfers" },
  { value: "stay", label: "Stay & Logistics" },
  { value: "downtime", label: "Free Time & Rest" },
];

const QUICK_TIMES: readonly string[] = ["09:00", "12:30", "15:00", "19:00"];

function normalizeToTimeInput(rawTime: string | undefined): string {
  const mins = parseLocalTimeMinutes(rawTime);
  if (mins === null) return "";
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function buildEditingForm(dayNumber: number, activity: ItineraryActivity): ActivityFormState {
  const cost = activity.estimatedCostPerPerson;
  return {
    day: dayNumber,
    time: normalizeToTimeInput(activity.time),
    category: activity.category ?? "sightseeing",
    title: activity.title,
    location: activity.location,
    description: activity.description,
    estimatedCostPerPerson: cost !== undefined ? String(cost) : "",
    externalUrl: activity.externalUrl || "",
  };
}

function buildCreateForm(
  defaultDay: number,
  defaultTime?: string,
  defaultLocation?: string,
  preset?: Partial<ScheduleActivityInput> | null
): ActivityFormState {
  const base: ActivityFormState = {
    day: defaultDay,
    time: normalizeToTimeInput(defaultTime),
    category: "sightseeing",
    title: "",
    location: defaultLocation ?? "",
    description: "",
    estimatedCostPerPerson: "",
    externalUrl: "",
  };
  if (!preset) return base;
  return {
    day: preset.day ?? base.day,
    time: preset.time !== undefined ? normalizeToTimeInput(preset.time) : base.time,
    category: preset.category ?? base.category,
    title: preset.title ?? base.title,
    location: preset.location ?? base.location,
    description: preset.description ?? base.description,
    estimatedCostPerPerson:
      preset.estimatedCostPerPerson !== undefined
        ? String(preset.estimatedCostPerPerson)
        : base.estimatedCostPerPerson,
    externalUrl: preset.externalUrl ?? base.externalUrl,
  };
}

function ActivityFormFields({
  form,
  days,
  currency,
  timezoneLabel,
  detectedLabel,
  onPatch,
}: {
  form: ActivityFormState;
  days: ItineraryDay[];
  currency: string;
  timezoneLabel: string;
  detectedLabel: string | null;
  onPatch: (patch: Partial<ActivityFormState>) => void;
}) {
  const isIdeas = form.day === 0;

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Day</label>
          <div className="relative">
            <select
              value={form.day}
              onChange={(e) => {
                const nextDay = Number(e.target.value);
                onPatch({ day: nextDay, time: nextDay === 0 ? "" : form.time });
              }}
              className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface cursor-pointer"
            >
              {days.map((d) => (
                <option key={d.day} value={d.day}>
                  Day {d.day} · {d.dateLabel}
                </option>
              ))}
              <option value={0}>Ideas Backlog (Unscheduled)</option>
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Category</label>
          <div className="relative">
            <select
              value={form.category}
              onChange={(e) => onPatch({ category: e.target.value as ScheduleCategory })}
              className="w-full appearance-none pl-3 pr-8 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface cursor-pointer"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface flex items-center justify-between mb-1">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            Destination Local Time (optional)
          </span>
          <span className="text-[10px] font-medium text-on-surface-variant">{timezoneLabel}</span>
        </label>
        {isIdeas ? (
          <p className="text-[11px] text-on-surface-variant rounded-lg bg-surface-container-low/60 px-3 py-2">
            Ideas stay unscheduled until assigned to a day.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              value={form.time}
              onChange={(e) => onPatch({ time: e.target.value })}
              className="px-3 py-1.5 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-medium tabular-nums focus:outline-none focus:border-primary"
            />
            {QUICK_TIMES.map((presetTime) => (
              <button
                key={presetTime}
                type="button"
                onClick={() => onPatch({ time: presetTime })}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                  form.time === presetTime
                    ? "bg-primary text-white"
                    : "bg-surface-container-low ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {presetTime}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onPatch({ time: "" })}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                form.time === ""
                  ? "bg-on-surface text-surface"
                  : "bg-surface-container-low ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Anytime
            </button>
          </div>
        )}
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface block mb-1">Stop Title</label>
        <input
          type="text"
          required
          autoFocus
          value={form.title}
          onChange={(e) => onPatch({ title: e.target.value })}
          placeholder="e.g. Old Town Christmas Market & Mulled Wine"
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-primary"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Location / Address
          </label>
          <input
            type="text"
            value={form.location}
            onChange={(e) => onPatch({ location: e.target.value })}
            placeholder="e.g. Old Town Square, Prague"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs focus:outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Est. Cost / Person ({currency})
          </label>
          <input
            type="number"
            min={0}
            step="0.5"
            value={form.estimatedCostPerPerson}
            onChange={(e) => onPatch({ estimatedCostPerPerson: e.target.value })}
            placeholder="Optional (e.g. 25)"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs tabular-nums focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface flex items-center justify-between mb-1">
          <span>Tickets / Reservation Link (optional)</span>
          {detectedLabel && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
              <Link2 className="w-3 h-3" aria-hidden="true" />
              {detectedLabel}
            </span>
          )}
        </label>
        <input
          type="url"
          value={form.externalUrl}
          onChange={(e) => onPatch({ externalUrl: e.target.value })}
          placeholder="https://www.klook.com/... or https://..."
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface block mb-1">
          Notes for the Group (optional)
        </label>
        <textarea
          rows={2}
          value={form.description}
          onChange={(e) => onPatch({ description: e.target.value })}
          placeholder="Dress warm, book 48h ahead, vegan options available..."
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs focus:outline-none focus:border-primary resize-none"
        />
      </div>
    </>
  );
}

export function ScheduleActivityModal({
  open,
  days,
  currency,
  timezoneLabel,
  defaultDay,
  defaultTime,
  defaultLocation,
  initialPreset,
  editingContext,
  onClose,
  onCreate,
  onUpdate,
}: ScheduleActivityModalProps) {
  const isEditing = Boolean(editingContext);
  const [form, setForm] = useState<ActivityFormState>(() =>
    editingContext
      ? buildEditingForm(editingContext.dayNumber, editingContext.activity)
      : buildCreateForm(defaultDay, defaultTime, defaultLocation, initialPreset)
  );

  useEffect(() => {
    if (!open) return;
    setForm(
      editingContext
        ? buildEditingForm(editingContext.dayNumber, editingContext.activity)
        : buildCreateForm(defaultDay, defaultTime, defaultLocation, initialPreset)
    );
  }, [open, editingContext, initialPreset, defaultDay, defaultTime, defaultLocation]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = form.title.trim();
    if (!cleanTitle) return;

    const rawCost = form.estimatedCostPerPerson.trim();
    const parsedCost = rawCost ? Number(rawCost) : undefined;
    const validCost =
      parsedCost !== undefined && Number.isFinite(parsedCost) && parsedCost >= 0
        ? parsedCost
        : undefined;
    const resolvedTime = form.day === 0 ? "Anytime" : form.time.trim() || "Anytime";

    if (editingContext) {
      onUpdate(editingContext.dayNumber, editingContext.activity.id, {
        day: form.day,
        time: resolvedTime,
        category: form.category,
        title: cleanTitle,
        location: form.location.trim(),
        description: form.description.trim(),
        estimatedCostPerPerson: validCost ?? null,
        externalUrl: form.externalUrl.trim(),
      });
    } else {
      onCreate({
        day: form.day,
        time: resolvedTime,
        category: form.category,
        title: cleanTitle,
        location: form.location.trim(),
        description: form.description.trim(),
        estimatedCostPerPerson: validCost,
        externalUrl: form.externalUrl.trim() || undefined,
      });
    }
    onClose();
  };

  const detectedLabel = form.externalUrl.trim()
    ? detectPartnerFromUrl(form.externalUrl).label
    : null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Schedule Stop" : "Add Stop to Schedule"}
      subtitle={
        isEditing
          ? "Day periods update automatically from the stop's destination local time."
          : "Stops are placed chronologically into Morning, Afternoon, Evening, or Anytime."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <ActivityFormFields
          form={form}
          days={days}
          currency={currency}
          timezoneLabel={timezoneLabel}
          detectedLabel={detectedLabel}
          onPatch={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        />
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container-high text-xs font-semibold text-on-surface-variant"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-primary text-white hover:bg-on-primary-fixed-variant text-xs font-semibold shadow-xs"
          >
            {isEditing ? "Save Changes" : "Add Stop"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
