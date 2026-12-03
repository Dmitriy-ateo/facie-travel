"use client";

import type { FormEvent } from "react";
import { ArrowRight, Users } from "lucide-react";
import {
  SharedChatInputBar,
  SharedDialogStepperHeader,
} from "@/components/onboarding/shared-dialog-chrome";
import {
  formatHostDisplayName,
  INVITEE_STEP_ORDER,
  type InviteeStep,
} from "@/lib/invitee-agent";
import type { TripRoom } from "@/lib/types";

const STEP_LABELS: Record<InviteeStep, string> = {
  dates: "Dates",
  destinations: "Places",
  budget: "Budget",
  vibe: "Vibe",
  auth: "Verify",
  complete: "Joined",
};

const INVITEE_STEPS = INVITEE_STEP_ORDER.map((id) => ({ id, label: STEP_LABELS[id] }));

export function InviteeProgressHeader({
  activeIdx,
  onReset,
}: {
  activeIdx: number;
  onReset: () => void;
}) {
  return (
    <SharedDialogStepperHeader
      title="60s Alignment"
      steps={INVITEE_STEPS}
      activeIdx={activeIdx}
      onReset={onReset}
    />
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
  const displayHost = formatHostDisplayName(trip.organizerName);
  const hostInitial = displayHost === "Your friend" ? "F" : displayHost[0]?.toUpperCase() || "F";

  return (
    <form onSubmit={onStart} className="p-5 sm:p-6 text-left space-y-5">
      <div className="flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary-container flex items-center justify-center text-white font-display font-bold shrink-0 shadow-sm">
          {hostInitial}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[15px] font-bold text-on-surface">
              {displayHost}
              <span className="text-on-surface-variant font-normal"> · Host</span>
            </span>
            <span className="text-[11px] font-semibold text-secondary px-2.5 py-0.5 rounded-full bg-secondary-container/70">
              Host Note
            </span>
          </div>
          <p className="text-sm text-on-surface-variant mt-1.5 leading-relaxed">
            &ldquo;{trip.hostNote}&rdquo;
          </p>
        </div>
      </div>

      <div className="pt-3.5 border-t border-surface-container flex items-center justify-between flex-wrap gap-2 text-xs text-on-surface-variant">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-secondary font-semibold">
            <Users className="w-4 h-4" />
            {onboardedCount}/{trip.expectedGroupSize} friends already onboarded
          </span>
          {onboardedNames.length > 0 && (
            <>
              <span className="text-on-surface-variant/50">·</span>
              <span>{onboardedNames.join(", ")}</span>
            </>
          )}
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed/80 text-on-primary-fixed text-[10px] font-bold uppercase tracking-wider">
          60s Quiz
        </span>
      </div>

      <div className="pt-3.5 border-t border-surface-container flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={guestName}
            onChange={(e) => onGuestNameChange(e.target.value)}
            placeholder="Your name"
            aria-label="Your name"
            className="px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/80 bg-surface-container-low/50 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-secondary/60 transition-all"
          />
          <input
            type="email"
            value={guestEmail}
            onChange={(e) => onGuestEmailChange(e.target.value)}
            placeholder="Email (optional)"
            aria-label="Your email"
            className="px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/80 bg-surface-container-low/50 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-secondary/60 transition-all"
          />
          <input
            type="text"
            value={guestCity}
            onChange={(e) => onGuestCityChange(e.target.value)}
            placeholder="City & timezone"
            aria-label="Departure city"
            className="px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/80 bg-surface-container-low/50 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-secondary/60 transition-all"
          />
        </div>

        {nameError && (
          <p role="alert" className="text-xs font-semibold text-error">
            {nameError}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <input
            type="text"
            value={guestGreeting}
            onChange={(e) => onGuestGreetingChange(e.target.value)}
            aria-label="Quick greeting"
            className="flex-1 px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone/80 bg-surface-container-lowest text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-secondary/60 transition-all"
          />
          <button
            type="submit"
            className="group inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all hover:brightness-[1.03] active:scale-[0.98] shrink-0"
          >
            <span>Start 60s Alignment</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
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
    <SharedChatInputBar
      inputId="invitee-chat-input"
      srLabel="Answer Facie Alignment Agent"
      input={input}
      placeholder={placeholder}
      helperText={`Type naturally or tap the controls above — syncs live with ${hostFirstName}'s room.`}
      privacyBadge="Private budget · Self + AI only"
      onInputChange={onInputChange}
      onSubmit={onSubmit}
    />
  );
}
