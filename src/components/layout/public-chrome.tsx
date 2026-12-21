"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { AuthHeaderControl } from "@/components/auth/auth-modal";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { FooterVideoBackground } from "@/components/layout/footer-video-bg";
import { openCookieSettings } from "@/lib/cookie-consent";
import { OPERATOR_IMPRINT } from "@/lib/legal-content";

interface PublicHeaderProps {
  badgeText?: string;
  secondaryLink?: { label: string; href: string };
}

/**
 * Borderless, seamless public header matching the main landing prototype.
 * Language selection lives in the footer so the header stays ultra-clean.
 */
export function PublicHeader({ badgeText, secondaryLink }: PublicHeaderProps) {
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
    <header className="relative z-20 w-full bg-transparent">
      <div className="h-16 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <Image
            src="/brand/facie_logo_hd_transparent.png"
            alt="Facie"
            width={108}
            height={36}
            className="h-7 sm:h-8 w-auto object-contain transition-transform group-hover:scale-[1.02]"
            priority
          />
          {badgeText && (
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-container-low text-on-surface-variant tracking-wider uppercase">
              {badgeText}
            </span>
          )}
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3 text-[13px] shrink-0">
          {!online && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-ochre/15 text-warning-ochre text-[11px] font-semibold">
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{tCommon("offline")}</span>
            </span>
          )}
          <Link
            href={resolvedLink.href}
            className="px-3 py-1.5 rounded-md text-on-surface hover:bg-surface-container-low transition-colors font-semibold whitespace-nowrap"
          >
            {resolvedLink.label}
          </Link>
          <AuthHeaderControl />
        </nav>
      </div>
    </header>
  );
}

const FOOTER_LINK_CLASS =
  "text-xs text-on-surface-variant hover:text-primary transition-colors";

export function PublicFooter() {
  const tLegal = useTranslations("legal");
  const tNav = useTranslations("nav");

  return (
    <footer className="relative overflow-hidden w-full mt-8 bg-[#fefeff]">
      <FooterVideoBackground />

      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6 flex flex-col gap-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-8 lg:gap-6">
          {/* Brand Summary + Language Selector */}
          <div className="sm:col-span-2 flex flex-col gap-3.5 lg:pr-6">
            <Link href="/" aria-label="Facie Home" className="inline-flex items-center self-start">
              <Image
                src="/brand/facie_logo_hd_transparent.png"
                alt="Facie"
                width={98}
                height={32}
                className="h-7 w-auto object-contain"
              />
            </Link>
            <p className="text-xs text-on-surface-variant max-w-xs leading-relaxed">
              {tLegal("footerSummary")}
            </p>
            <LanguageSwitcher variant="select" />
          </div>

          {/* Product */}
          <div className="flex flex-col gap-2.5">
            <h2 className="font-display text-sm font-bold text-on-surface">
              {tLegal("footerProduct")}
            </h2>
            <ul className="flex flex-col gap-2">
              <li>
                <Link href="/" className={FOOTER_LINK_CLASS}>
                  {tLegal("footerAiOrganizer")}
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className={FOOTER_LINK_CLASS}>
                  {tNav("myTrips")}
                </Link>
              </li>
              <li>
                <Link href="/terms#non-custodial" className={FOOTER_LINK_CLASS}>
                  {tLegal("footerSharedExpenses")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div className="flex flex-col gap-2.5">
            <h2 className="font-display text-sm font-bold text-on-surface">
              {tLegal("footerCompany")}
            </h2>
            <ul className="flex flex-col gap-2">
              <li>
                <Link href="/imprint" className={FOOTER_LINK_CLASS}>
                  {tLegal("legalNotice")}
                </Link>
              </li>
              <li>
                <Link href="/terms#non-custodial" className={FOOTER_LINK_CLASS}>
                  {tLegal("footerHowNonCustodial")}
                </Link>
              </li>
              <li>
                <Link href="/terms#ftc-disclosure" className={FOOTER_LINK_CLASS}>
                  {tLegal("footerPartnerDisclosure")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div className="flex flex-col gap-2.5">
            <h2 className="font-display text-sm font-bold text-on-surface">
              {tLegal("footerLegal")}
            </h2>
            <ul className="flex flex-col gap-2">
              <li>
                <Link href="/privacy" className={FOOTER_LINK_CLASS}>
                  {tLegal("privacy")}
                </Link>
              </li>
              <li>
                <Link href="/terms" className={FOOTER_LINK_CLASS}>
                  {tLegal("terms")}
                </Link>
              </li>
              <li>
                <Link href="/imprint" className={FOOTER_LINK_CLASS}>
                  {tLegal("legalNotice")}
                </Link>
              </li>
              <li>
                <Link href="/terms#ftc-disclosure" className={FOOTER_LINK_CLASS}>
                  {tLegal("footerFtcDisclosure")}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openCookieSettings}
                  className={`${FOOTER_LINK_CLASS} cursor-pointer text-left`}
                >
                  {tLegal("footerCookieSettings")}
                </button>
              </li>
            </ul>
          </div>

          {/* Contacts */}
          <div className="flex flex-col gap-2.5">
            <h2 className="font-display text-sm font-bold text-on-surface">
              {tLegal("footerContacts")}
            </h2>
            <ul className="flex flex-col gap-2">
              <li>
                <a
                  href={`mailto:${OPERATOR_IMPRINT.supportEmail}`}
                  className={FOOTER_LINK_CLASS}
                >
                  {OPERATOR_IMPRINT.supportEmail}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${OPERATOR_IMPRINT.privacyEmail}`}
                  className={FOOTER_LINK_CLASS}
                >
                  {OPERATOR_IMPRINT.privacyEmail}
                </a>
              </li>
              <li>
                <Link href="/imprint" className={FOOTER_LINK_CLASS}>
                  {tLegal("footerOperatorDetails")}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Breathing room so the animated world map video shows cleanly beneath the links */}
        <div className="h-32 sm:h-52 lg:h-64" aria-hidden="true" />

        {/* Borderless bottom copyright & disclosure bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 text-center sm:text-left text-xs text-on-surface-variant">
          <p>© 2026 Facie · {tLegal("footerTagline")}</p>
          <p>{tLegal("footerAffiliateNote")}</p>
        </div>
      </div>
    </footer>
  );
}
