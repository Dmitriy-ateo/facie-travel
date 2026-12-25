"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Plus, Sparkles, X } from "lucide-react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { TravelLoadingGif } from "@/components/ui/travel-loading-gif";
import { CopilotTurnCard, UserTurnBubble } from "@/components/onboarding/turn-bubble";
import { CalendarWindowPicker } from "@/components/onboarding/widgets/calendar-window-picker";
import { DestinationCardGrid } from "@/components/onboarding/widgets/destination-card-grid";
import {
  DialogComposerForm,
  DialogProgressHeader,
} from "@/components/onboarding/organizer-dialog-chrome";
import {
  BudgetRuleWidget,
  GroupCrewWidget,
  RoomCreatedShareCard,
} from "@/components/onboarding/organizer-step-widgets";
import { redactCardPanStrings } from "@/lib/consensus-math";
import {
  applyUserStepReply,
  buildStepPromptText,
  extractTripSignals,
  formatOrganizerDateConfirmation,
  getSelectedDaysFromWindows,
  INTAKE_STEP_ORDER,
  isPostReadyFallbackNote,
  normalizeVibeTags,
  toggleOrganizerDay,
  toggleOrganizerWindow,
  type AgentTurn,
  type IntakeStep,
  type OrganizerDraft,
} from "@/lib/organizer-agent";
import { isStepHelpHint } from "@/lib/organizer-chat-tools";
import type { DestinationCandidate } from "@/lib/types";
import { useFacieAuth } from "@/lib/auth-state";
import { useFacieStore } from "@/lib/store";
import { createDraftTripRoom } from "@/lib/trip-factory";
import { copyToClipboard } from "@/lib/clipboard";
import { buildShortInviteUrl } from "@/lib/short-code";

const STEP_PLACEHOLDERS: Record<IntakeStep, string> = {
  where: "Or tell Facie to adjust (e.g. 'Add Porto')...",
  when: "Or tell Facie your dates (e.g. 'Move to Nov')...",
  who: "Or tell Facie to adjust (e.g. '6 friends, relaxed')...",
  budget: "Or tell Facie a cap (e.g. 'Under €1,200')...",
  auth: "Verify your email with the 6-digit code above to create the room...",
  ready: "Or tell Facie to tweak your live room (e.g. 'Add Lisbon')...",
};

