import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  LOCALE_COOKIE_NAME,
  resolveLocaleFromAcceptLanguage,
  type SupportedLocale,
} from "@/lib/i18n/config";

async function resolveRequestLocale(): Promise<SupportedLocale> {
  try {
    const cookieStore = await cookies();
    const cookieVal = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    if (isSupportedLocale(cookieVal)) {
      return cookieVal;
    }
  } catch {
    // Fallback to header / default during static generation
  }

  try {
    const headerStore = await headers();
    return resolveLocaleFromAcceptLanguage(headerStore.get("accept-language"));
  } catch {
    return DEFAULT_LOCALE;
  }
}

export default getRequestConfig(async () => {
  const locale = await resolveRequestLocale();
  const messages = (await import(`../../messages/${locale}.json`)).default;

  return {
    locale,
    messages,
  };
});
