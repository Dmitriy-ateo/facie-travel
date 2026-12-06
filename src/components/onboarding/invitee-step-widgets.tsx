"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Coffee,
  Copy,
  Landmark,
  Leaf,
  Loader2,
  Lock,
  Mountain,
  PartyPopper,
  Plus,
  Utensils,
  Waves,
  Wine,
} from "lucide-react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import {
  SharedVibeCardGrid,
  type VibeCardOption,
} from "@/components/onboarding/shared-dialog-chrome";
import { CalendarWindowPicker } from "@/components/onboarding/widgets/calendar-window-picker";
import { DestinationCardGrid } from "@/components/onboarding/widgets/destination-card-grid";
import { getWindowDaysInMonth } from "@/lib/organizer-agent";
import type { InviteeDraft, InviteeStep } from "@/lib/invitee-agent";
import type { TripRoom } from "@/lib/types";
import type { InviteeJoinState } from "@/components/onboarding/use-invitee-join";

const INVITEE_VIBE_OPTIONS: ReadonlyArray<VibeCardOption> = [
  { id: "Relax & Coastal", label: "Relax & Coastal", subtitle: "Sun, sea & coves", icon: () => <Waves className="w-4 h-4" /> },
  { id: "Wine & Foodie", label: "Wine & Foodie", subtitle: "Local tables & markets", icon: () => <Utensils className="w-4 h-4" /> },
  { id: "Hiking & Nature", label: "Hiking & Nature", subtitle: "Trails & scenic views", icon: () => <Mountain className="w-4 h-4" /> },
  { id: "Culture & Cities", label: "Culture & Cities", subtitle: "Old towns & museums", icon: () => <Landmark className="w-4 h-4" /> },
  { id: "Balanced Pace", label: "Balanced Pace", subtitle: "Slow mornings & cafés", icon: () => <Coffee className="w-4 h-4" /> },
  { id: "Vegetarian", label: "Vegetarian", subtitle: "Plant-forward dining", icon: () => <Leaf className="w-4 h-4" /> },
  { id: "Nightlife & Bars", label: "Nightlife & Bars", subtitle: "Rooftops & late nights", icon: () => <Wine className="w-4 h-4" /> },
];

export function InviteeBudgetWidget({
  budgetMaxPrivate,
  targetRangeMin,
  targetRangeMax,
  disabled,
  onChange,
  onConfirm,
}: {
  budgetMaxPrivate: number;
  targetRangeMin: number;
  targetRangeMax: number;
  disabled?: boolean;
  onChange: (val: number) => void;
  onConfirm: () => void;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 ring-1 ring-border-stone/70 shadow-xs space-y-4">
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-secondary-container/40 ring-1 ring-secondary/20">
        <Lock className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
        <p className="text-xs text-on-secondary-container leading-relaxed">
          <strong>100% Private (Self + AI only).</strong> Your number is NEVER shown to friends or
          raw in chat. Facie uses it only to anchor the group&apos;s floor-bound rule.
        </p>
      </div>

      <div className="bg-surface-container-low/80 rounded-xl p-4">
        <div className="flex items-baseline justify-between mb-2.5">
          <span className="text-xs font-semibold text-on-surface-variant">
            Your comfortable max ceiling
          </span>
          <span className="font-display text-2xl text-primary font-bold tabular-nums">
            €{budgetMaxPrivate.toLocaleString("en-US")}{" "}
            <span className="text-xs text-on-surface-variant font-normal">/ person</span>
          </span>
        </div>
        <input
          type="range"
          min={400}
          max={3000}
          step={50}
          disabled={disabled}
          value={budgetMaxPrivate}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Private maximum budget per person"
          className="w-full accent-primary cursor-pointer"
        />
        <div className="flex justify-between mt-1.5 text-[11px] text-on-surface-variant tabular-nums">
          <span>€400</span>
          <span className="text-secondary font-semibold">
            Group target: €{targetRangeMin.toLocaleString("en-US")}–€
            {targetRangeMax.toLocaleString("en-US")}
          </span>
          <span>€3,000</span>
        </div>
      </div>

      {!disabled && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onConfirm}
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-on-secondary-container hover:shadow transition-all"
          >
            <span>Lock private cap</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function InviteeVibeWidget({
  selectedVibes,
  customRestrictions,
  addingRestriction,
  restrictionInput,
  disabled,
  onToggleVibe,
  onSetAddingRestriction,
  onRestrictionInputChange,
  onAddRestriction,
  onConfirm,
}: {
  selectedVibes: string[];
  customRestrictions: string[];
  addingRestriction: boolean;
  restrictionInput: string;
  disabled?: boolean;
  onToggleVibe: (id: string) => void;
  onSetAddingRestriction: (adding: boolean) => void;
  onRestrictionInputChange: (val: string) => void;
  onAddRestriction: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="space-y-4">
      <SharedVibeCardGrid
        heading="Pick your travel vibe & dining preferences:"
        options={INVITEE_VIBE_OPTIONS}
        selectedIds={selectedVibes}
        disabled={disabled}
        onToggle={onToggleVibe}
      />

      <div className="flex flex-wrap items-center gap-2 px-1">
        {customRestrictions.map((tag) => (
          <span
            key={tag}
            className="px-3 py-1.5 rounded-full bg-warning-ochre/15 text-warning-ochre text-xs font-semibold"
          >
            {tag}
          </span>
        ))}

        {!disabled &&
          (addingRestriction ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={restrictionInput}
                onChange={(e) => onRestrictionInputChange(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onAddRestriction()}
                placeholder="e.g. Gluten-free"
                className="px-3 py-1.5 text-xs rounded-xl border border-border-stone bg-surface-container-lowest focus:outline-none focus:border-secondary"
                autoFocus
              />
              <button
                type="button"
                onClick={onAddRestriction}
                className="px-3 py-1.5 rounded-xl bg-secondary text-white text-xs font-semibold"
              >
                Add
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onSetAddingRestriction(true)}
              className="px-3 py-1.5 rounded-xl bg-surface-container-low ring-1 ring-border-stone/70 text-on-surface-variant text-xs font-semibold hover:text-secondary hover:ring-secondary/50 transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add dietary or access note
            </button>
          ))}
      </div>

      {!disabled && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs sm:text-sm font-semibold shadow-sm hover:shadow-md transition-all"
          >
            <span>Finish &amp; Join Trip Room</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      )}
    </div>
  );
}

