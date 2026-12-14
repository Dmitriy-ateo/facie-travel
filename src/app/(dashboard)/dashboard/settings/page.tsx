"use client";

import { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Bell,
  Check,
  Lock,
  LogOut,
  Mail,
  Sparkles,
  User,
  Wallet,
} from "lucide-react";
import { GdprAccountControls } from "@/components/dashboard/gdpr-account-controls";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useFacieAuth } from "@/lib/auth-state";
import { redactCardPanStrings } from "@/lib/consensus-math";
import { formatHostFirstName } from "@/lib/invitee-agent";
import { useFacieStore } from "@/lib/store";

const CURRENCY_OPTIONS = [
  { code: "EUR", symbol: "€", label: "Euro" },
  { code: "USD", symbol: "$", label: "US Dollar" },
  { code: "GBP", symbol: "£", label: "British Pound" },
] as const;

function getPreviewInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0]?.slice(0, 2) || "YF").toUpperCase();
}

function ProfileHeroBanner({
  previewName,
  email,
  onSignOut,
  signingOut,
}: {
  previewName: string;
  email: string;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const hasCustomName = previewName !== "Your friend";
  return (
    <section className="rounded-2xl bg-surface-container-lowest ring-1 ring-border-stone/70 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-primary-container text-white font-display text-lg font-bold flex items-center justify-center shadow-sm shrink-0">
          {getPreviewInitials(previewName)}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-display text-lg sm:text-xl font-bold text-on-surface truncate">
              {hasCustomName ? previewName : "Set your display name"}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-semibold">
              <BadgeCheck className="w-3.5 h-3.5" />
              Verified
            </span>
          </div>
          <p className="text-sm text-on-surface-variant truncate mt-0.5 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-on-surface-variant/75 shrink-0" />
            <span className="truncate">{email || "Loading verified email..."}</span>
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={signingOut}
        onClick={onSignOut}
        className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl ring-1 ring-border-stone bg-surface-container-low/60 text-xs font-semibold text-on-surface-variant hover:text-error hover:ring-error/40 hover:bg-error/5 transition-colors disabled:opacity-50 shrink-0"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>{signingOut ? "Signing out..." : "Sign out"}</span>
      </button>
    </section>
  );
}

function NotificationsCard() {
  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-xs ring-1 ring-border-stone/70 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center shrink-0">
          <Bell className="w-4 h-4" />
        </div>
        <div>
          <div className="font-display text-sm font-bold text-on-surface">
            Trip &amp; Settlement Alerts
          </div>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Get notified on group vote deadlines, price drops, and two-phase settlement updates.
          </p>
        </div>
      </div>
      <span className="px-3 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-xs font-semibold shrink-0">
        Ready
      </span>
    </section>
  );
}

