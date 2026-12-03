"use client";

import type { FormEvent } from "react";
import { ArrowRight, Lock, RotateCcw, Send, Sparkles, Users } from "lucide-react";
import { INVITEE_STEP_ORDER, type InviteeStep } from "@/lib/invitee-agent";
import type { TripRoom } from "@/lib/types";

const STEP_LABELS: Record<InviteeStep, string> = {
  dates: "Dates",
  destinations: "Places",
  budget: "Budget",
  vibe: "Vibe",
  auth: "Verify",
  complete: "Joined",
};

export function InviteeProgressHeader({
  activeIdx,
  onReset,
}: {
  activeIdx: number;
  onReset: () => void;
}) {
  return (
    <div className="px-4 sm:px-5 py-3 bg-surface-sandstone/45 border-b border-surface-container flex items-center justify-between flex-wrap gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
        <span className="font-display text-sm font-semibold text-on-surface">
          60-Second Alignment Agent
        </span>
        <div className="hidden sm:flex items-center gap-1 ml-1">
          {INVITEE_STEP_ORDER.map((s, idx) => (
            <span
              key={s}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                idx < activeIdx
                  ? "bg-secondary-container text-on-secondary-container"
                  : idx === activeIdx
                  ? "bg-primary text-white"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              {idx + 1}. {STEP_LABELS[s]}
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant hover:text-primary transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Start over</span>
      </button>
    </div>
  );
}

export function InviteeEntryCard({
  trip,
  onboardedCount,
  onboardedNames,
  guestName,
  guestEmail,
  guestCity,
  guestGreeting,
  nameError,
  onGuestNameChange,
  onGuestEmailChange,
  onGuestCityChange,
  onGuestGreetingChange,
  onStart,
}: {
  trip: TripRoom;
  onboardedCount: number;
  onboardedNames: string[];
  guestName: string;
  guestEmail: string;
  guestCity: string;
  guestGreeting: string;
  nameError: string | null;
  onGuestNameChange: (v: string) => void;
  onGuestEmailChange: (v: string) => void;
  onGuestCityChange: (v: string) => void;
  onGuestGreetingChange: (v: string) => void;
  onStart: (e: FormEvent) => void;
}) {
  const isPlaceholderHost =
    !trip.organizerName.trim() ||
    ["trip organizer", "your friend", "organizer"].includes(trip.organizerName.trim().toLowerCase());
  const displayHost = isPlaceholderHost ? "Your friend" : trip.organizerName.trim();
  const hostInitial = isPlaceholderHost ? "F" : displayHost[0]?.toUpperCase() || "F";

  return (
    <form onSubmit={onStart} className="p-4 sm:p-5 text-left space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-display font-bold shrink-0 shadow-sm">
          {hostInitial}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[15px] font-semibold text-on-surface">
              {displayHost}
              <span className="text-on-surface-variant font-normal"> · Host</span>
            </span>
            <span className="text-[11px] font-semibold text-secondary px-2 py-0.5 rounded-full bg-secondary-container/60">
              Host Note
            </span>
          </div>
          <p className="text-sm text-on-surface-variant mt-1.5 italic">
            &ldquo;{trip.hostNote}&rdquo;
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-surface-container flex items-center justify-between flex-wrap gap-2 text-[11px] text-on-surface-variant">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-secondary font-semibold">
            <Users className="w-4 h-4" />
            {onboardedCount}/{trip.expectedGroupSize} friends already onboarded
          </span>
          {onboardedNames.length > 0 && (
            <>
              <span className="text-on-surface-variant/50">•</span>
              <span>{onboardedNames.join(", ")}</span>
            </>
          )}
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[10px] font-bold uppercase tracking-wider">
          60s Quiz
        </span>
      </div>

      <div className="pt-3 border-t border-surface-container flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
            placeholder="Your name"
            aria-label="Your name"
            className="px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm text-on-surface focus:outline-none focus:border-primary"
          />
          <input
            type="email"
            value={guestEmail}
            onChange={(e) => onGuestEmailChange(e.target.value)}
            placeholder="Email (optional)"
            aria-label="Your email"
            className="px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm text-on-surface focus:outline-none focus:border-primary"
          />
          <input
            type="text"
            value={guestCity}
            onChange={(e) => onGuestCityChange(e.target.value)}
            placeholder="City & timezone"
            aria-label="Departure city"
            className="px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm text-on-surface focus:outline-none focus:border-primary"
          />
        </div>

        {nameError && (
          <p role="alert" className="text-xs font-semibold text-error">
            {nameError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <input
            type="text"
            value={guestGreeting}
            onChange={(e) => onGuestGreetingChange(e.target.value)}
            aria-label="Quick greeting"
            className="flex-1 px-3 py-2 rounded-xl border border-border-stone bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:border-primary"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all active:scale-95 shrink-0"
          >
            <span>Start 60s Alignment</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </form>
  );
}

export function InviteeChatComposer({
  input,
  placeholder,
  hostFirstName,
  onInputChange,
  onSubmit,
}: {
  input: string;
  placeholder: string;
  hostFirstName: string;
  onInputChange: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="p-3 sm:p-4 bg-surface-sandstone/30 border-t border-surface-container"
    >
      <label htmlFor="invitee-chat-input" className="sr-only">
        Answer Facie Alignment Agent
      </label>
      <div className="relative flex items-center gap-2">
        <Sparkles className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
        <input
          id="invitee-chat-input"
          type="text"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-24 py-2.5 bg-surface-container-lowest rounded-xl border border-border-stone text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary transition-all"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="absolute right-1.5 px-3 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors flex items-center gap-1 disabled:opacity-50"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="mt-2 px-1 flex items-center justify-between text-[11px] text-on-surface-variant gap-2">
        <span>Syncs consensus with {hostFirstName} &amp; the group.</span>
        <span className="text-secondary font-semibold inline-flex items-center gap-1 shrink-0">
          <Lock className="w-3 h-3" /> Private encrypted voter
        </span>
      </div>
    </form>
  );
}
