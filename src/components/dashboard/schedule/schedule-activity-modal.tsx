"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Link2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { detectPartnerFromUrl } from "@/lib/affiliate/deeplinks";
import {
  inferScheduleSlot,
  type ScheduleActivityInput,
  type ScheduleActivityPatch,
} from "@/lib/schedule-planner";
import type {
  ItineraryActivity,
  ItineraryDay,
  ScheduleCategory,
  ScheduleSlot,
} from "@/lib/types";

interface ScheduleActivityModalProps {
  open: boolean;
  days: ItineraryDay[];
  currency: string;
  defaultDay: number;
  defaultSlot?: ScheduleSlot;
  defaultLocation?: string;
  initialPreset?: Partial<ScheduleActivityInput> | null;
  editingContext?: { dayNumber: number; activity: ItineraryActivity } | null;
  onClose: () => void;
  onCreate: (input: ScheduleActivityInput) => void;
  onUpdate: (dayNumber: number, activityId: string, patch: ScheduleActivityPatch) => void;
}

interface ActivityFormState {
  day: number;
  slot: ScheduleSlot;
  time: string;
  category: ScheduleCategory;
  title: string;
  location: string;
  description: string;
  estimatedCostPerPerson: string;
  externalUrl: string;
}

const SLOT_OPTIONS: ReadonlyArray<{ value: ScheduleSlot; label: string }> = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
  { value: "unscheduled", label: "Flexible / Unscheduled" },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ScheduleCategory; label: string }> = [
  { value: "sightseeing", label: "Sightseeing & Markets" },
  { value: "food", label: "Food & Drink" },
  { value: "activity", label: "Tours & Activities" },
  { value: "transport", label: "Transit & Transfers" },
  { value: "stay", label: "Stay & Logistics" },
  { value: "downtime", label: "Free Time & Rest" },
];

function buildEditingForm(dayNumber: number, activity: ItineraryActivity): ActivityFormState {
  const cost = activity.estimatedCostPerPerson;
  return {
    day: dayNumber,
    slot: inferScheduleSlot(activity),
    time: activity.time,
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
  defaultSlot?: ScheduleSlot,
  defaultLocation?: string,
  preset?: Partial<ScheduleActivityInput> | null
): ActivityFormState {
  const base: ActivityFormState = {
    day: defaultDay,
    slot: defaultSlot ?? (defaultDay === 0 ? "unscheduled" : "morning"),
    time: "",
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
    slot: preset.slot ?? base.slot,
    time: preset.time ?? base.time,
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
  detectedLabel,
  onPatch,
}: {
  form: ActivityFormState;
  days: ItineraryDay[];
  currency: string;
  detectedLabel: string | null;
  onPatch: (patch: Partial<ActivityFormState>) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Day</label>
          <select
            value={form.day}
            onChange={(e) => {
              const nextDay = Number(e.target.value);
              const resetSlot = form.slot === "unscheduled" ? "morning" : form.slot;
              onPatch({ day: nextDay, slot: nextDay === 0 ? "unscheduled" : resetSlot });
            }}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface"
          >
            {days.map((d) => (
              <option key={d.day} value={d.day}>
                Day {d.day} · {d.dateLabel}
              </option>
            ))}
            <option value={0}>Ideas Backlog (Unscheduled)</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">Time Slot</label>
          <select
            value={form.day === 0 ? "unscheduled" : form.slot}
            disabled={form.day === 0}
            onChange={(e) => onPatch({ slot: e.target.value as ScheduleSlot })}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface disabled:opacity-60"
          >
            {SLOT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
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
          <label className="text-xs font-semibold text-on-surface block mb-1">Category</label>
          <select
            value={form.category}
            onChange={(e) => onPatch({ category: e.target.value as ScheduleCategory })}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs font-medium text-on-surface"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Exact Time (optional)
          </label>
          <input
            type="text"
            value={form.time}
            onChange={(e) => onPatch({ time: e.target.value })}
            placeholder="e.g. 18:30 (defaults to slot)"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-xs focus:outline-none focus:border-primary"
          />
        </div>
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
  defaultDay,
  defaultSlot,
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
      : buildCreateForm(defaultDay, defaultSlot, defaultLocation, initialPreset)
  );

  useEffect(() => {
    if (!open) return;
    setForm(
      editingContext
        ? buildEditingForm(editingContext.dayNumber, editingContext.activity)
        : buildCreateForm(defaultDay, defaultSlot, defaultLocation, initialPreset)
    );
  }, [open, editingContext, initialPreset, defaultDay, defaultSlot, defaultLocation]);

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
    const resolvedSlot = form.day === 0 ? "unscheduled" : form.slot;

    if (editingContext) {
      onUpdate(editingContext.dayNumber, editingContext.activity.id, {
        day: form.day,
        slot: resolvedSlot,
        time: form.time.trim() || undefined,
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
        slot: resolvedSlot,
        time: form.time.trim() || undefined,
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
          ? "Update stop timing, location, or move it to another day."
          : "Propose a stop for any day or save an unscheduled idea for later."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <ActivityFormFields
          form={form}
          days={days}
          currency={currency}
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