const JOIN_CTA_CLASS =
  "w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all hover:scale-[1.01] active:scale-95";

function InviteeJoinCta({
  joinState,
  roomPath,
  onRetryJoin,
}: {
  joinState: InviteeJoinState;
  roomPath: string;
  onRetryJoin: () => void;
}) {
  if (joinState.status === "saving") {
    return (
      <span role="status" className={`${JOIN_CTA_CLASS} opacity-80 cursor-wait`}>
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Joining the trip room...</span>
      </span>
    );
  }
  if (joinState.status === "error") {
    return (
      <div className="w-full sm:w-auto flex flex-col items-stretch sm:items-end gap-1.5">
        <p role="alert" className="text-[11px] font-semibold text-error flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {joinState.message}
        </p>
        <button type="button" onClick={onRetryJoin} className={JOIN_CTA_CLASS}>
          <span>Retry joining</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }
  return (
    <Link href={roomPath} className={JOIN_CTA_CLASS}>
      {joinState.status === "redirecting" && <Loader2 className="w-4 h-4 animate-spin" />}
      <span>
        {joinState.status === "redirecting" ? "Opening your trip room..." : "Go to Trip Room"}
      </span>
      <ArrowRight className="w-4 h-4" />
    </Link>
  );
}

export function InviteeCompleteCard({
  trip,
  draft,
  dateSummary,
  copiedSummary,
  joinState,
  roomPath,
  onRetryJoin,
  onCopySummary,
}: {
  trip: TripRoom;
  draft: InviteeDraft;
  dateSummary: string;
  copiedSummary: boolean;
  joinState: InviteeJoinState;
  roomPath: string;
  onRetryJoin: () => void;
  onCopySummary: () => void;
}) {
  const safeName = draft.guestName.trim() || "Guest Traveler";
  const initials = safeName
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const topPick =
    draft.localDestinations
      .filter((d) => draft.votedDestIds.includes(d.id))
      .map((d) => d.name.split(",")[0])
      .join(" + ") ||
    draft.localDestinations[0]?.name.split(",")[0] ||
    trip.title;
  const dietaryList = [
    ...draft.selectedVibes.filter((v) => v === "Vegetarian"),
    ...draft.customRestrictions,
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-secondary" />
          <span className="font-display text-base sm:text-lg font-bold text-on-surface">
            Welcome to the trip room!
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-container text-on-secondary-container">
          Consensus Updated
        </span>
      </div>

      <div className="bg-surface-sandstone/60 rounded-xl p-4 border border-border-stone space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
              Your Dates
            </span>
            <div className="text-xs font-semibold text-secondary mt-0.5">{dateSummary}</div>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
              Your Pick
            </span>
            <div className="text-xs font-semibold text-on-surface mt-0.5">{topPick}</div>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
              Budget Vault
            </span>
            <div className="text-xs font-semibold text-on-surface mt-0.5 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-secondary" />
              Encrypted
            </div>
          </div>
          <div>
            <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
              Dietary
            </span>
            <div className="text-xs font-semibold text-on-surface mt-0.5">
              {dietaryList.join(", ") || "None"}
            </div>
          </div>
        </div>

        <div className="p-3 bg-surface-container-lowest rounded-lg border border-border-stone/70 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-white font-semibold text-xs shrink-0">
            {initials || "GU"}
          </div>
          <div className="flex-1 text-xs text-on-surface leading-tight">
            <div className="font-semibold text-on-surface">{safeName} joined the trip room!</div>
            <div className="text-on-surface-variant mt-0.5">
              Available {dateSummary} · Voted {topPick} ·{" "}
              {draft.selectedVibes
                .filter((v) => v !== "Vegetarian")
                .slice(0, 2)
                .join(" & ") || "Flexible vibe"}
            </div>
          </div>
          <span className="text-[10px] text-secondary font-semibold bg-secondary-container/50 px-2 py-1 rounded shrink-0">
            Group-Visible
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCopySummary}
          className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1.5"
        >
          {copiedSummary ? (
            <Check className="w-4 h-4 text-secondary" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
          <span>{copiedSummary ? "Summary Copied!" : "Copy My Invite Summary"}</span>
        </button>

        <InviteeJoinCta joinState={joinState} roomPath={roomPath} onRetryJoin={onRetryJoin} />
      </div>
    </div>
  );
}

interface InviteeStepWidgetProps {
  step: InviteeStep;
  isCurrent: boolean;
  trip: TripRoom;
  draft: InviteeDraft;
  onboardedCount: number;
  dateSummary: string;
  addingRestriction: boolean;
  restrictionInput: string;
  copiedSummary: boolean;
  joinState: InviteeJoinState;
  roomPath: string;
  onRetryJoin: () => void;
  onUpdateDraft: (updater: (d: InviteeDraft) => InviteeDraft) => void;
  onSetAddingRestriction: (adding: boolean) => void;
  onRestrictionInputChange: (val: string) => void;
  onAddRestriction: () => void;
  onConfirmStep: (step: InviteeStep, summaryLabel: string) => void;
  onAuthVerified: (email: string) => void;
  onCopySummary: () => void;
}

export function InviteeStepWidget({
  step,
  isCurrent,
  trip,
  draft,
  onboardedCount,
  dateSummary,
  addingRestriction,
  restrictionInput,
  copiedSummary,
  joinState,
  roomPath,
  onRetryJoin,
  onUpdateDraft,
  onSetAddingRestriction,
  onRestrictionInputChange,
  onAddRestriction,
  onConfirmStep,
  onAuthVerified,
  onCopySummary,
}: InviteeStepWidgetProps) {
  if (step === "dates") {
    const refStart = trip.candidateWindows[0]?.start;
    const syncedWindows = trip.candidateWindows.map((win) => {
      const winDays = getWindowDaysInMonth(win, refStart);
      return {
        ...win,
        locked: winDays.length > 0 && winDays.every((d) => draft.selectedDays.includes(d)),
      };
    });

    return (
      <div className="space-y-3">
        <CalendarWindowPicker
          mode="invitee"
          windows={syncedWindows}
          selectedDays={draft.selectedDays}
          disabled={!isCurrent}
          onToggleDay={(day) =>
            onUpdateDraft((d) => ({
              ...d,
              selectedDays: d.selectedDays.includes(day)
                ? d.selectedDays.filter((x) => x !== day)
                : [...d.selectedDays, day].sort((a, b) => a - b),
            }))
          }
          onToggleWindow={(winId) => {
            const target = trip.candidateWindows.find((w) => w.id === winId);
            if (!target) return;
            const winDays = getWindowDaysInMonth(target, refStart);
            onUpdateDraft((d) => {
              const allIncluded =
                winDays.length > 0 && winDays.every((day) => d.selectedDays.includes(day));
              const nextDays = allIncluded
                ? d.selectedDays.filter((day) => !winDays.includes(day))
                : Array.from(new Set([...d.selectedDays, ...winDays])).sort((a, b) => a - b);
              return { ...d, selectedDays: nextDays };
            });
          }}
          overlapSummary={`Aligned with ${onboardedCount} friends`}
        />
        {isCurrent && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => onConfirmStep("dates", `Available: ${dateSummary}`)}
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-on-secondary-container hover:shadow transition-all"
            >
              <span>Confirm dates</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  if (step === "destinations") {
    return (
      <div className="space-y-3">
        <DestinationCardGrid
          mode="invitee"
          disabled={!isCurrent}
          destinations={draft.localDestinations}
          allowWriteIns={trip.allowDestinationWriteIns}
          votedIds={draft.votedDestIds}
          onToggleVote={(id) =>
            onUpdateDraft((d) => ({
              ...d,
              votedDestIds: d.votedDestIds.includes(id)
                ? d.votedDestIds.filter((x) => x !== id)
                : [...d.votedDestIds, id],
            }))
          }
          onAddDestination={(name) => {
            const newId = `dest_wildcard_${Date.now()}`;
            onUpdateDraft((d) => ({
              ...d,
              localDestinations: [
                ...d.localDestinations,
                {
                  id: newId,
                  name,
                  subRegion: "Your Wildcard Pick",
                  highlightIcon: "sunny",
                  highlightText: "Added during 60s quiz",
                  summaryLine: `Suggested by ${d.guestName.trim() || "Guest"}`,
                  // CRITICAL PRIVACY GUARDRAIL: never stamp budgetMaxPrivate onto destination cards
                  estimatedCostPerPerson: trip.budgetRule.targetRangeMax,
                  fitLabel: "Wildcard",
                  votes: 0,
                  aiSuggested: false,
                },
              ],
              votedDestIds: [...d.votedDestIds, newId],
              customDestinations: [...d.customDestinations, name],
            }));
          }}
        />
        {isCurrent && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                const picks = draft.localDestinations
                  .filter((d) => draft.votedDestIds.includes(d.id))
                  .map((d) => d.name.split(",")[0])
                  .join(", ");
                onConfirmStep("destinations", `Voted for: ${picks || "Flexible"}`);
              }}
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-on-secondary-container hover:shadow transition-all"
            >
              <span>Confirm destination picks</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  if (step === "budget") {
    return (
      <InviteeBudgetWidget
        budgetMaxPrivate={draft.budgetMaxPrivate}
        targetRangeMin={trip.budgetRule.targetRangeMin}
        targetRangeMax={trip.budgetRule.targetRangeMax}
        disabled={!isCurrent}
        onChange={(budgetMaxPrivate) => onUpdateDraft((d) => ({ ...d, budgetMaxPrivate }))}
        onConfirm={() => onConfirmStep("budget", "Private budget ceiling vaulted (Self + AI only)")}
      />
    );
  }

  if (step === "vibe") {
    return (
      <InviteeVibeWidget
        selectedVibes={draft.selectedVibes}
        customRestrictions={draft.customRestrictions}
        addingRestriction={addingRestriction}
        restrictionInput={restrictionInput}
        disabled={!isCurrent}
        onToggleVibe={(id) =>
          onUpdateDraft((d) => ({
            ...d,
            selectedVibes: d.selectedVibes.includes(id)
              ? d.selectedVibes.filter((x) => x !== id)
              : [...d.selectedVibes, id],
          }))
        }
        onSetAddingRestriction={onSetAddingRestriction}
        onRestrictionInputChange={onRestrictionInputChange}
        onAddRestriction={onAddRestriction}
        onConfirm={() =>
          onConfirmStep(
            "vibe",
            `Vibe: ${[...draft.selectedVibes, ...draft.customRestrictions].join(", ") || "Flexible"}`
          )
        }
      />
    );
  }

  if (step === "auth") {
    return isCurrent ? (
      <EmailOtpForm
        variant="inline"
        initialEmail={draft.guestEmail}
        submitLabel="Verify & Join Trip Room"
        onAuthenticated={onAuthVerified}
      />
    ) : (
      <p className="text-xs font-semibold text-secondary">Email verified via 6-digit OTP.</p>
    );
  }

  return (
    <InviteeCompleteCard
      trip={trip}
      draft={draft}
      dateSummary={dateSummary}
      copiedSummary={copiedSummary}
      joinState={joinState}
      roomPath={roomPath}
      onRetryJoin={onRetryJoin}
      onCopySummary={onCopySummary}
    />
  );
}
