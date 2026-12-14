export const SUPPORTED_LOCALES = ["en", "uk"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = "en";
export const LOCALE_COOKIE_NAME = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year

export interface LocaleOption {
  code: SupportedLocale;
  shortLabel: string;
  nativeLabel: string;
  englishLabel: string;
}

export const LOCALE_OPTIONS: ReadonlyArray<LocaleOption> = [
  { code: "en", shortLabel: "EN", nativeLabel: "English", englishLabel: "English" },
  { code: "uk", shortLabel: "UA", nativeLabel: "Українська", englishLabel: "Ukrainian" },
];

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  );
}

/**
 * Parses an HTTP `Accept-Language` header (e.g. `"uk-UA,uk;q=0.9,en-US;q=0.8,en;q=0.7"`)
 * and returns the highest-priority supported locale, falling back to `DEFAULT_LOCALE`.
 */
export function resolveLocaleFromAcceptLanguage(
  acceptLanguage: string | null | undefined
): SupportedLocale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const candidates = acceptLanguage
    .split(",")
    .map((part) => {
      const [rawTag, ...params] = part.trim().split(";");
      const tag = (rawTag || "").trim().toLowerCase();
      const qParam = params.find((p) => p.trim().toLowerCase().startsWith("q="));
      const qVal = qParam ? Number(qParam.trim().slice(2)) : 1;
      const quality = Number.isFinite(qVal) && qVal >= 0 && qVal <= 1 ? qVal : 0;
      return { tag, quality };
    })
    .filter((entry) => entry.tag.length > 0 && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality);

  for (const { tag } of candidates) {
    const base = tag.split("-")[0];
    if (isSupportedLocale(base)) {
      return base;
    }
  }
  return DEFAULT_LOCALE;
}

export function readLocaleCookie(): SupportedLocale | null {
  if (typeof document === "undefined") return null;
  try {
    const parts = document.cookie.split(";");
    for (const part of parts) {
      const [rawKey, ...rest] = part.trim().split("=");
      if (rawKey === LOCALE_COOKIE_NAME) {
        const val = decodeURIComponent(rest.join("=").trim());
        return isSupportedLocale(val) ? val : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function writeLocaleCookie(locale: SupportedLocale): void {
  if (typeof document === "undefined") return;
  try {
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(locale)}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
  } catch {
    // Ignore restricted cookie storage environments
  }
}
