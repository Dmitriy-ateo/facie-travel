"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { AuthHeaderControl } from "@/components/auth/auth-modal";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { openCookieSettings } from "@/lib/cookie-consent";

interface PublicHeaderProps {
  badgeText?: string;
  secondaryLink?: { label: string; href: string };
}

export function PublicHeader({
  badgeText,
  secondaryLink,
}: PublicHeaderProps) {
  const tNav = useTranslations("nav");
  const tCommon = useTranslations("common");
  const resolvedLink = secondaryLink ?? { label: tNav("myTrips"), href: "/dashboard" };
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  return (
    <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/75 backdrop-blur-xl border-b border-border-stone/40">
      <div className="h-16 max-w-6xl mx-auto px-5 sm:px-8 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <Image
            src="/brand/facie_logo_hd_transparent.png"
            alt="Facie"
            width={108}
            height={36}
            className="h-7 sm:h-8 w-auto object-contain transition-transform group-hover:scale-[1.02]"
            priority
          />
          {badgeText && (
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-sandstone/80 text-on-surface-variant tracking-wider uppercase">
              {badgeText}
            </span>
          )}
        </Link>

        <nav className="flex items-center gap-2.5 sm:gap-4 text-[13px]">
          {!online && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-ochre/15 text-warning-ochre text-[11px] font-semibold">
              <WifiOff className="w-3.5 h-3.5" />
              <span>{tCommon("offline")}</span>
            </span>
          )}
          <LanguageSwitcher variant="pill" />
          <Link
            href={resolvedLink.href}
            className="px-3 py-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/60 transition-colors font-medium"
          >
            {resolvedLink.label}
          </Link>
          <AuthHeaderControl />
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const tLegal = useTranslations("legal");
  return (
    <footer className="w-full bg-surface-container-lowest/60 border-t border-border-stone/40 py-4">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-on-surface-variant/80 text-xs">
        <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
          <span className="font-medium text-on-surface-variant">© 2026 Facie</span>
          <span className="text-border-stone">·</span>
          <span>{tLegal("footerTagline")}</span>
        </div>
        <div className="flex items-center gap-4 flex-wrap justify-center">
          <Link href="/privacy" className="hover:text-on-surface transition-colors">
            {tLegal("privacy")}
          </Link>
          <Link href="/terms" className="hover:text-on-surface transition-colors">
            {tLegal("terms")}
          </Link>
          <Link href="/imprint" className="hover:text-on-surface transition-colors">
            {tLegal("legalNotice")}
          </Link>
          <Link href="/terms#ftc-disclosure" className="hover:text-on-surface transition-colors">
            FTC Disclosure
          </Link>
          <button
            type="button"
            onClick={openCookieSettings}
            className="hover:text-on-surface transition-colors cursor-pointer"
          >
            Cookie Settings
          </button>
        </div>
      </div>
    </footer>
  );
}
