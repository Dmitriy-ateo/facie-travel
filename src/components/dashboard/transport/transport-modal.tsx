"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Bus, Car, Navigation, PlaneTakeoff, TrainFront } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { StayOptionInput } from "@/lib/stay-shortlist";
import {
  buildDefaultTransportTitle,
  buildTransportMetadataRecord,
  isTransportCategory,
  readTransportMetadata,
} from "@/lib/transport-helpers";
import type { BookingEditPatch, TransportBookingCategory, TripBooking } from "@/lib/types";

const MODE_OPTIONS: ReadonlyArray<{
  id: TransportBookingCategory;
  labelKey: "modeFlight" | "modeTrain" | "modeBus" | "modeVehicle" | "modeTransfer";
  icon: typeof PlaneTakeoff;
}> = [
  { id: "flight", labelKey: "modeFlight", icon: PlaneTakeoff },
  { id: "train", labelKey: "modeTrain", icon: TrainFront },
  { id: "bus", labelKey: "modeBus", icon: Bus },
  { id: "vehicle", labelKey: "modeVehicle", icon: Car },
  { id: "transfer", labelKey: "modeTransfer", icon: Navigation },
];

interface TransportFormState {
  category: TransportBookingCategory;
  title: string;
  provider: string;
  carrierNumber: string;
  bookingRef: string;
  originLabel: string;
  destinationLabel: string;
  startDateIso: string;
  endDateIso: string;
  departureTimeLocal: string;
  arrivalTimeLocal: string;
  totalCost: string;
  externalUrl: string;
  notes: string;
  alsoLogExpense: boolean;
}

const INPUT_CLASS =
  "px-3 py-2 rounded-xl bg-surface-container-low ring-1 ring-border-stone/70 text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40";

function buildInitialState(
  editing: TripBooking | null,
  initialCategory: TransportBookingCategory,
  defaultStartIso: string,
  defaultEndIso: string,
  defaultDestination: string
): TransportFormState {
  if (editing) {
    const meta = readTransportMetadata(editing);
    return {
      category: isTransportCategory(editing.category) ? editing.category : initialCategory,
      title: editing.title,
      provider: editing.provider || "",
      carrierNumber: meta.carrierNumber,
      bookingRef: editing.bookingRef || editing.pnr || "",
      originLabel: meta.originLabel,
      destinationLabel: meta.destinationLabel || editing.locationLabel || "",
      startDateIso: editing.startDateIso || defaultStartIso,
      endDateIso: editing.endDateIso || "",
      departureTimeLocal: meta.departureTimeLocal,
      arrivalTimeLocal: meta.arrivalTimeLocal,
      totalCost: editing.totalCost > 0 ? String(editing.totalCost) : "",
      externalUrl: editing.externalUrl || "",
      notes: meta.notes,
      alsoLogExpense: false,
    };
  }
  return {
    category: initialCategory,
    title: "",
    provider: "",
    carrierNumber: "",
    bookingRef: "",
    originLabel: "",
    destinationLabel: defaultDestination,
    startDateIso: defaultStartIso,
    endDateIso: initialCategory === "vehicle" ? defaultEndIso : "",
    departureTimeLocal: "",
    arrivalTimeLocal: "",
    totalCost: "",
    externalUrl: "",
    notes: "",
    alsoLogExpense: true,
  };
}

function resolveTransportPayload(
  form: TransportFormState,
  defaultDestination: string,
  currency: string
): { createInput: StayOptionInput; editPatch: BookingEditPatch } {
  const title =
    form.title.trim() ||
    buildDefaultTransportTitle({
      category: form.category,
      originLabel: form.originLabel,
      destinationLabel: form.destinationLabel,
      provider: form.provider,
      carrierNumber: form.carrierNumber,
    });
  const parsedCost = Number.parseFloat(form.totalCost);
  const totalCost = Number.isFinite(parsedCost) && parsedCost >= 0 ? parsedCost : 0;
  const origin = form.originLabel.trim();
  const dest = form.destinationLabel.trim();
  const locationLabel = origin && dest ? `${origin} → ${dest}` : dest || origin || defaultDestination;
  const bookingRef = form.bookingRef.trim() || undefined;
  const provider = form.provider.trim() || undefined;
  const metadata = buildTransportMetadataRecord(form);

  return {
    createInput: {
      category: form.category,
      status: "confirmed",
      title,
      provider,
      bookingRef,
      pnr: bookingRef,
      startDateIso: form.startDateIso || undefined,
      endDateIso: form.endDateIso || undefined,
      locationLabel,
      totalCost,
      currency,
      externalUrl: form.externalUrl.trim() || undefined,
      metadata,
      alsoLogExpense: form.alsoLogExpense && totalCost > 0,
    },
    editPatch: {
      title,
      provider,
      bookingRef,
      pnr: bookingRef,
      totalCost,
      startDateIso: form.startDateIso || undefined,
      endDateIso: form.endDateIso || "",
      locationLabel,
      metadata,
    },
  };
}

