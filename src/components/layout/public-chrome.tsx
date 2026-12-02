"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { UserCircle2 } from "lucide-react";

interface PublicHeaderProps {
  badgeText?: string;
  pwaLabel?: string;
  secondaryLink?: { label: string; href: string };
}

export function PublicHeader({
  badgeText = "AI Travel",
  pwaLabel = "PWA Ready",
  secondaryLink = { label: "Dashboard", href: "/dashboard" },
}: PublicHeaderProps) {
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
    <header className="fixed top-0 w-full z-50 bg-surface/90 backdrop-blur-md border-b border-border-stone/60">
      <div className="h-16 max-w-6xl mx-auto px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <Image
            src="/brand/facie_logo_hd_transparent.png"
            alt="Facie"
            width={108}
            height={36}
            className="h-8 w-auto object-contain transition-transform group-hover:scale-[1.02]"
            priority
          />
          <span className="hidden sm:inline-block ml-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-sandstone text-secondary uppercase tracking-wider">
            {badgeText}
          </span>
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6 text-[13px]">
          <Link
            href={secondaryLink.href}
            className="text-on-surface-variant hover:text-on-surface transition-colors font-medium"
          >
            {secondaryLink.label}
          </Link>
          <Link
            href="/join/sicily-2026"
            className="text-on-surface-variant hover:text-on-surface transition-colors hidden sm:block"
          >
            Demo Invite
          </Link>
          <Link
            href="/dashboard"
            className="text-on-surface font-medium hover:text-primary transition-colors"
          >
            Login
          </Link>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/50 border border-secondary/20 text-on-secondary-container text-[11px] font-semibold">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                online ? "bg-secondary animate-pulse" : "bg-warning-ochre"
              }`}
            />
            <span>{online ? pwaLabel : "Offline Mode"}</span>
          </div>
          <Link
            href="/dashboard"
            aria-label="Organizer profile"
            className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            <UserCircle2 className="w-[18px] h-[18px]" />
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="w-full bg-surface-container-low border-t border-border-stone/60 py-4">
      <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-on-surface-variant text-xs">
        <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-start">
          <span>© 2026 Facie (app.facie.name)</span>
          <span className="text-border-stone">|</span>
          <span>AI-first group travel companion</span>
          <span className="text-border-stone hidden sm:inline">|</span>
          <span className="hidden sm:inline">
            Non-custodial: member funds and private budgets remain strictly your own
          </span>
        </div>
        <div className="flex items-center gap-4">
          <a href="#privacy" className="hover:text-on-surface transition-colors">
            Privacy
          </a>
          <a href="#terms" className="hover:text-on-surface transition-colors">
            Terms
          </a>
          <a href="#ftc" className="hover:text-on-surface transition-colors">
            FTC Disclosure
          </a>
        </div>
      </div>
    </footer>
  );
}
