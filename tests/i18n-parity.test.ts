import { describe, expect, it } from "vitest";
import enMessages from "../messages/en.json";
import ukMessages from "../messages/uk.json";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  resolveLocaleFromAcceptLanguage,
} from "../src/lib/i18n/config";
import { renderOtpVerificationEmail } from "../convex/emailTemplates";
import { buildBookingDeepLink } from "../src/lib/affiliate/deeplinks";
import {
  formatLocaleCurrency,
  formatLocaleDateRange,
  formatLocaleIsoDate,
} from "../src/lib/i18n/format";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      result[fullKey] = value;
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, flattenKeys(value as Record<string, unknown>, fullKey));
    }
  }
  return result;
}

function extractIcuVariables(template: string): string[] {
  const vars = new Set<string>();
  const matches = template.matchAll(/\{([a-zA-Z0-9_]+)(?:\s*,|\s*\})/g);
  for (const match of matches) {
    if (match[1]) vars.add(match[1]);
  }
  return Array.from(vars).sort();
}

describe("i18n message catalog parity (en <-> uk)", () => {
  const enFlat = flattenKeys(enMessages);
  const ukFlat = flattenKeys(ukMessages);

  it("has identical translation keys across en.json and uk.json", () => {
    const enKeys = Object.keys(enFlat).sort();
    const ukKeys = Object.keys(ukFlat).sort();
    expect(ukKeys).toEqual(enKeys);
  });

  it("has non-empty translations and matching ICU variables for every key", () => {
    for (const [key, enVal] of Object.entries(enFlat)) {
      const ukVal = ukFlat[key];
      expect(ukVal, `Missing uk translation for ${key}`).toBeTruthy();
      expect(ukVal.trim().length, `Empty uk translation for ${key}`).toBeGreaterThan(0);
      expect(
        extractIcuVariables(ukVal),
        `ICU variable mismatch for ${key}`
      ).toEqual(extractIcuVariables(enVal));
    }
  });
});

describe("locale resolution helpers", () => {
  it("validates supported locales strictly", () => {
    expect(isSupportedLocale("en")).toBe(true);
    expect(isSupportedLocale("uk")).toBe(true);
    expect(isSupportedLocale("de")).toBe(false);
    expect(isSupportedLocale("")).toBe(false);
    expect(isSupportedLocale(null)).toBe(false);
  });

  it("resolves Accept-Language headers with quality weights", () => {
    expect(resolveLocaleFromAcceptLanguage("uk-UA,uk;q=0.9,en-US;q=0.8")).toBe("uk");
    expect(resolveLocaleFromAcceptLanguage("en-GB,en;q=0.9,uk;q=0.7")).toBe("en");
    expect(resolveLocaleFromAcceptLanguage("fr-FR;q=1.0,uk-UA;q=0.8")).toBe("uk");
    expect(resolveLocaleFromAcceptLanguage("de-DE,fr;q=0.9")).toBe(DEFAULT_LOCALE);
    expect(resolveLocaleFromAcceptLanguage(null)).toBe(DEFAULT_LOCALE);
    expect(resolveLocaleFromAcceptLanguage("")).toBe(DEFAULT_LOCALE);
  });
});

describe("locale-aware date & currency formatters", () => {
  it("formats canonical ISO dates without UTC off-by-one shift", () => {
    expect(formatLocaleIsoDate("2026-12-27", "en")).toBe("Dec 27");
    expect(formatLocaleIsoDate("2026-12-27", "uk")).toContain("27");
    expect(formatLocaleIsoDate("invalid", "en")).toBe("invalid");
  });

  it("formats same-month and cross-month date ranges cleanly", () => {
    expect(formatLocaleDateRange("2026-12-27", "2026-12-30", "en")).toBe("Dec 27–30");
    expect(formatLocaleDateRange("2026-12-29", "2027-01-02", "en")).toBe("Dec 29 – Jan 2");
  });

  it("formats currency amounts with safe fallbacks", () => {
    expect(formatLocaleCurrency(651, "EUR", "en")).toContain("651");
    expect(formatLocaleCurrency(325.5, "EUR", "uk", 2)).toContain("325");
  });
});

describe("Slice 4 backend & partner localization", () => {
  it("renders Ukrainian OTP verification email when locale is uk", () => {
    const email = renderOtpVerificationEmail({
      token: "482910",
      email: "user@example.com",
      locale: "uk",
    });
    expect(email.subject).toContain("482910");
    expect(email.subject).toContain("код підтвердження");
    expect(email.html).toContain('lang="uk"');
    expect(email.text).toContain("482910");
  });

  it("forwards lang=uk to Booking.com deep links when language is uk", () => {
    const url = buildBookingDeepLink({
      destination: "Budapest",
      guests: 2,
      currency: "EUR",
      language: "uk",
    });
    expect(url).toContain("lang=uk");
  });
});
