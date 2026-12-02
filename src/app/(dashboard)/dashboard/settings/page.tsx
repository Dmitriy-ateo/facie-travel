"use client";

import { useEffect, useState } from "react";
import { Bell, Check, Lock, Wallet } from "lucide-react";
import { useFacieStore } from "@/lib/store";

export default function SettingsPage() {
  const { currentUser, updateUserPreferences } = useFacieStore();
  const [handle, setHandle] = useState(currentUser.paymentHandle);
  const [currency, setCurrency] = useState(currentUser.defaultCurrency);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setHandle(currentUser.paymentHandle);
    setCurrency(currentUser.defaultCurrency);
  }, [currentUser.paymentHandle, currentUser.defaultCurrency]);

  const handleSave = () => {
    updateUserPreferences({ paymentHandle: handle, defaultCurrency: currency });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <main className="w-full px-4 sm:px-8 py-6 max-w-3xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-on-surface">Workspace Settings</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Configure your non-custodial payment handle, preferred currency, and PWA notification
          preferences.
        </p>
      </div>

      <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-border-stone/50 flex flex-col gap-4">
        <div className="flex items-center gap-2 font-display text-base font-semibold">
          <Wallet className="w-5 h-5 text-primary" />
          <span>Non-Custodial Payment Handle (facie.to/pay)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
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
              className="w-full px-3 py-2 rounded-lg border border-border-stone bg-surface-container-low/50 text-sm"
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
            className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {saved && <Check className="w-4 h-4" />}
            <span>{saved ? "Saved!" : "Save Preferences"}</span>
          </button>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-xl p-5 shadow-sm border border-border-stone/50 flex items-center justify-between gap-4">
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
