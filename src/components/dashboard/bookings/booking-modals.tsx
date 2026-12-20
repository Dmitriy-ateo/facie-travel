"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  buildBookingFromDraft,
  computeDateRange,
  seedBookingDraft,
} from "@/components/dashboard/bookings/booking-form-helpers";
import { sanitizeExternalHttpUrl } from "@/lib/affiliate/deeplinks";
import { copyToClipboard } from "@/lib/clipboard";
import {
  buildVoucherDownloadFilename,
  resolveVoucherQrPayload,
} from "@/lib/voucher-qr";
import type { TripBooking } from "@/lib/types";

interface AddBookingModalProps {
  open: boolean;
  onClose: () => void;
  defaultDateLabel: string;
  defaultLocation: string;
  currency: string;
  participantCount: number;
  currentUserId: string;
  currentUserName: string;
  /** ISO `YYYY-MM-DD` defaults (the trip's locked window) for the date inputs. */
  defaultCheckIn?: string;
  defaultCheckOut?: string;
  /** When set, the modal edits this booking instead of creating one. */
  booking?: TripBooking | null;
  onAdd: (booking: TripBooking, alsoLogExpense: boolean) => void;
}

function BookingFormFooter({
  isEdit,
  onClose,
}: {
  isEdit: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex justify-end gap-2 pt-2 border-t border-border-stone">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-xs font-semibold"
      >
        Cancel
      </button>
      <button
        type="submit"
        className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant"
      >
        {isEdit ? "Save Changes" : "Save Reservation"}
      </button>
    </div>
  );
}

