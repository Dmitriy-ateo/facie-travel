"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Route, X } from "lucide-react";
import {
  parseDurationLabelToMinutes,
  type TransportLegInput,
  type TransportLegPatch,
} from "@/lib/transport-helpers";
import type { TransportLeg } from "@/lib/types";

interface RouteLegModalProps {
  open: boolean;
  editing: TransportLeg | null;
  defaultDestination: string;
  onClose: () => void;
  onCreate: (input: TransportLegInput) => void;
  onUpdate: (legId: string, patch: TransportLegPatch) => void;
}

const INPUT_CLASS =
  "w-full rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/80 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/50";

export function RouteLegModal({
  open,
  editing,
  defaultDestination,
  onClose,
  onCreate,
  onUpdate,
}: RouteLegModalProps) {
  const t = useTranslations("transport");
  const tCommon = useTranslations("common");

  const [fromLabel, setFromLabel] = useState("");
  const [toLabel, setToLabel] = useState("");
  const [distanceKm, setDistanceKm] = useState("25");
  const [durationMinutes, setDurationMinutes] = useState("35");
  const [routeNotes, setRouteNotes] = useState("");
  const [tollOrParkingNote, setTollOrParkingNote] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFromLabel(editing.fromLabel);
      setToLabel(editing.toLabel);
      setDistanceKm(String(editing.distanceKm));
      setDurationMinutes(String(parseDurationLabelToMinutes(editing.durationLabel)));
      setRouteNotes(editing.routeNotes);
      setTollOrParkingNote(editing.tollOrParkingNote);
    } else {
      setFromLabel("");
      setToLabel(defaultDestination);
      setDistanceKm("25");
      setDurationMinutes("35");
      setRouteNotes("");
      setTollOrParkingNote("");
    }
  }, [open, editing, defaultDestination]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const canSubmit = Boolean(fromLabel.trim() && toLabel.trim());

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const parsedDist = Number(distanceKm);
    const parsedDur = Number(durationMinutes);
    const payload: TransportLegInput = {
      fromLabel: fromLabel.trim(),
      toLabel: toLabel.trim(),
      distanceKm: Number.isFinite(parsedDist) && parsedDist >= 0 ? parsedDist : 0,
      durationMinutes: Number.isFinite(parsedDur) && parsedDur >= 1 ? parsedDur : 30,
      routeNotes: routeNotes.trim(),
      tollOrParkingNote: tollOrParkingNote.trim(),
    };
    if (editing) {
      onUpdate(editing.id, payload);
    } else {
      onCreate(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-leg-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-border-stone/50">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-surface-sandstone text-primary flex items-center justify-center shrink-0">
              <Route className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="route-leg-modal-title" className="font-display text-base font-bold text-on-surface">
                {editing ? t("editRouteLegTitle") : t("addRouteLegTitle")}
              </h2>
              <p className="text-xs text-on-surface-variant">{t("routeLegModalSubtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tCommon("close")}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-sandstone/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">{t("legFromLabel")} *</span>
              <input
                type="text"
                required
                value={fromLabel}
                onChange={(e) => setFromLabel(e.target.value)}
                placeholder={t("legFromPlaceholder")}
                className={INPUT_CLASS}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">{t("legToLabel")} *</span>
              <input
                type="text"
                required
                value={toLabel}
                onChange={(e) => setToLabel(e.target.value)}
                placeholder={t("legToPlaceholder")}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">{t("legDistanceLabel")}</span>
              <input
                type="number"
                min={0}
                max={20000}
                step="0.5"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">{t("legDurationLabel")}</span>
              <input
                type="number"
                min={1}
                max={10080}
                step={1}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface">{t("legNotesLabel")}</span>
            <input
              type="text"
              value={routeNotes}
              onChange={(e) => setRouteNotes(e.target.value)}
              placeholder={t("legNotesPlaceholder")}
              className={INPUT_CLASS}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface">{t("legTollLabel")}</span>
            <input
              type="text"
              value={tollOrParkingNote}
              onChange={(e) => setTollOrParkingNote(e.target.value)}
              placeholder={t("legTollPlaceholder")}
              className={INPUT_CLASS}
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-stone/50">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:bg-surface-sandstone/70 transition-colors cursor-pointer"
            >
              {tCommon("cancel")}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-display font-semibold hover:bg-on-primary-fixed-variant disabled:opacity-50 transition-colors cursor-pointer"
            >
              {t("saveRouteLeg")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
