"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  isSupportedLocale,
  LOCALE_OPTIONS,
  type SupportedLocale,
} from "@/lib/i18n/config";
import { useFacieStore } from "@/lib/store";

interface LanguageSwitcherProps {
  variant?: "pill" | "cards" | "select";
  collapsed?: boolean;
}

export function LanguageSwitcher({
  variant = "pill",
  collapsed = false,
}: LanguageSwitcherProps) {
  const rawLocale = useLocale();
  const activeLocale: SupportedLocale = isSupportedLocale(rawLocale) ? rawLocale : "en";
  const tNav = useTranslations("nav");
  const tSettings = useTranslations("settings");
  const router = useRouter();
  const { updateUserLocale } = useFacieStore();
  const [pending, startTransition] = useTransition();

  const selectLocale = (next: SupportedLocale) => {
    if (next === activeLocale || pending) return;
    updateUserLocale(next);
    startTransition(() => {
      router.refresh();
    });
  };

  if (variant === "cards") {
    return (
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-xs ring-1 ring-border-stone/70 flex flex-col gap-3.5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-surface-sandstone text-primary flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-on-surface">
              {tSettings("languageTitle")}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {tSettings("languageDescription")}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label={tSettings("languageTitle")}>
          {LOCALE_OPTIONS.map((opt) => {
            const selected = opt.code === activeLocale;
            return (
              <button
                key={opt.code}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={pending}
                onClick={() => selectLocale(opt.code)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer disabled:opacity-60 ${
                  selected
                    ? "bg-primary/10 ring-1 ring-primary/45 text-on-surface"
                    : "bg-surface-container-low/60 ring-1 ring-border-stone/70 text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/60"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      selected
                        ? "bg-primary text-white"
                        : "bg-surface-sandstone text-on-surface-variant"
                    }`}
                  >
                    {opt.shortLabel}
                  </span>
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold text-on-surface truncate">
                      {opt.nativeLabel}
                    </div>
                    <div className="text-[11px] text-on-surface-variant truncate">
                      {opt.englishLabel}
                    </div>
                  </div>
                </div>
                {selected && <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  if (variant === "select") {
    return (
      <div className="inline-flex items-center gap-2 pt-1">
        <label
          htmlFor="footer-lang-select"
          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-on-surface-variant"
        >
          <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{tNav("language")}</span>
        </label>
        <div className="relative inline-flex items-center">
          <select
            id="footer-lang-select"
            aria-label={tNav("switchLanguage")}
            disabled={pending}
            value={activeLocale}
            onChange={(e) => {
              const val = e.target.value;
              if (isSupportedLocale(val)) selectLocale(val);
            }}
            className="appearance-none rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface text-[11px] font-bold py-1.5 pl-3 pr-8 focus:outline-none focus:border-primary cursor-pointer disabled:opacity-60"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel} ({opt.shortLabel})
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-3.5 h-3.5 text-on-surface-variant pointer-events-none absolute right-2.5"
            aria-hidden="true"
          />
        </div>
      </div>
    );
  }

  if (collapsed) {
    const nextLocale: SupportedLocale = activeLocale === "en" ? "uk" : "en";
    const activeOpt = LOCALE_OPTIONS.find((o) => o.code === activeLocale) ?? LOCALE_OPTIONS[0];
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => selectLocale(nextLocale)}
        aria-label={tNav("switchLanguage")}
        title={`${tNav("language")}: ${activeOpt.nativeLabel}`}
        className="w-11 h-9 mx-auto rounded-xl bg-surface-sandstone/75 hover:bg-surface-sandstone ring-1 ring-border-stone/50 text-[11px] font-bold text-on-surface flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
      >
        <span>{activeOpt.shortLabel}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={tNav("switchLanguage")}
      className="inline-flex items-center p-0.5 rounded-full bg-surface-sandstone/75 ring-1 ring-border-stone/50"
    >
      {LOCALE_OPTIONS.map((opt) => {
        const selected = opt.code === activeLocale;
        return (
          <button
            key={opt.code}
            type="button"
            aria-pressed={selected}
            disabled={pending}
            onClick={() => selectLocale(opt.code)}
            className={`px-2 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              selected
                ? "bg-surface-container-lowest text-on-surface shadow-2xs"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );
}