function BookingDateFields({
  startDateIso,
  endDateIso,
  freeCancellationUntilIso,
  dateError,
  onStartChange,
  onEndChange,
  onFreeCancelChange,
}: {
  startDateIso: string;
  endDateIso: string;
  freeCancellationUntilIso: string;
  dateError: string | null;
  onStartChange: (val: string) => void;
  onEndChange: (val: string) => void;
  onFreeCancelChange: (val: string) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Start Date
          </label>
          <input
            type="date"
            value={startDateIso}
            onChange={(e) => onStartChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            End Date
          </label>
          <input
            type="date"
            value={endDateIso}
            min={startDateIso || undefined}
            onChange={(e) => onEndChange(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
          />
        </div>
      </div>
      {dateError && (
        <p role="alert" className="text-[11px] font-semibold text-error -mt-1.5">
          {dateError}
        </p>
      )}
      <div>
        <label
          htmlFor="booking-refund-deadline"
          className="text-xs font-semibold text-on-surface block mb-1"
        >
          Free Cancellation / Refund Deadline{" "}
          <span className="font-normal text-on-surface-variant">(optional)</span>
        </label>
        <input
          id="booking-refund-deadline"
          type="date"
          value={freeCancellationUntilIso}
          max={startDateIso || undefined}
          onChange={(e) => onFreeCancelChange(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
        />
      </div>
    </>
  );
}

export function AddBookingModal({
  open,
  onClose,
  defaultDateLabel,
  defaultLocation,
  currency,
  participantCount,
  currentUserId,
  currentUserName,
  defaultCheckIn,
  defaultCheckOut,
  booking,
  onAdd,
}: AddBookingModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TripBooking["category"]>("activity");
  const [provider, setProvider] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [totalCost, setTotalCost] = useState("120");
  const [locationLabel, setLocationLabel] = useState("");
  const [startDateIso, setStartDateIso] = useState("");
  const [endDateIso, setEndDateIso] = useState("");
  const [freeCancellationUntilIso, setFreeCancellationUntilIso] = useState("");
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);

  // Re-seed from the (possibly different) target each time the modal opens, so a
  // previous draft can never leak into a new booking or an edit session.
  useEffect(() => {
    if (!open) return;
    const seed = seedBookingDraft(booking, defaultCheckIn, defaultCheckOut);
    setTitle(seed.title);
    setCategory(seed.category);
    setProvider(seed.provider);
    setBookingRef(seed.bookingRef);
    setTotalCost(seed.totalCost);
    setLocationLabel(seed.locationLabel);
    setStartDateIso(seed.startDateIso);
    setEndDateIso(seed.endDateIso);
    setFreeCancellationUntilIso(seed.freeCancellationUntilIso);
    setAlsoLogExpense(true);
  }, [open, booking, defaultCheckIn, defaultCheckOut]);

  const { validStart, validEnd, dateError } = computeDateRange(
    startDateIso,
    endDateIso,
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (dateError) return;
    const newBooking = buildBookingFromDraft(
      {
        title,
        category,
        provider,
        bookingRef,
        totalCost,
        locationLabel,
        startDateIso,
        endDateIso,
        freeCancellationUntilIso,
      },
      {
        booking,
        participantCount,
        defaultDateLabel,
        defaultLocation,
        currency,
        currentUserId,
        currentUserName,
        validStart,
        validEnd,
      },
    );

    onAdd(newBooking, alsoLogExpense);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={booking ? "Edit Reservation" : "Add Custom Reservation"}
      subtitle={
        booking
          ? "Fix dates, cost, or reference — the crew sees the change in the room chat."
          : "Automatically caches voucher metadata offline and optionally updates the shared ledger."
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-sm">
        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Reservation Title
          </label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sunset Catamaran Charter"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as TripBooking["category"])
              }
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
            >
              <option value="activity">Activity / Tour</option>
              <option value="dining">Dining Deposit</option>
              <option value="accommodation">Accommodation</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Total Cost (€)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={totalCost}
              onChange={(e) => setTotalCost(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Provider
            </label>
            <input
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder="e.g. GetYourGuide"
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Booking Reference
            </label>
            <input
              type="text"
              value={bookingRef}
              onChange={(e) => setBookingRef(e.target.value)}
              placeholder="e.g. #GYG-8841"
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm font-mono"
            />
          </div>
        </div>

        <BookingDateFields
          startDateIso={startDateIso}
          endDateIso={endDateIso}
          freeCancellationUntilIso={freeCancellationUntilIso}
          dateError={dateError}
          onStartChange={setStartDateIso}
          onEndChange={setEndDateIso}
          onFreeCancelChange={setFreeCancellationUntilIso}
        />

        <div>
          <label className="text-xs font-semibold text-on-surface block mb-1">
            Location
          </label>
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="e.g. Marina Pier 2"
            className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
          />
        </div>

        {!booking && (
          <label className="flex items-center gap-2 text-xs text-on-surface cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={alsoLogExpense}
              onChange={(e) => setAlsoLogExpense(e.target.checked)}
              className="w-4 h-4 accent-secondary rounded"
            />
            <span>
              Also log into Shared Group Ledger (equal split across active
              travelers)
            </span>
          </label>
        )}

        <BookingFormFooter isEdit={Boolean(booking)} onClose={onClose} />
      </form>
    </ModalDialog>
  );
}

interface VoucherQrModalProps {
  booking: TripBooking | null;
  participantCount: number;
  onClose: () => void;
}

function resolveVoucherOpenHref(booking: TripBooking | null): string | undefined {
  if (!booking) return undefined;
  if (booking.affiliateDealId) {
    return `/api/go/${encodeURIComponent(booking.affiliateDealId)}?src=voucher`;
  }
  return sanitizeExternalHttpUrl(booking.externalUrl);
}

function VoucherQrActions({
  copied,
  qrDataUrl,
  downloadFilename,
  openHref,
  onCopy,
}: {
  copied: boolean;
  qrDataUrl: string | null;
  downloadFilename: string;
  openHref?: string;
  onCopy: () => void;
}) {
  const t = useTranslations("bookings");
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-outline-variant w-full">
      <button
        type="button"
        onClick={onCopy}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-bold transition-colors cursor-pointer"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
        )}
        <span>{copied ? t("voucherCodeCopied") : t("voucherCopyCode")}</span>
      </button>

      {qrDataUrl && (
        <a
          href={qrDataUrl}
          download={downloadFilename}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-xs font-bold transition-colors"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t("voucherDownloadPng")}</span>
        </a>
      )}

      {openHref && (
        <a
          href={openHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-primary text-xs font-bold transition-colors"
        >
          <span>{t("openPartnerListing")}</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

export function VoucherQrModal({
  booking,
  participantCount,
  onClose,
}: VoucherQrModalProps) {
  const t = useTranslations("bookings");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const resolved = booking ? resolveVoucherQrPayload(booking) : null;
  const payload = resolved?.payload ?? "";

  useEffect(() => {
    setCopied(false);
    setQrFailed(false);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
    if (!booking || !payload) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0D1C2E", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
          setQrFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [booking, payload]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyCode = async () => {
    if (!resolved) return;
    const ok = await copyToClipboard(resolved.copyValue);
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const openHref = resolveVoucherOpenHref(booking);
  const refLabel = booking?.pnr || booking?.bookingRef || "";

  return (
    <ModalDialog
      open={Boolean(booking)}
      onClose={onClose}
      title={booking?.title || t("offlineVoucher")}
      subtitle={
        refLabel
          ? t("voucherSubtitleWithRef", { ref: refLabel })
          : t("voucherSubtitleNoRef")
      }
    >
      {booking && resolved && (
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="p-3 rounded-2xl bg-white border border-outline-variant flex flex-col items-center justify-center gap-2">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={t("voucherQrAlt", { title: booking.title })}
                width={208}
                height={208}
                className="w-52 h-52 rounded-lg"
              />
            ) : qrFailed ? (
              <div className="w-52 h-24 rounded-lg bg-surface-container-low flex items-center justify-center px-3 text-xs text-on-surface-variant">
                {refLabel || resolved.payload}
              </div>
            ) : (
              <div className="w-52 h-52 rounded-lg bg-surface-container-low animate-pulse" />
            )}
            <span className="font-mono text-[11px] text-on-surface-variant max-w-[220px] break-all">
              {refLabel || resolved.payload}
            </span>
          </div>

          <div className="text-xs text-on-surface-variant space-y-1">
            <div className="font-bold text-on-surface">{booking.checkInLabel}</div>
            {booking.locationLabel && <div>{booking.locationLabel}</div>}
            <div className="text-success font-bold">
              {t("voucherVerifiedGuests", { count: participantCount })}
            </div>
          </div>

          <VoucherQrActions
            copied={copied}
            qrDataUrl={qrDataUrl}
            downloadFilename={buildVoucherDownloadFilename(booking)}
            openHref={openHref}
            onCopy={() => void handleCopyCode()}
          />
        </div>
      )}
    </ModalDialog>
  );
}
