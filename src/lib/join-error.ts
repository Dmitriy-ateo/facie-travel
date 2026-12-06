import { ConvexError } from "convex/values";

export const FALLBACK_JOIN_ERROR = "We couldn't save your answers. Please try again.";
const DEV_ERROR_MARKER = "Uncaught Error:";

/**
 * Maps a join failure to safe, human-readable copy.
 * - `ConvexError` string payloads are intentional user-facing messages (survive prod redaction).
 * - Dev-mode `Uncaught Error:` messages are trimmed to the first line.
 * - Anything else (prod-redacted "Server Error", network failures) uses a friendly fallback,
 *   so request IDs and function paths never reach the UI.
 */
export function toJoinErrorMessage(err: unknown): string {
  if (err instanceof ConvexError && typeof err.data === "string" && err.data.trim()) {
    return err.data.trim();
  }
  const raw = err instanceof Error ? err.message : "";
  if (!raw.includes(DEV_ERROR_MARKER)) return FALLBACK_JOIN_ERROR;
  const cleaned = raw.split(DEV_ERROR_MARKER).pop()?.split("\n")[0]?.trim();
  return cleaned || FALLBACK_JOIN_ERROR;
}
