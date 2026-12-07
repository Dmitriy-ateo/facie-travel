"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";
import {
  OPEN_COOKIE_SETTINGS_EVENT,
  readCookieConsent,
  shouldInjectTravelpayoutsClientScript,
  writeCookieConsent,
  type CookieConsentLevel,
  type CookieConsentRecord,
} from "@/lib/cookie-consent";

const TP_SCRIPT_ELEMENT_ID = "facie-tp-script";

interface CookieConsentManagerProps {
  scriptSrc: string;
  verificationComplete: boolean;
}

export function CookieConsentManager({
  scriptSrc,
  verificationComplete,
}: CookieConsentManagerProps) {
  const [hydrated, setHydrated] = useState(false);
  const [consent, setConsent] = useState<CookieConsentRecord | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    setConsent(readCookieConsent());
    setHydrated(true);

    const handleOpen = () => setPanelOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpen);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!shouldInjectTravelpayoutsClientScript(consent, verificationComplete)) return;
    if (document.getElementById(TP_SCRIPT_ELEMENT_ID)) return;

    const script = document.createElement("script");
    script.id = TP_SCRIPT_ELEMENT_ID;
    script.async = true;
    script.setAttribute("data-noptimize", "1");
    script.setAttribute("data-cfasync", "false");
    script.setAttribute("data-wpfc-render", "false");
    script.setAttribute("data-cmp-ab", "2");
    script.src = scriptSrc;
    document.head.appendChild(script);
  }, [hydrated, consent, verificationComplete, scriptSrc]);

  if (!hydrated) return null;
  const visible = panelOpen || consent === null;
  if (!visible) return null;

  const choose = (level: CookieConsentLevel) => {
    const saved = writeCookieConsent(level);
    if (level === "essential") {
      document.getElementById(TP_SCRIPT_ELEMENT_ID)?.remove();
    }
    setConsent(saved);
    setPanelOpen(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie & privacy preferences"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 sm:max-w-md z-50 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-xl ring-1 ring-border-stone/80 shadow-lg p-4 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-surface-sandstone text-primary flex items-center justify-center shrink-0">
            <Cookie className="w-4 h-4" />
          </div>
          <h2 className="font-display text-xs sm:text-sm font-bold text-on-surface">
            Cookie &amp; Partner Preferences
          </h2>
        </div>
        {consent !== null && (
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            aria-label="Close cookie preferences"
            className="p-1 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-xs text-on-surface-variant leading-relaxed">
        Facie uses essential storage for passwordless sign-in and offline vouchers. With your
        permission, we also enable optional partner attribution scripts (Travelpayouts) when you
        explore travel deals.{" "}
        <Link href="/privacy#cookies-local-storage" className="text-primary font-semibold hover:underline">
          Learn more
        </Link>
        .
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => choose("essential")}
          className="px-3 py-2 rounded-xl ring-1 ring-border-stone bg-surface-sandstone/75 text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors"
        >
          Essential only
        </button>
        <button
          type="button"
          onClick={() => choose("all")}
          className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors shadow-2xs"
        >
          Accept all
        </button>
      </div>
    </aside>
  );
}
