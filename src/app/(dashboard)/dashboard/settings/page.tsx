"use client";

import { useEffect, useState } from "react";
import { Bell, Check, Lock, User, Wallet } from "lucide-react";
import { redactCardPanStrings } from "@/lib/consensus-math";
import { useFacieStore } from "@/lib/store";

export default function SettingsPage() {
  const { currentUser, updateUserPreferences } = useFacieStore();
  const [displayName, setDisplayName] = useState(
    currentUser.name === "Your friend" ? "" : currentUser.name
  );
  const [handle, setHandle] = useState(currentUser.paymentHandle);
  const [currency, setCurrency] = useState(currentUser.defaultCurrency);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDisplayName(currentUser.name === "Your friend" ? "" : currentUser.name);
    setHandle(currentUser.paymentHandle);
    setCurrency(currentUser.defaultCurrency);
  }, [currentUser.name, currentUser.paymentHandle, currentUser.defaultCurrency]);

  const handleSave = () => {
    const safeName = redactCardPanStrings(displayName.trim());
    updateUserPreferences({
      name: safeName || "Your friend",
      paymentHandle: handle,
      defaultCurrency: currency,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <main className="w-full px-4 sm:px-8 py-6 max-w-3xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-on-surface">Profile &amp; Settings</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Set the name friends see on your trip invites, your non-custodial payment handle, and
          default currency.
        </p>
      </div>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-border-stone/50 flex flex-col gap-4">
        <div className="flex items-center gap-2 font-display text-base font-semibold">
          <User className="w-5 h-5 text-secondary" />
          <span>Organizer Profile</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="display-name-input"
              className="text-xs font-semibold text-on-surface block mb-1"
            >
              Display Name
            </label>
            <input
              id="display-name-input"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your friend"
              maxLength={60}
              className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-secondary"
            />
            <p className="text-[11px] text-on-surface-variant mt-1">
              Shown on invite links (defaults to &ldquo;Your friend&rdquo; if left blank).
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-on-surface block mb-1">
              Verified Email
            </label>
            <div className="w-full px-3 py-2 rounded-xl border border-border-stone/60 bg-surface-container-low/30 text-sm text-on-surface-variant truncate">
              {currentUser.email || "Signed in via Email OTP"}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-border-stone/50 flex flex-col gap-4">
        <div className="flex items-center gap-2 font-display text-base font-semibold">
          <Wallet className="w-5 h-5 text-primary" />
          <span>Non-Custodial Payment Handle (facie.to/pay)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="payment-handle-input"
              className="text-xs font-semibold text-on-surface block mb-1"
            >
              Revolut / Wise / Venmo Handle
            </label>
            <input
              id="payment-handle-input"
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@yourhandle"
              className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-secondary"
            />
          </div>
          <div>
            <label
              htmlFor="default-currency-select"
              className="text-xs font-semibold text-on-surface block mb-1"
            >
              Default Trip Currency
            </label>
            <select
              id="default-currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/50 text-sm focus:outline-none focus:border-secondary"
            >
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-tertiary font-semibold flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" /> EU Data Residency (aws-eu-west-1)
          </span>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-on-primary-fixed-variant transition-colors"
          >
            {saved && <Check className="w-4 h-4" />}
            <span>{saved ? "Saved!" : "Save Profile & Preferences"}</span>
          </button>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-border-stone/50 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Bell className="w-5 h-5 text-secondary" />
          <div>
            <div className="font-display text-sm font-semibold">PWA Web Push Notifications</div>
            <p className="text-xs text-on-surface-variant">
              Receive alerts for consensus deadlocks, price drops, and two-phase settlement
              confirmations.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold">
          Ready
        </span>
      </section>
    </main>
  );
}