export default function SettingsPage() {
  const { currentUser, updateUserPreferences } = useFacieStore();
  const { userEmail, signOut } = useFacieAuth();
  const [displayName, setDisplayName] = useState(
    currentUser.name === "Your friend" ? "" : currentUser.name
  );
  const [handle, setHandle] = useState(currentUser.paymentHandle);
  const [currency, setCurrency] = useState(currentUser.defaultCurrency);
  const [saved, setSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setDisplayName(currentUser.name === "Your friend" ? "" : currentUser.name);
    setHandle(currentUser.paymentHandle);
    setCurrency(currentUser.defaultCurrency);
  }, [currentUser.name, currentUser.paymentHandle, currentUser.defaultCurrency]);

  const resolvedEmail = userEmail || currentUser.email;
  const cleanPreviewName = displayName.trim() || "Your friend";
  const initialName = currentUser.name === "Your friend" ? "" : currentUser.name;
  const isDirty =
    displayName.trim() !== initialName ||
    handle.trim() !== currentUser.paymentHandle ||
    currency !== currentUser.defaultCurrency;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = redactCardPanStrings(displayName.trim());
    const safeHandle = redactCardPanStrings(handle.trim());
    updateUserPreferences({
      name: safeName || "Your friend",
      paymentHandle: safeHandle,
      defaultCurrency: currency,
    });
    setSaved(true);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaved(false), 2500);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <main className="w-full px-4 sm:px-8 py-6 sm:py-8 max-w-3xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-on-surface tracking-tight">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Personalize how friends see you on trip invites and configure your payment preferences.
        </p>
      </div>

      <ProfileHeroBanner
        previewName={cleanPreviewName}
        email={resolvedEmail}
        onSignOut={() => void handleSignOut()}
        signingOut={signingOut}
      />

      <form onSubmit={handleSave} className="flex flex-col gap-5">
        {/* Card 1: Public Profile */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-xs ring-1 ring-border-stone/70 flex flex-col gap-4">
          <div className="flex items-center gap-2 font-display text-base font-bold text-on-surface">
            <User className="w-4 h-4 text-secondary" />
            <span>Organizer Profile</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="display-name-input"
                className="text-xs font-semibold text-on-surface block mb-1.5"
              >
                Your Display Name
              </label>
              <input
                id="display-name-input"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Dmitriy or Alex"
                maxLength={60}
                className="w-full px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/80 bg-surface-container-low/40 text-sm text-on-surface placeholder:text-on-surface-variant/55 focus:outline-none focus:ring-2 focus:ring-secondary/60 transition-all"
              />
              <p className="text-[11px] text-on-surface-variant mt-1.5">
                Leave blank to appear as &ldquo;Your friend&rdquo; on invites.
              </p>
            </div>

            <div>
              <span className="text-xs font-semibold text-on-surface block mb-1.5">
                Account Email
              </span>
              <div className="w-full px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/50 bg-surface-container-low/60 text-sm text-on-surface flex items-center justify-between gap-2">
                <span className="truncate font-medium">
                  {resolvedEmail || "Loading verified email..."}
                </span>
                <Lock className="w-3.5 h-3.5 text-secondary shrink-0" />
              </div>
              <p className="text-[11px] text-on-surface-variant mt-1.5">
                Verified via 6-digit email code. Never shared publicly.
              </p>
            </div>
          </div>

          {/* Live Invite Preview */}
          <div className="rounded-xl bg-surface-sandstone/55 ring-1 ring-border-stone/50 px-4 py-3 flex items-center gap-2.5 text-xs">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <span className="text-on-surface-variant">
              Invite preview:{" "}
              <strong className="text-on-surface font-semibold">
                &ldquo;{formatHostFirstName(displayName)} invited you to Autumn Escape&rdquo;
              </strong>
            </span>
          </div>
        </section>

        {/* Card 2: Payments & Default Currency */}
        <section className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-xs ring-1 ring-border-stone/70 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-display text-base font-bold text-on-surface">
              <Wallet className="w-4 h-4 text-primary" />
              <span>Payments &amp; Currency</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low text-[11px] font-semibold text-on-surface-variant">
              Non-custodial
            </span>
          </div>

          <div>
            <span className="text-xs font-semibold text-on-surface block mb-2">
              Default Trip Currency
            </span>
            <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Default Trip Currency">
              {CURRENCY_OPTIONS.map((opt) => {
                const active = currency === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCurrency(opt.code)}
                    className={`px-3.5 py-2.5 rounded-xl text-left transition-all flex items-center justify-between ${
                      active
                        ? "bg-secondary/10 ring-2 ring-secondary text-on-surface"
                        : "bg-surface-container-low/50 ring-1 ring-border-stone/70 text-on-surface-variant hover:ring-secondary/50"
                    }`}
                  >
                    <div>
                      <div className="font-display text-sm font-bold text-on-surface">
                        {opt.symbol} {opt.code}
                      </div>
                      <div className="text-[11px] text-on-surface-variant">{opt.label}</div>
                    </div>
                    {active && <Check className="w-4 h-4 text-secondary shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="payment-handle-input"
              className="text-xs font-semibold text-on-surface block mb-1.5"
            >
              Peer-to-Peer Payment Handle (for facie.to/pay)
            </label>
            <input
              id="payment-handle-input"
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="e.g. @dmitriy or revolut.me/dmitriy"
              className="w-full px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/80 bg-surface-container-low/40 text-sm text-on-surface placeholder:text-on-surface-variant/55 focus:outline-none focus:ring-2 focus:ring-secondary/60 transition-all"
            />
            <p className="text-[11px] text-on-surface-variant mt-1.5">
              Works with Revolut, Wise, or Venmo. Friends pay you directly — Facie never holds funds.
            </p>
          </div>
        </section>

        {/* Unified Save Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <span className="text-xs text-secondary font-semibold flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Hosted in EU · Private budgets stay strictly Self + AI only</span>
          </span>
          <button
            type="submit"
            disabled={!isDirty && !saved}
            className={`px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-sm ${
              saved
                ? "bg-secondary"
                : isDirty
                  ? "bg-gradient-to-r from-primary to-primary-container hover:shadow-md"
                  : "bg-surface-container text-on-surface-variant cursor-default shadow-none"
            }`}
          >
            {saved && <Check className="w-4 h-4" />}
            <span>{saved ? "Changes saved" : isDirty ? "Save changes" : "All changes saved"}</span>
          </button>
        </div>
      </form>

      <LanguageSwitcher variant="cards" />

      <NotificationsCard />

      <GdprAccountControls />
    </main>
  );
}
