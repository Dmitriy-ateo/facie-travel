"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";
import {
  OPEN_COOKIE_SETTINGS_EVENT,
  readCookieConsent,
  shouldInjectOptionalPartnerScripts,
  writeCookieConsent,
  type CookieConsentLevel,
  type CookieConsentRecord,
} from "@/lib/cookie-consent";

const STAY22_SCRIPT_ELEMENT_ID = "facie-stay22-script";

interface Stay22Window extends Window {
  Stay22?: {
    params?: {
      lmaID: string;
    };
  };
}

interface CookieConsentManagerProps {
  stay22LmaId: string;
  stay22ScriptSrc: string;
}

export function CookieConsentManager({
  stay22LmaId,
  stay22ScriptSrc,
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
    if (!shouldInjectOptionalPartnerScripts(consent)) return;
    if (document.getElementById(STAY22_SCRIPT_ELEMENT_ID)) return;

    const win = window as Stay22Window;
    win.Stay22 = { ...(win.Stay22 ?? {}), params: { lmaID: stay22LmaId } };
    const s22Script = document.createElement("script");
    s22Script.id = STAY22_SCRIPT_ELEMENT_ID;
    s22Script.async = true;
    s22Script.src = stay22ScriptSrc;
    document.head.appendChild(s22Script);
  }, [hydrated, consent, stay22LmaId, stay22ScriptSrc]);

  if (!hydrated) return null;
  const visible = panelOpen || consent === null;
  if (!visible) return null;

  const choose = (level: CookieConsentLevel) => {
    const saved = writeCookieConsent(level);
    if (level === "essential") {
      document.getElementById(STAY22_SCRIPT_ELEMENT_ID)?.remove();
    }
    setConsent(saved);
    setPanelOpen(false);
  };

  return (
    <>
      <div aria-hidden="true" className="h-28 sm:h-16 shrink-0" />
      <aside
        role="dialog"
        aria-label="Cookie & privacy preferences"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border-stone/75 bg-surface-container-lowest/95 backdrop-blur-xl shadow-lg px-4 py-2.5"
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-surface-sandstone text-primary flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <Cookie className="w-4 h-4" />
            </div>
            <p className="text-xs text-on-surface-variant leading-snug">
              Facie uses essential storage for sign-in &amp; offline vouchers. With your permission,
              we enable partner scripts (Stay22) for travel deals.{" "}
              <Link
                href="/privacy#cookies-local-storage"
                className="text-primary font-semibold hover:underline"
              >
                Learn more
              </Link>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => choose("essential")}
              className="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl ring-1 ring-border-stone bg-surface-sandstone/75 text-on-surface text-xs font-semibold hover:bg-surface-container-high transition-colors whitespace-nowrap"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={() => choose("all")}
              className="flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant transition-colors shadow-2xs whitespace-nowrap"
            >
              Accept all
            </button>
            {consent !== null && (
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close cookie preferences"
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