function WhereStepPanel({
  isCurrent,
  draft,
  excludedDestIds,
  onSetDestinationApproved,
  onUpdateDraft,
  onConfirmStep,
  onSkipToInvite,
}: {
  isCurrent: boolean;
  draft: OrganizerDraft;
  excludedDestIds: string[];
  onSetDestinationApproved: (id: string, approved: boolean) => void;
  onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) => void;
  onConfirmStep: (step: IntakeStep, summaryLabel: string) => void;
  onSkipToInvite: () => void;
}) {
  const approved = draft.destinations.filter((d) => !excludedDestIds.includes(d.id));

  return (
    <div className="space-y-3.5">
      <DestinationCardGrid
        mode="organizer"
        disabled={!isCurrent}
        destinations={draft.destinations}
        allowWriteIns={draft.allowWriteIns}
        excludedIds={excludedDestIds}
        onToggleWriteIns={(val) => onUpdateDraft((d) => ({ ...d, allowWriteIns: val }))}
        onSetDestinationApproved={onSetDestinationApproved}
        onAddDestination={(name) =>
          onUpdateDraft((d) => ({
            ...d,
            destinations: [
              ...d.destinations,
              {
                id: `dest_${Date.now()}`,
                name,
                subRegion: "Organizer pick",
                highlightIcon: "sunny",
                highlightText: "Added during setup",
                summaryLine: "Custom destination candidate for group voting.",
                estimatedCostPerPerson: d.budgetMax,
                fitLabel: "Custom",
                votes: 0,
                aiSuggested: false,
              },
            ],
          }))
        }
      />
      {isCurrent && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={approved.length === 0}
            onClick={onSkipToInvite}
            className="text-xs font-semibold text-primary hover:underline disabled:opacity-45 cursor-pointer"
          >
            Skip to Invite Link (use AI defaults) →
          </button>
          <div className="flex items-center gap-3 ml-auto">
            {approved.length === 0 && (
              <span className="text-xs font-medium text-error">
                Include at least 1 destination to continue
              </span>
            )}
            <button
              type="button"
              disabled={approved.length === 0}
              onClick={() =>
                onConfirmStep(
                  "where",
                  `Confirmed destinations: ${approved.map((d) => d.name.split(",")[0]).join(", ")}`
                )
              }
              className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-on-secondary-container hover:shadow transition-all disabled:opacity-45 cursor-pointer"
            >
              <span>Confirm destinations ({approved.length})</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AgentStepWidget({
  step,
  isCurrent,
  draft,
  copied,
  messageCopied,
  excludedDestIds,
  onSetDestinationApproved,
  onUpdateDraft,
  onConfirmStep,
  onSkipToInvite,
  onAuthVerified,
  onCopyInvite,
  onCopyMessage,
  onSyncRoom,
}: {
  step: IntakeStep;
  isCurrent: boolean;
  draft: OrganizerDraft;
  copied: boolean;
  messageCopied: boolean;
  excludedDestIds: string[];
  onSetDestinationApproved: (id: string, approved: boolean) => void;
  onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) => void;
  onConfirmStep: (step: IntakeStep, summaryLabel: string) => void;
  onSkipToInvite: () => void;
  onAuthVerified: (email: string) => void;
  onCopyInvite: () => void;
  onCopyMessage: () => void;
  onSyncRoom: () => void;
}) {
  if (step === "where") {
    return (
      <WhereStepPanel
        isCurrent={isCurrent}
        draft={draft}
        excludedDestIds={excludedDestIds}
        onSetDestinationApproved={onSetDestinationApproved}
        onUpdateDraft={onUpdateDraft}
        onConfirmStep={onConfirmStep}
        onSkipToInvite={onSkipToInvite}
      />
    );
  }

  if (step === "when") {
    const approvedRegions = new Set(
      draft.destinations
        .filter((d) => !excludedDestIds.includes(d.id))
        .map((d) => d.subRegion.trim().toLowerCase())
        .filter(Boolean)
    );
    return (
      <div className="space-y-3">
        <CalendarWindowPicker
          mode="organizer"
          showTimezone={approvedRegions.size <= 1}
          windows={draft.windows}
          selectedDays={draft.selectedDays}
          disabled={!isCurrent}
          onToggleDay={(day) => onUpdateDraft((d) => toggleOrganizerDay(d, day))}
          onToggleWindow={(winId) => onUpdateDraft((d) => toggleOrganizerWindow(d, winId))}
        />
        {isCurrent && (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                const label = formatOrganizerDateConfirmation(draft.windows, draft.selectedDays);
                onConfirmStep("when", `Dates look good: ${label}`);
              }}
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

  if (step === "who") {
    const promptSignals = extractTripSignals(draft.initialPrompt);
    return (
      <GroupCrewWidget
        groupSize={draft.groupSize}
        vibeTags={draft.vibeTags}
        preFilledFromPrompt={
          promptSignals.groupSize !== undefined && promptSignals.groupSize === draft.groupSize
        }
        disabled={!isCurrent}
        onChangeSize={(groupSize) => onUpdateDraft((d) => ({ ...d, groupSize }))}
        onToggleVibe={(tag) =>
          onUpdateDraft((d) => ({
            ...d,
            vibeTags: d.vibeTags.includes(tag)
              ? d.vibeTags.filter((t) => t !== tag)
              : [...d.vibeTags, tag],
          }))
        }
        onConfirm={() =>
          onConfirmStep(
            "who",
            `${draft.groupSize} travelers · ${draft.vibeTags.join(", ") || "Flexible vibe"}`
          )
        }
      />
    );
  }

  if (step === "budget") {
    return (
      <BudgetRuleWidget
        budgetMin={draft.budgetMin}
        budgetMax={draft.budgetMax}
        disabled={!isCurrent}
        onChangeMax={(max) =>
          onUpdateDraft((d) => ({
            ...d,
            budgetMax: max,
            budgetMin: Math.min(max, Math.max(150, Math.round((max * 0.78) / 50) * 50)),
          }))
        }
        onCreateRoom={() =>
          onConfirmStep(
            "budget",
            `Group budget cap ≤ €${draft.budgetMax.toLocaleString("en-US")}/pp — create room!`
          )
        }
      />
    );
  }

  if (step === "auth") {
    return isCurrent ? (
      <EmailOtpForm
        variant="inline"
        submitLabel="Verify & Create Trip Room"
        onAuthenticated={onAuthVerified}
      />
    ) : (
      <p className="text-xs font-semibold text-secondary">Email verified via 6-digit OTP.</p>
    );
  }

  return (
    <RoomCreatedShareCard
      draft={draft}
      copied={copied}
      messageCopied={messageCopied}
      onCopyInvite={onCopyInvite}
      onCopyMessage={onCopyMessage}
      onOpenWorkspace={onSyncRoom}
    />
  );
}

async function fetchGatewaySetup(
  prompt: string,
  currency: string,
  signal: AbortSignal
): Promise<OrganizerDraft> {
  const res = await fetch("/api/agent/setup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
    signal,
  });
  const data = (await res.json().catch(() => null)) as
    | {
      error?: string;
      title?: string;
      slug?: string;
      windows?: OrganizerDraft["windows"];
      destinations?: OrganizerDraft["destinations"];
      groupSize?: number;
      vibeTags?: string[];
      budgetRange?: { min?: number; max?: number; currency?: string };
    }
    | null;

  if (!res.ok || !data || !Array.isArray(data.destinations) || !Array.isArray(data.windows)) {
    throw new Error(
      data?.error || "Facie AI could not plan your trip right now. Please try again."
    );
  }

  return {
    initialPrompt: prompt,
    title: data.title || "Group Trip",
    slug: data.slug || `facie-trip-${Math.floor(100 + Math.random() * 900)}`,
    windows: data.windows,
    selectedDays: getSelectedDaysFromWindows(data.windows),
    destinations: data.destinations,
    allowWriteIns: true,
    groupSize: typeof data.groupSize === "number" ? data.groupSize : 5,
    vibeTags: (() => {
      const normalized = Array.isArray(data.vibeTags) ? normalizeVibeTags(data.vibeTags) : [];
      return normalized.length > 0 ? normalized : ["Beach & Coastal", "Food & Wine"];
    })(),
    budgetMin: data.budgetRange?.min ?? 950,
    budgetMax: data.budgetRange?.max ?? 1300,
    currency: data.budgetRange?.currency || currency,
  };
}

function buildOrganizerReplyTurns(
  activeStep: IntakeStep,
  nextStep: IntakeStep,
  sanitized: string,
  agentNote: string | undefined,
  nextDraft: OrganizerDraft,
  now: number
): AgentTurn[] {
  const userTurn: AgentTurn = { id: `u_${now}`, role: "user", text: sanitized };
  if (activeStep === "ready") {
    return [
      userTurn,
      {
        id: `a_ref_${now + 1}`,
        role: "agent",
        text: agentNote || `Synced updates to ${buildShortInviteUrl(nextDraft.slug).replace(/^https?:\/\//, "")}.`,
        turnLabel: "Live Sync",
      },
    ];
  }
  if (activeStep === nextStep && agentNote) {
    return [
      userTurn,
      {
        id: `a_adj_${now + 1}`,
        role: "agent",
        text: agentNote,
        turnLabel: "Updated",
        stepWidget: activeStep,
      },
    ];
  }
  const promptInfo = buildStepPromptText(nextStep, nextDraft);
  return [
    userTurn,
    {
      id: `a_${nextStep}_${now + 1}`,
      role: "agent",
      text: promptInfo.text,
      turnLabel: promptInfo.turnLabel,
      stepWidget: nextStep,
    },
  ];
}

function buildAuthVerifiedOrganizerTurns(
  verifiedEmail: string,
  draft: OrganizerDraft,
  now: number
): AgentTurn[] {
  const promptInfo = buildStepPromptText("ready", draft);
  return [
    { id: `u_auth_${now}`, role: "user", text: `Verified email (${verifiedEmail})` },
    {
      id: `a_ready_${now + 1}`,
      role: "agent",
      text: promptInfo.text,
      turnLabel: promptInfo.turnLabel,
      stepWidget: "ready",
    },
  ];
}

function buildFirstWhereTurns(userTurn: AgentTurn, nextDraft: OrganizerDraft): AgentTurn[] {
  const firstPrompt = buildStepPromptText("where", nextDraft);
  return [
    userTurn,
    {
      id: `a_where_${Date.now()}`,
      role: "agent",
      text: firstPrompt.text,
      turnLabel: firstPrompt.turnLabel,
      stepWidget: "where",
    },
  ];
}

function buildRoomFromOrganizerDraft(
  targetDraft: OrganizerDraft,
  organizer: Parameters<typeof createDraftTripRoom>[0]["organizer"]
) {
  return createDraftTripRoom({
    slug: targetDraft.slug,
    title: targetDraft.title,
    prompt: redactCardPanStrings(targetDraft.initialPrompt),
    organizer,
    windows: targetDraft.windows,
    destinations: targetDraft.destinations,
    allowDestinationWriteIns: targetDraft.allowWriteIns,
    expectedGroupSize: targetDraft.groupSize,
    budgetMin: targetDraft.budgetMin,
    budgetMax: targetDraft.budgetMax,
    currency: targetDraft.currency,
  });
}

function buildOrganizerSummaryPills(
  draft: OrganizerDraft | null,
  activeIdx: number,
  excludedDestIds: string[]
): Array<{ step: IntakeStep; label: string }> {
  if (!draft) return [];
  const pills: Array<{ step: IntakeStep; label: string }> = [];
  if (activeIdx > 0) {
    const names = draft.destinations
      .filter((d) => !excludedDestIds.includes(d.id))
      .map((d) => d.name.split(",")[0])
      .slice(0, 3)
      .join(", ");
    pills.push({ step: "where", label: `Where: ${names}` });
  }
  if (activeIdx > 1) {
    pills.push({
      step: "when",
      label: `When: ${formatOrganizerDateConfirmation(draft.windows, draft.selectedDays)}`,
    });
  }
  if (activeIdx > 2) {
    pills.push({ step: "who", label: `Who: ${draft.groupSize} travelers` });
  }
  if (activeIdx > 3) {
    pills.push({
      step: "budget",
      label: `Budget: ≤ €${draft.budgetMax.toLocaleString("en-US")}/pp`,
    });
  }
  return pills;
}

function CompletedStepsBar({
  pills,
  onSelectStep,
}: {
  pills: Array<{ step: IntakeStep; label: string }>;
  onSelectStep: (step: IntakeStep) => void;
}) {
  if (pills.length === 0) return null;
  return (
    <div className="px-5 sm:px-7 pt-3.5 pb-2 border-b border-outline-variant/40 bg-surface-container-low/35 flex flex-wrap items-center gap-2">
      {pills.map((pill) => (
        <button
          key={pill.step}
          type="button"
          onClick={() => onSelectStep(pill.step)}
          title={`Edit ${pill.step}`}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container/60 hover:bg-secondary-container text-on-secondary-container text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
          <span className="max-w-[220px] truncate">{pill.label}</span>
        </button>
      ))}
    </div>
  );
}

function ActiveStepPanel({
  draft,
  activeStepPrompt,
  lastRefinementNote,
  currentStep,
  turns,
  copied,
  messageCopied,
  excludedDestIds,
  onSetDestinationApproved,
  onUpdateDraft,
  onConfirmStep,
  onSkipToInvite,
  onAuthVerified,
  onCopyInvite,
  onCopyMessage,
  onSyncRoom,
}: {
  draft: OrganizerDraft | null;
  activeStepPrompt: { turnLabel: string; text: string } | null;
  lastRefinementNote?: string;
  currentStep: IntakeStep;
  turns: AgentTurn[];
  copied: boolean;
  messageCopied: boolean;
  excludedDestIds: string[];
  onSetDestinationApproved: (id: string, ok: boolean) => void;
  onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) => void;
  onConfirmStep: (step: IntakeStep, summary: string) => void;
  onSkipToInvite: () => void;
  onAuthVerified: (email: string) => void;
  onCopyInvite: () => void;
  onCopyMessage: () => void;
  onSyncRoom: () => void;
}) {
  if (draft && activeStepPrompt) {
    return (
      <CopilotTurnCard
        turnLabel={activeStepPrompt.turnLabel}
        highlight={currentStep === "ready"}
      >
        <p className="text-sm text-on-surface mb-3 leading-relaxed">
          {(lastRefinementNote || activeStepPrompt.text).replace(/\*\*/g, "")}
        </p>
        <AgentStepWidget
          step={currentStep}
          isCurrent
          draft={draft}
          copied={copied}
          messageCopied={messageCopied}
          excludedDestIds={excludedDestIds}
          onSetDestinationApproved={onSetDestinationApproved}
          onUpdateDraft={onUpdateDraft}
          onConfirmStep={onConfirmStep}
          onSkipToInvite={onSkipToInvite}
          onAuthVerified={onAuthVerified}
          onCopyInvite={onCopyInvite}
          onCopyMessage={onCopyMessage}
          onSyncRoom={onSyncRoom}
        />
      </CopilotTurnCard>
    );
  }
  return (
    <>
      {turns.map((turn) =>
        turn.role === "user" ? (
          <UserTurnBubble key={turn.id} label="You (Organizer)" content={turn.text} />
        ) : null
      )}
    </>
  );
}

function buildSkipToInviteTurns(
  nextStep: IntakeStep,
  nextDraft: OrganizerDraft,
  now: number
): AgentTurn[] {
  const promptInfo = buildStepPromptText(nextStep, nextDraft);
  return [
    { id: `u_skip_${now}`, role: "user", text: "Using AI defaults — skip to invite link" },
    {
      id: `a_${nextStep}_${now + 1}`,
      role: "agent",
      text: promptInfo.text,
      turnLabel: promptInfo.turnLabel,
      stepWidget: nextStep,
    },
  ];
}

function buildSharePreviewMessage(draft: OrganizerDraft): string {
  const displayInvite = buildShortInviteUrl(draft.slug).replace(/^https?:\/\//, "");
  return `Vote on our ${draft.title} trip in 60s — budgets stay private: ${displayInvite}`;
}

function findLastRefinementNote(currentStep: IntakeStep, turns: AgentTurn[]): string | undefined {
  const latestAgent = [...turns].reverse().find((t) => t.role === "agent");
  if (!latestAgent) return undefined;
  if (currentStep === "ready" && latestAgent.turnLabel === "Live Sync") {
    return latestAgent.text;
  }
  if (latestAgent.stepWidget === currentStep && latestAgent.turnLabel === "Updated") {
    return latestAgent.text;
  }
  return undefined;
}

function InlineChatReplyStrip({
  reply,
  onDismiss,
  onAddSuggestion,
}: {
  reply: InlineReplyState;
  onDismiss: () => void;
  onAddSuggestion?: (dest: DestinationCandidate) => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-5 sm:mx-6 mt-3 rounded-xl bg-surface-container-low/80 border border-outline-variant/70 px-3.5 py-2.5 flex items-start justify-between gap-3"
    >
      <div className="min-w-0 flex flex-col gap-1.5 text-xs">
        <div className="text-on-surface-variant truncate">
          <span className="font-semibold text-on-surface">You:</span> {reply.userText}
        </div>
        {reply.loading ? (
          <TravelLoadingGif label={reply.agentText} size="sm" announce={false} />
        ) : (
          <div className="flex items-start gap-1.5 text-on-surface leading-snug">
            <Sparkles className="w-3.5 h-3.5 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
            <span>{reply.agentText}</span>
          </div>
        )}
        {reply.suggestions && reply.suggestions.length > 0 && onAddSuggestion && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 pl-5">
            {reply.suggestions.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => onAddSuggestion(dest)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-secondary/35 text-[11px] font-semibold text-secondary hover:bg-secondary hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add {dest.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss reply"
        className="p-1 rounded-md text-on-surface-variant hover:text-on-surface hover:bg-surface-container shrink-0 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

interface InlineReplyState {
  step: IntakeStep;
  userText: string;
  agentText: string;
  loading?: boolean;
  suggestions?: DestinationCandidate[];
}

async function fetchSetupChatReply(
  step: IntakeStep,
  message: string,
  draft: OrganizerDraft,
  signal: AbortSignal
): Promise<{ reply: string; suggestedDestinations: DestinationCandidate[] }> {
  const res = await fetch("/api/agent/setup/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      step,
      message,
      draft: {
        title: draft.title,
        destinations: draft.destinations.map((d) => ({
          name: d.name,
          subRegion: d.subRegion,
          estimatedCostPerPerson: d.estimatedCostPerPerson,
        })),
        windows: draft.windows.map((w) => ({
          label: w.label,
          start: w.start,
          end: w.end,
          locked: w.locked,
        })),
        groupSize: draft.groupSize,
        vibeTags: draft.vibeTags,
        budgetMax: draft.budgetMax,
        currency: draft.currency,
      },
    }),
    signal,
  });
  const data = (await res.json().catch(() => null)) as {
    reply?: string;
    suggestedDestinations?: DestinationCandidate[];
    error?: string;
  } | null;
  if (!res.ok || !data?.reply) {
    throw new Error(data?.error || "Facie AI could not answer right now. Please try again.");
  }
  return {
    reply: data.reply,
    suggestedDestinations: Array.isArray(data.suggestedDestinations)
      ? data.suggestedDestinations
      : [],
  };
}

function shouldAskSetupLlm(step: IntakeStep, fromControl: boolean, agentNote?: string): boolean {
  if (fromControl) return false;
  if (step === "ready") return isPostReadyFallbackNote(agentNote);
  return isStepHelpHint(agentNote);
}

function appendUniqueDestination(draft: OrganizerDraft, dest: DestinationCandidate): OrganizerDraft {
  const exists = draft.destinations.some(
    (d) => d.name.trim().toLowerCase() === dest.name.trim().toLowerCase()
  );
  if (exists) return draft;
  return { ...draft, destinations: [...draft.destinations, dest] };
}

function runSetupLlmRequest(params: {
  step: IntakeStep;
  sanitized: string;
  draft: OrganizerDraft;
  fallbackNote?: string;
  chatAbortRef: React.MutableRefObject<AbortController | null>;
  setInlineReply: React.Dispatch<React.SetStateAction<InlineReplyState | null>>;
  setTurns: React.Dispatch<React.SetStateAction<AgentTurn[]>>;
}) {
  const { step, sanitized, draft, fallbackNote, chatAbortRef, setInlineReply, setTurns } = params;
  chatAbortRef.current?.abort();
  const controller = new AbortController();
  chatAbortRef.current = controller;
  setInlineReply({ step, userText: sanitized, agentText: "Facie is thinking...", loading: true });
  void fetchSetupChatReply(step, sanitized, draft, controller.signal)
    .then(({ reply, suggestedDestinations }) => {
      if (controller.signal.aborted) return;
      setInlineReply({ step, userText: sanitized, agentText: reply, suggestions: suggestedDestinations });
      setTurns((prev) => [
        ...prev,
        { id: `u_llm_${Date.now()}`, role: "user", text: sanitized },
        { id: `a_llm_${Date.now() + 1}`, role: "agent", text: reply, turnLabel: "Updated", stepWidget: step },
      ]);
    })
    .catch((err) => {
      if (controller.signal.aborted) return;
      const fallback = err instanceof Error ? err.message : fallbackNote || "Please try again.";
      setInlineReply({ step, userText: sanitized, agentText: fallback });
    });
}

function resolveDialogContainerClass(started: boolean): string {
  return `w-full mx-auto bg-surface-container-lowest/95 backdrop-blur-sm rounded-3xl ring-1 ring-border-stone/60 shadow-[0_24px_64px_-24px_rgba(22,29,29,0.14)] overflow-hidden flex flex-col transition-all duration-300 ${
    started ? "max-w-4xl" : "max-w-2xl"
  }`;
}

async function copyWithFlash(text: string, setFlag: (v: boolean) => void) {
  if (!(await copyToClipboard(text))) return;
  setFlag(true);
  window.setTimeout(() => setFlag(false), 2000);
}

function makeInlineReply(
  fromControl: boolean,
  step: IntakeStep,
  userText: string,
  agentNote?: string
): InlineReplyState | null {
  if (fromControl) return null;
  return {
    step,
    userText,
    agentText: agentNote || `Updated your ${step} settings — click Confirm when ready.`,
  };
}

function toggleExcludedId(prev: string[], id: string, ok: boolean): string[] {
  return ok ? prev.filter((x) => x !== id) : prev.includes(id) ? prev : [...prev, id];
}

function resolveApprovedBaseDraft(
  draft: OrganizerDraft,
  activeStep: IntakeStep,
  excludedDestIds: string[]
): { baseDraft: OrganizerDraft; emptyWhere: boolean } {
  if (activeStep !== "where" || excludedDestIds.length === 0) {
    return { baseDraft: draft, emptyWhere: false };
  }
  const approved = draft.destinations.filter((d) => !excludedDestIds.includes(d.id));
  if (approved.length === 0) return { baseDraft: draft, emptyWhere: true };
  return {
    baseDraft: approved.length !== draft.destinations.length ? { ...draft, destinations: approved } : draft,
    emptyWhere: false,
  };
}

function removeSuggestedChip(prev: InlineReplyState | null, destId: string): InlineReplyState | null {
  return prev ? { ...prev, suggestions: prev.suggestions?.filter((s) => s.id !== destId) } : null;
}

function buildOrganizerDialogBodyProps(params: {
  draft: OrganizerDraft | null;
  currentStep: IntakeStep;
  turns: AgentTurn[];
  copied: boolean;
  messageCopied: boolean;
  excludedDestIds: string[];
  setExcludedDestIds: React.Dispatch<React.SetStateAction<string[]>>;
  setDraft: React.Dispatch<React.SetStateAction<OrganizerDraft | null>>;
  persistRoom: (d: OrganizerDraft) => void;
  advanceStep: (msg: string, step?: IntakeStep, fromControl?: boolean) => void;
  handleSkipToInvite: () => void;
  handleAuthVerified: (email: string) => void;
  handleCopyInvite: () => void;
  handleCopyMessage: () => void;
}) {
  const {
    draft,
    currentStep,
    turns,
    copied,
    messageCopied,
    excludedDestIds,
    setExcludedDestIds,
    setDraft,
    persistRoom,
    advanceStep,
    handleSkipToInvite,
    handleAuthVerified,
    handleCopyInvite,
    handleCopyMessage,
  } = params;
  return {
    draft,
    activeStepPrompt: draft ? buildStepPromptText(currentStep, draft) : null,
    lastRefinementNote: findLastRefinementNote(currentStep, turns),
    currentStep,
    turns,
    copied,
    messageCopied,
    excludedDestIds,
    onSetDestinationApproved: (id: string, ok: boolean) =>
      setExcludedDestIds((prev) => toggleExcludedId(prev, id, ok)),
    onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) =>
      setDraft((prev) => {
        if (!prev) return prev;
        const updated = updater(prev);
        if (currentStep === "ready") persistRoom(updated);
        return updated;
      }),
    onConfirmStep: (step: IntakeStep, summary: string) => advanceStep(summary, step, true),
    onSkipToInvite: handleSkipToInvite,
    onAuthVerified: handleAuthVerified,
    onCopyInvite: handleCopyInvite,
    onCopyMessage: () => void handleCopyMessage(),
    onSyncRoom: () => draft && persistRoom(draft),
  };
}

export function OrganizerChatDialog({
  started,
  onStartedChange,
}: {
  started: boolean;
  onStartedChange: (active: boolean) => void;
}) {
  const { createRoomFromOrganizerSetup, currentUser } = useFacieStore();
  const { isAuthenticated, userEmail } = useFacieAuth();
  const scrollBottomRef = useRef<HTMLDivElement>(null);
  const sessionIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const pendingAuthEmailRef = useRef<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<OrganizerDraft | null>(null);
  const [currentStep, setCurrentStep] = useState<IntakeStep>("where");
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [copied, setCopied] = useState(false);
  const [messageCopied, setMessageCopied] = useState(false);
  const [excludedDestIds, setExcludedDestIds] = useState<string[]>([]);
  const [inlineReply, setInlineReply] = useState<InlineReplyState | null>(null);

  useEffect(() => {
    if (started && turns.length === 2) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [turns.length, started]);

  useEffect(() => () => {
    abortRef.current?.abort();
    chatAbortRef.current?.abort();
  }, []);

  const persistRoom = (targetDraft: OrganizerDraft) =>
    createRoomFromOrganizerSetup(buildRoomFromOrganizerDraft(targetDraft, currentUser));

  const startConversation = async (openingText: string) => {
    const sanitized = redactCardPanStrings(openingText.trim());
    if (!sanitized) {
      setError("Tell Facie a quick sentence about your trip to begin.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const mySession = ++sessionIdRef.current;

    setError(null);
    setLoading(true);
    setInput("");
    onStartedChange(true);

    const userTurn: AgentTurn = { id: `u_${Date.now()}`, role: "user", text: sanitized };
    setTurns([userTurn]);

    try {
      const nextDraft = await fetchGatewaySetup(
        sanitized,
        currentUser.defaultCurrency,
        controller.signal
      );

      if (sessionIdRef.current !== mySession) return;
      setExcludedDestIds([]);
      setDraft(nextDraft);
      setCurrentStep("where");
      setTurns(buildFirstWhereTurns(userTurn, nextDraft));
    } catch (err) {
      if (sessionIdRef.current !== mySession || controller.signal.aborted) return;
      setTurns([]);
      setInput(sanitized);
      onStartedChange(false);
      setError(
        err instanceof Error
          ? err.message
          : "Facie AI could not generate your trip right now. Please try again."
      );
    } finally {
      if (sessionIdRef.current === mySession) setLoading(false);
    }
  };

  const advanceStep = (rawMessage: string, explicitStep?: IntakeStep, fromControl = false) => {
    if (!draft) return;
    const sanitized = redactCardPanStrings(rawMessage.trim());
    if (!sanitized) return;

    const activeStep = explicitStep ?? currentStep;
    if (activeStep === "auth") return;
    const { baseDraft, emptyWhere } = resolveApprovedBaseDraft(draft, activeStep, excludedDestIds);
    if (fromControl && emptyWhere) {
      setError("Approve at least 1 destination before continuing.");
      return;
    }
    setError(null);
    const stepDraft = fromControl ? baseDraft : draft;
    const { nextDraft, nextStep, agentNote } = applyUserStepReply(
      stepDraft,
      activeStep,
      sanitized,
      Date.now(),
      { fromControl, isAuthenticated }
    );
    if (activeStep === "where" && nextStep !== "where") setExcludedDestIds([]);

    setDraft(nextDraft);
    setCurrentStep(nextStep);
    if (shouldAskSetupLlm(activeStep, fromControl, agentNote)) {
      runSetupLlmRequest({ step: activeStep, sanitized, draft: baseDraft, fallbackNote: agentNote, chatAbortRef, setInlineReply, setTurns });
      return;
    }
    chatAbortRef.current?.abort();
    setInlineReply(makeInlineReply(fromControl, activeStep, sanitized, agentNote));
    if (activeStep === "ready" || nextStep === "ready") persistRoom(nextDraft);
    const newTurns = buildOrganizerReplyTurns(activeStep, nextStep, sanitized, agentNote, nextDraft, Date.now());
    setTurns((prev) => [...prev, ...newTurns]);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    if (!started) {
      void startConversation(trimmed);
    } else {
      setInput("");
      advanceStep(trimmed);
    }
  };

  const handleReset = () => {
    abortRef.current?.abort();
    chatAbortRef.current?.abort();
    sessionIdRef.current += 1;
    setLoading(false);
    setTurns([]);
    setDraft(null);
    setExcludedDestIds([]);
    setInlineReply(null);
    setCurrentStep("where");
    setInput("");
    setError(null);
    onStartedChange(false);
  };

  const handleCopyInvite = () => {
    if (draft) void copyWithFlash(buildShortInviteUrl(draft.slug), setCopied);
  };
  const handleCopyMessage = () => {
    if (draft) void copyWithFlash(buildSharePreviewMessage(draft), setMessageCopied);
  };

  const handleSkipToInvite = () => {
    if (!draft) return;
    const approvedDests = draft.destinations.filter((d) => !excludedDestIds.includes(d.id));
    const nextDraft = approvedDests.length > 0 ? { ...draft, destinations: approvedDests } : draft;
    const nextStep: IntakeStep = isAuthenticated ? "ready" : "auth";
    setExcludedDestIds([]);
    setInlineReply(null);
    setDraft(nextDraft);
    if (nextStep === "ready") persistRoom(nextDraft);
    setCurrentStep(nextStep);
    setTurns((prev) => [...prev, ...buildSkipToInviteTurns(nextStep, nextDraft, Date.now())]);
  };

  const handleAuthVerified = (verifiedEmail: string) => {
    pendingAuthEmailRef.current = verifiedEmail;
  };

  useEffect(() => {
    if (!isAuthenticated || currentStep !== "auth" || !draft) return;
    const verifiedEmail = pendingAuthEmailRef.current || userEmail || "verified account";
    pendingAuthEmailRef.current = null;
    persistRoom(draft);
    setCurrentStep("ready");
    setTurns((prev) => [...prev, ...buildAuthVerifiedOrganizerTurns(verifiedEmail, draft, Date.now())]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentStep, userEmail]);

  const activeIdx = currentStep === "auth" ? 3 : INTAKE_STEP_ORDER.indexOf(currentStep);
  const summaryPills = buildOrganizerSummaryPills(draft, activeIdx, excludedDestIds);

  const handleAddSuggestion = (dest: DestinationCandidate) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const updated = appendUniqueDestination(prev, dest);
      if (currentStep === "ready") persistRoom(updated);
      return updated;
    });
    setInlineReply((prev) => removeSuggestedChip(prev, dest.id));
  };

  const handleDismissReply = () => {
    chatAbortRef.current?.abort();
    setInlineReply(null);
  };

  const activePanelProps = buildOrganizerDialogBodyProps({
    draft, currentStep, turns, copied, messageCopied, excludedDestIds,
    setExcludedDestIds, setDraft, persistRoom, advanceStep,
    handleSkipToInvite, handleAuthVerified, handleCopyInvite, handleCopyMessage,
  });

  const handleSelectStep = (step: IntakeStep) => {
    chatAbortRef.current?.abort();
    setInlineReply(null);
    setCurrentStep(step);
  };

  return (
    <div className={resolveDialogContainerClass(started)}>
      {started && <DialogProgressHeader activeIdx={activeIdx} onReset={handleReset} />}
      {started && currentStep !== "ready" && <CompletedStepsBar pills={summaryPills} onSelectStep={handleSelectStep} />}
      {started && (
        <div className="p-5 sm:p-7 flex flex-col gap-4">
          <ActiveStepPanel {...activePanelProps} />
          {loading && (
            <div className="px-1">
              <TravelLoadingGif label="Facie Agent is preparing your next step..." size="md" />
            </div>
          )}
          <div ref={scrollBottomRef} />
        </div>
      )}
      {currentStep !== "auth" && inlineReply && inlineReply.step === currentStep && (
        <InlineChatReplyStrip
          reply={inlineReply}
          onDismiss={handleDismissReply}
          onAddSuggestion={handleAddSuggestion}
        />
      )}
      {currentStep !== "auth" && (
        <DialogComposerForm started={started} input={input} loading={loading} error={error} placeholder={STEP_PLACEHOLDERS[currentStep]} onInputChange={setInput} onSubmit={handleSubmit} onStartChip={(chip) => void startConversation(chip)} />
      )}
    </div>
  );
}
