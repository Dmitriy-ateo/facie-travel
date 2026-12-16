"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { canEditOrRemoveBooking } from "@/lib/stay-shortlist";
import type { TripBooking } from "@/lib/types";

export function BookingActions({
  booking,
  currentUserId,
  isOrganizer,
  onEdit,
  onCancel,
}: {
  booking: TripBooking;
  currentUserId: string;
  isOrganizer: boolean;
  onEdit: (booking: TripBooking) => void;
  onCancel: (booking: TripBooking) => void;
}) {
  const tCommon = useTranslations("common");
  if (!canEditOrRemoveBooking(booking, currentUserId, isOrganizer)) return null;
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onEdit(booking)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-sandstone text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
      >
        <Pencil className="w-3.5 h-3.5" />
        {tCommon("edit")}
      </button>
      <button
        type="button"
        onClick={() => onCancel(booking)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-error text-xs font-semibold hover:bg-error/10 transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" />
        {tCommon("cancel")}
      </button>
    </div>
  );
}
