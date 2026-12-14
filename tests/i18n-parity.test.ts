import { describe, expect, it } from "vitest";
import enMessages from "../messages/en.json";
import ukMessages from "../messages/uk.json";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  resolveLocaleFromAcceptLanguage,
} from "../src/lib/i18n/config";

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
