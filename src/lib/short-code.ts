const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const SHORT_CODE_LENGTH = 7;
const SHORT_CODE_RE = /^[a-z0-9]{6,10}$/;

/**
 * Generates a compact, URL-safe 7-character code without ambiguous 0/o/1/i/l characters.
 * 31^7 (~27.5B) space avoids collisions while keeping `facie.to/j/<code>` at 18 chars.
 */
export function generateShortCode(length = SHORT_CODE_LENGTH): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SHORT_CODE_ALPHABET[bytes[i] % SHORT_CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Returns true if an invite slug is already a compact alphanumeric short code.
 */
export function isShortCode(value: string): boolean {
  return SHORT_CODE_RE.test(value.trim().toLowerCase());
}

/**
 * Picks the shortest available invite identifier for a trip (`shortCode` if set, else `slug`).
 */
export function getTripInviteCode(trip: { slug: string; shortCode?: string }): string {
  return trip.shortCode?.trim() || trip.slug;
}

/**
 * Matches a trip by either its canonical `slug` or its `shortCode` (case-insensitive).
 */
export function matchesTripKey(
  trip: { slug: string; shortCode?: string },
  key: string
): boolean {
  const normalized = key.trim().toLowerCase();
  if (!normalized) return false;
  return (
    trip.slug.toLowerCase() === normalized ||
    trip.shortCode?.toLowerCase() === normalized
  );
}

/**
 * Builds the canonical short invite URL (`https://facie.to/j/<code>`).
 */
export function buildShortInviteUrl(codeOrSlug: string): string {
  return `https://facie.to/j/${encodeURIComponent(codeOrSlug)}`;
}
