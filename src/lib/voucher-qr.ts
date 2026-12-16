import { sanitizeExternalHttpUrl } from "./affiliate/deeplinks";
import { redactCardPanStrings } from "./consensus-math";
import type { TripBooking } from "./types";

const SYNTHETIC_VOUCHER_PREFIX = "FACIE-VOUCHER:";
const MAX_QR_PAYLOAD_LENGTH = 512;

function extractBookingRef(
  booking: Pick<TripBooking, "pnr" | "bookingRef">
): string {
  const pnr = booking.pnr?.trim();
  const raw = pnr || booking.bookingRef?.trim() || "";
  return raw ? redactCardPanStrings(raw).slice(0, MAX_QR_PAYLOAD_LENGTH) : "";
}

/**
 * Resolves the canonical scannable payload to encode into an offline booking QR code:
 * 1. Explicit non-synthetic `qrCodeData` (e.g., pasted barcode string or ticket URL).
 * 2. Valid `https://` `externalUrl` so scanning opens the live ticket/confirmation.
 * 3. Raw `pnr` or `bookingRef` for front-desk / gate scanner lookup.
 * 4. Fallback to synthetic `qrCodeData` or title + date summary.
 */
export function resolveVoucherQrPayload(
  booking: Pick<
    TripBooking,
    "title" | "bookingRef" | "pnr" | "qrCodeData" | "externalUrl" | "checkInLabel"
  >
): { payload: string; copyValue: string; isUrl: boolean } {
  const ref = extractBookingRef(booking);
  const rawQr = booking.qrCodeData?.trim() ?? "";
  if (rawQr && !rawQr.toUpperCase().startsWith(SYNTHETIC_VOUCHER_PREFIX)) {
    const cleanUrl = sanitizeExternalHttpUrl(rawQr);
    const safeRaw = redactCardPanStrings(rawQr).slice(0, MAX_QR_PAYLOAD_LENGTH);
    return { payload: cleanUrl ?? safeRaw, copyValue: ref || safeRaw, isUrl: Boolean(cleanUrl) };
  }

  const externalUrl = sanitizeExternalHttpUrl(booking.externalUrl);
  if (externalUrl) {
    return { payload: externalUrl, copyValue: ref || externalUrl, isUrl: true };
  }

  if (ref) {
    return { payload: ref, copyValue: ref, isUrl: false };
  }

  const fallback = redactCardPanStrings(
    rawQr || `${booking.title} · ${booking.checkInLabel}`.trim()
  ).slice(0, MAX_QR_PAYLOAD_LENGTH);
  return { payload: fallback, copyValue: fallback, isUrl: false };
}

export function buildVoucherDownloadFilename(
  booking: Pick<TripBooking, "title" | "bookingRef" | "pnr">
): string {
  const raw = booking.pnr?.trim() || booking.bookingRef?.trim() || booking.title;
  const slug = raw
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 40);
  return `facie-voucher-${slug || "ticket"}.png`;
}
