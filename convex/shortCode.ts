const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const SHORT_CODE_RE = /^[a-z0-9]{6,10}$/;

/**
 * Generates a compact 7-character code without ambiguous 0/o/1/i/l characters.
 */
export function generateConvexShortCode(length = 7): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SHORT_CODE_ALPHABET[bytes[i] % SHORT_CODE_ALPHABET.length];
  }
  return out;
}

export function isCompactShortCode(value: string): boolean {
  return SHORT_CODE_RE.test(value.trim().toLowerCase());
}