function TransportFormFields({
  form,
  editing,
  currency,
  onPatch,
}: {
  form: TransportFormState;
  editing: boolean;
  currency: string;
  onPatch: (next: Partial<TransportFormState>) => void;
}) {
  const t = useTranslations("transport");
  const isLocal = form.category === "vehicle" || form.category === "transfer";

  return (
    <>
      {!editing && (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("modeLabel")}>
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = form.category === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onPatch({ category: opt.id })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold transition-colors ${
                  active
                    ? "bg-primary text-white shadow-2xs"
                    : "bg-surface-sandstone/70 text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t(opt.labelKey)}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">
            {isLocal ? t("pickupLocationLabel") : t("originLabel")}
          </span>
          <input
            type="text"
            value={form.originLabel}
            onChange={(e) => onPatch({ originLabel: e.target.value })}
            placeholder={isLocal ? t("pickupPlaceholder") : t("originPlaceholder")}
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">
            {isLocal ? t("dropoffLocationLabel") : t("destinationLabel")}
          </span>
          <input
            type="text"
            value={form.destinationLabel}
            onChange={(e) => onPatch({ destinationLabel: e.target.value })}
            placeholder={isLocal ? t("dropoffPlaceholder") : t("destinationPlaceholder")}
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("providerLabel")}</span>
          <input
            type="text"
            value={form.provider}
            onChange={(e) => onPatch({ provider: e.target.value })}
            placeholder={t("providerPlaceholder")}
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">
            {isLocal ? t("vehicleTypeLabel") : t("carrierNumberLabel")}
          </span>
          <input
            type="text"
            value={form.carrierNumber}
            onChange={(e) => onPatch({ carrierNumber: e.target.value })}
            placeholder={isLocal ? t("vehicleTypePlaceholder") : t("carrierNumberPlaceholder")}
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("departDateLabel")}</span>
          <input
            type="date"
            value={form.startDateIso}
            onChange={(e) => onPatch({ startDateIso: e.target.value })}
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("departTimeLabel")}</span>
          <input
            type="time"
            value={form.departureTimeLocal}
            onChange={(e) => onPatch({ departureTimeLocal: e.target.value })}
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("returnDateLabel")}</span>
          <input
            type="date"
            value={form.endDateIso}
            onChange={(e) => onPatch({ endDateIso: e.target.value })}
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("arrivalTimeLabel")}</span>
          <input
            type="time"
            value={form.arrivalTimeLocal}
            onChange={(e) => onPatch({ arrivalTimeLocal: e.target.value })}
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("bookingRefLabel")}</span>
          <input
            type="text"
            value={form.bookingRef}
            onChange={(e) => onPatch({ bookingRef: e.target.value })}
            placeholder="e.g. X7K9PQ"
            className={`${INPUT_CLASS} font-mono`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("totalCostLabel", { currency })}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.totalCost}
            onChange={(e) => onPatch({ totalCost: e.target.value })}
            placeholder="0.00"
            className={`${INPUT_CLASS} tabular-nums`}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold text-on-surface">{t("customTitleLabel")}</span>
          <input
            type="text"
            value={form.title}
            onChange={(e) => onPatch({ title: e.target.value })}
            placeholder={t("customTitlePlaceholder")}
            className={INPUT_CLASS}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {!editing && (
          <label className="flex flex-col gap-1">
            <span className="font-semibold text-on-surface">{t("ticketUrlLabel")}</span>
            <input
              type="url"
              value={form.externalUrl}
              onChange={(e) => onPatch({ externalUrl: e.target.value })}
              placeholder="https://..."
              className={INPUT_CLASS}
            />
          </label>
        )}
        <label className={`flex flex-col gap-1 ${editing ? "sm:col-span-2" : ""}`}>
          <span className="font-semibold text-on-surface">{t("notesLabel")}</span>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => onPatch({ notes: e.target.value })}
            placeholder={t("notesPlaceholder")}
            className={INPUT_CLASS}
          />
        </label>
      </div>

      {!editing && (
        <label className="inline-flex items-center gap-2 cursor-pointer text-on-surface-variant">
          <input
            type="checkbox"
            checked={form.alsoLogExpense}
            onChange={(e) => onPatch({ alsoLogExpense: e.target.checked })}
            className="rounded border-border-stone text-primary focus:ring-primary"
          />
          <span>{t("alsoLogExpense")}</span>
        </label>
      )}
    </>
  );
}

export function TransportBookingModal({
  open,
  editing,
  initialCategory,
  currency,
  defaultStartIso,
  defaultEndIso,
  defaultDestination,
  onClose,
  onCreate,
  onUpdate,
}: {
  open: boolean;
  editing: TripBooking | null;
  initialCategory: TransportBookingCategory;
  currency: string;
  defaultStartIso: string;
  defaultEndIso: string;
  defaultDestination: string;
  onClose: () => void;
  onCreate: (input: StayOptionInput) => void;
  onUpdate: (bookingId: string, patch: BookingEditPatch) => void;
}) {
  const t = useTranslations("transport");
  const tCommon = useTranslations("common");
  const [form, setForm] = useState<TransportFormState>(() =>
    buildInitialState(editing, initialCategory, defaultStartIso, defaultEndIso, defaultDestination)
  );

  useEffect(() => {
    if (!open) return;
    setForm(
      buildInitialState(editing, initialCategory, defaultStartIso, defaultEndIso, defaultDestination)
    );
  }, [open, editing, initialCategory, defaultStartIso, defaultEndIso, defaultDestination]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { createInput, editPatch } = resolveTransportPayload(form, defaultDestination, currency);
    if (editing) {
      onUpdate(editing.id, editPatch);
    } else {
      onCreate(createInput);
    }
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editing ? t("editTransportTitle") : t("addTransportTitle")}
      subtitle={t("modalSubtitle")}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-xs">
        <TransportFormFields
          form={form}
          editing={Boolean(editing)}
          currency={currency}
          onPatch={(next) => setForm((prev) => ({ ...prev, ...next }))}
        />

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-stone/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-surface-container text-on-surface font-semibold hover:bg-surface-container-high transition-colors"
          >
            {tCommon("cancel")}
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-primary text-white font-semibold hover:bg-on-primary-fixed-variant transition-colors shadow-2xs"
          >
            {editing ? tCommon("save") : t("saveTransport")}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
