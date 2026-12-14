import { DEFAULT_LOCALE, isSupportedLocale, type SupportedLocale } from "./config";

const INTL_LOCALE_MAP: Record<SupportedLocale, string> = {
  en: "en-US",
  uk: "uk-UA",
};

function toIntlLocale(locale?: string | null): string {
  const safe: SupportedLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;
  return INTL_LOCALE_MAP[safe];
}

function parseIsoUtcDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Formats a canonical `YYYY-MM-DD` date string in the user's locale without timezone drift
 * (e.g. `"Dec 27"` in `en`, `"27 груд."` in `uk`).
 */
export function formatLocaleIsoDate(
  isoDate: string,
  locale?: string | null,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
): string {
  const dt = parseIsoUtcDate(isoDate);
  if (!dt) return isoDate;
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    ...options,
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Formats a `YYYY-MM-DD` start/end range in the user's locale (e.g. `"Dec 27–30"` or `"Dec 27 – Jan 2"`).
 */
export function formatLocaleDateRange(
  startIso: string,
  endIso: string,
  locale?: string | null
): string {
  const start = parseIsoUtcDate(startIso);
  const end = parseIsoUtcDate(endIso);
  if (!start || !end) return `${startIso} – ${endIso}`;
  const intl = toIntlLocale(locale);
  const startStr = new Intl.DateTimeFormat(intl, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(start);
  if (
    start.getUTCFullYear() === end.getUTCFullYear() &&
    start.getUTCMonth() === end.getUTCMonth()
  ) {
    return `${startStr}–${end.getUTCDate()}`;
  }
  const endStr = new Intl.DateTimeFormat(intl, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(end);
  return `${startStr} – ${endStr}`;
}

/**
 * Formats a monetary amount using the user's locale and currency code (defaults to EUR).
 */
export function formatLocaleCurrency(
  amount: number,
  currency = "EUR",
  locale?: string | null,
  maximumFractionDigits = 0
): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "EUR";
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(toIntlLocale(locale), {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: maximumFractionDigits === 0 ? 0 : 2,
      maximumFractionDigits,
    }).format(safeAmount);
  } catch {
    return `${safeAmount.toFixed(maximumFractionDigits)} ${safeCurrency}`;
  }
}
