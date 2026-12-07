export type CookieConsentLevel = "essential" | "all";

export interface CookieConsentRecord {
  level: CookieConsentLevel;
  updatedAt: number;
  version: 1;
}

export const COOKIE_CONSENT_STORAGE_KEY = "facie_cookie_consent_v1";
export const OPEN_COOKIE_SETTINGS_EVENT = "facie:open-cookie-settings";

export function parseCookieConsentRecord(raw: string | null): CookieConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentRecord> | null;
    if (!parsed || parsed.version !== 1) return null;
    if (parsed.level !== "essential" && parsed.level !== "all") return null;
    if (typeof parsed.updatedAt !== "number" || !Number.isFinite(parsed.updatedAt)) return null;
    return {
      version: 1,
      level: parsed.level,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function readCookieConsent(): CookieConsentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    return parseCookieConsentRecord(window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeCookieConsent(
  level: CookieConsentLevel,
  now = Date.now()
): CookieConsentRecord {
  const record: CookieConsentRecord = { version: 1, level, updatedAt: now };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota or private-browsing errors cleanly
    }
  }
  return record;
}

export function shouldInjectOptionalPartnerScripts(consent: CookieConsentRecord | null): boolean {
  return consent?.level === "all";
}

export function shouldInjectTravelpayoutsClientScript(
  consent: CookieConsentRecord | null,
  verificationComplete: boolean
): boolean {
  return Boolean(verificationComplete && shouldInjectOptionalPartnerScripts(consent));
}

export function openCookieSettings(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
  } catch {
    // Ignore in restricted environments
  }
}
