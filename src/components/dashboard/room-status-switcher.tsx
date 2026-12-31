"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown } from "lucide-react";
import {
  getTripStatusMeta,
  hasOpenSettlements,
  isTripEnded,
  ORGANIZER_SETTABLE_STATUSES,
} from "@/lib/trip-status";
import type { TripRoom, TripStatus } from "@/lib/types";

export function RoomStatusSwitcher({
  trip,
  isOrganizer,
  onChangeStatus,
}: {
  trip: TripRoom;
  isOrganizer: boolean;
  onChangeStatus: (
    status: "planning" | "booked" | "active" | "settled" | "archived"
  ) => void;
}) {
  const t = useTranslations("tripStatus");
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const meta = getTripStatusMeta(trip.status);
  const endedWithDebt = isTripEnded(trip) && hasOpenSettlements(trip);

  if (!isOrganizer) {
    return (
      <span
        title={endedWithDebt ? t("endedSettleHint") : undefined}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold shrink-0 ${meta.badgeClass}`}
      >
        <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
        <span>{t(meta.labelKey)}</span>
      </span>
    );
  }

  const handlePick = (next: TripStatus) => {
    setOpen(false);
    if (
      next === trip.status ||
      (next !== "planning" &&
        next !== "booked" &&
        next !== "active" &&
        next !== "settled" &&
        next !== "archived")
    ) {
      return;
    }
    onChangeStatus(next);
  };

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={t("changeStatusTooltip")}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-all cursor-pointer hover:brightness-95 ${meta.badgeClass}`}
      >
        <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
        <span>{t(meta.labelKey)}</span>
        <ChevronDown className="w-3 h-3 opacity-70" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-1.5 w-52 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-lg p-1 z-50"
        >
          {ORGANIZER_SETTABLE_STATUSES.map((status) => {
            const optionMeta = getTripStatusMeta(status);
            const active = trip.status === status;
            return (
              <button
                key={status}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handlePick(status)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-surface-container-low text-primary"
                    : "text-on-surface hover:bg-surface-container-low/70"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${optionMeta.dotClass}`}
                  />
                  <span>{t(optionMeta.labelKey)}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />}
              </button>
            );
          })}
          {endedWithDebt && (
            <div className="mt-1 pt-1.5 px-2.5 pb-1 border-t border-outline-variant/60 text-[10px] text-warning-ochre font-medium leading-snug">
              {t("endedSettleHint")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
