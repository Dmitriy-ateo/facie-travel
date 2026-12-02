"use client";

import { generateTripIcs, type IcsTripInput } from "./export-ics";

/**
 * Safari/iOS-safe client file download helper (defers URL.revokeObjectURL).
 */
export function triggerBrowserDownload(content: string, filename: string, mimeType: string): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTripIcs(trip: IcsTripInput): void {
  const content = generateTripIcs(trip);
  triggerBrowserDownload(content, `${trip.slug}-itinerary.ics`, "text/calendar;charset=utf-8");
}
