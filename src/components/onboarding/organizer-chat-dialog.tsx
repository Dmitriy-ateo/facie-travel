"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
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
  formatOrganizerDateConfirmation,
  getSelectedDaysFromWindows,
  INTAKE_STEP_ORDER,
  toggleOrganizerDay,
  toggleOrganizerWindow,
  type AgentTurn,
  type IntakeStep,
  type OrganizerDraft,
} from "@/lib/organizer-agent";
import { useFacieAuth } from "@/lib/auth-state";
import { useFacieStore } from "@/lib/store";
import { createDraftTripRoom } from "@/lib/trip-factory";
import { copyToClipboard } from "@/lib/clipboard";

const STEP_PLACEHOLDERS: Record<IntakeStep, string> = {
  where: "Type a destination (e.g. 'Add Porto') or say 'Looks good' to continue...",
  when: "Share preferred dates/month or tap 'Confirm dates' above...",
  who: "e.g. '6 friends, relaxed pace & great food'...",
  budget: "e.g. 'Under €1,200 per person' or click Create Trip Room...",
  auth: "Verify your email with the 6-digit code above to create the room...",
  ready: "Refine your room anytime... e.g. 'Add Lisbon' or 'Set budget to €1,100'...",
};

function WhereStepPanel({
  isCurrent,
  draft,
  excludedDestIds,
  onSetDestinationApproved,
  onUpdateDraft,
  onConfirmStep,
}: {
  isCurrent: boolean;
  draft: OrganizerDraft;
  excludedDestIds: string[];
  onSetDestinationApproved: (id: string, approved: boolean) => void;
  onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) => void;
  onConfirmStep: (step: IntakeStep, summaryLabel: string) => void;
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
        <div className="flex items-center justify-end gap-3 pt-1">
          {approved.length === 0 && (
            <span className="text-xs font-medium text-error">
              Approve at least 1 destination to continue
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
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-on-secondary-container hover:shadow transition-all disabled:opacity-45"
          >
            <span>Confirm destinations ({approved.length})</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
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
  excludedDestIds,
  onSetDestinationApproved,
  onUpdateDraft,
  onConfirmStep,
  onAuthVerified,
  onCopyInvite,
  onSyncRoom,
}: {
  step: IntakeStep;
  isCurrent: boolean;
  draft: OrganizerDraft;
  copied: boolean;
  excludedDestIds: string[];
  onSetDestinationApproved: (id: string, approved: boolean) => void;
  onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) => void;
  onConfirmStep: (step: IntakeStep, summaryLabel: string) => void;
  onAuthVerified: (email: string) => void;
  onCopyInvite: () => void;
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
      />
    );
  }

  if (step === "when") {
    return (
      <div className="space-y-3">
        <CalendarWindowPicker
          mode="organizer"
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
    return (
      <GroupCrewWidget
        groupSize={draft.groupSize}
        vibeTags={draft.vibeTags}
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
            `Floor-Bound target €${draft.budgetMin.toLocaleString("en-US")}–€${draft.budgetMax.toLocaleString("en-US")}/pp — create room!`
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
      onCopyInvite={onCopyInvite}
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
    vibeTags:
      Array.isArray(data.vibeTags) && data.vibeTags.length > 0 ? data.vibeTags : ["Balanced Pace"],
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
        text: agentNote || `Synced updates to facie.to/join/${nextDraft.slug}.`,
        turnLabel: "Live Sync",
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

function toggleExcludedId(prev: string[], id: string, isApproved: boolean): string[] {
  if (isApproved) return prev.filter((x) => x !== id);
  return prev.includes(id) ? prev : [...prev, id];
}

function resolveWhereBaseDraft(
  draft: OrganizerDraft,
  activeStep: IntakeStep,
  excludedDestIds: string[]
): { baseDraft: OrganizerDraft; error?: string } {
  if (activeStep !== "where" || excludedDestIds.length === 0) return { baseDraft: draft };
  const approved = draft.destinations.filter((d) => !excludedDestIds.includes(d.id));
  if (approved.length === 0) {
    return { baseDraft: draft, error: "Approve at least 1 destination before continuing." };
  }
  return { baseDraft: { ...draft, destinations: approved } };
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
  const pendingAuthEmailRef = useRef<string | null>(null);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<OrganizerDraft | null>(null);
  const [currentStep, setCurrentStep] = useState<IntakeStep>("where");
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [copied, setCopied] = useState(false);
  const [excludedDestIds, setExcludedDestIds] = useState<string[]>([]);

  useEffect(() => {
    if (started) {
      scrollBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [turns, started]);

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
    const { baseDraft, error: whereErr } = resolveWhereBaseDraft(draft, activeStep, excludedDestIds);
    if (whereErr) {
      setError(whereErr);
      return;
    }
    setError(null);
    const { nextDraft, nextStep, agentNote } = applyUserStepReply(
      baseDraft,
      activeStep,
      sanitized,
      Date.now(),
      { fromControl, isAuthenticated }
    );
    if (activeStep === "where" && nextStep !== "where") setExcludedDestIds([]);

    setDraft(nextDraft);
    setCurrentStep(nextStep);
    if (activeStep === "ready" || nextStep === "ready") persistRoom(nextDraft);
    const newTurns = buildOrganizerReplyTurns(
      activeStep,
      nextStep,
      sanitized,
      agentNote,
      nextDraft,
      Date.now()
    );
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
    sessionIdRef.current += 1;
    setLoading(false);
    setTurns([]);
    setDraft(null);
    setExcludedDestIds([]);
    setCurrentStep("where");
    setInput("");
    setError(null);
    onStartedChange(false);
  };

  const handleCopyInvite = async () => {
    if (!draft) return;
    const ok = await copyToClipboard(`https://facie.to/join/${draft.slug}`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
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

  return (
    <div
      className={`w-full mx-auto bg-surface-container-lowest/95 backdrop-blur-sm rounded-3xl ring-1 ring-border-stone/60 shadow-[0_24px_64px_-24px_rgba(22,29,29,0.14)] overflow-hidden flex flex-col transition-all duration-300 ${
        started ? "max-w-4xl" : "max-w-2xl"
      }`}
    >
      {started && <DialogProgressHeader activeIdx={activeIdx} onReset={handleReset} />}

      {started && (
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 flex flex-col gap-6 sm:max-h-[calc(100dvh-13rem)]">
          {turns.map((turn) =>
            turn.role === "user" ? (
              <UserTurnBubble key={turn.id} label="You (Organizer)" content={turn.text} />
            ) : (
              <CopilotTurnCard
                key={turn.id}
                turnLabel={turn.turnLabel || "Facie Agent"}
                highlight={turn.stepWidget === "ready"}
              >
                <p className="text-sm text-on-surface mb-3 leading-relaxed">
                  {turn.text.replace(/\*\*/g, "")}
                </p>
                {turn.stepWidget && draft && (
                  <AgentStepWidget
                    step={turn.stepWidget}
                    isCurrent={turn.stepWidget === currentStep}
                    draft={draft}
                    copied={copied}
                    excludedDestIds={excludedDestIds}
                    onSetDestinationApproved={(id, isApproved) =>
                      setExcludedDestIds((prev) => toggleExcludedId(prev, id, isApproved))
                    }
                    onUpdateDraft={(updater) =>
                      setDraft((prev) => {
                        if (!prev) return prev;
                        const updated = updater(prev);
                        if (currentStep === "ready") persistRoom(updated);
                        return updated;
                      })
                    }
                    onConfirmStep={(step, summary) => advanceStep(summary, step, true)}
                    onAuthVerified={handleAuthVerified}
                    onCopyInvite={handleCopyInvite}
                    onSyncRoom={() => draft && persistRoom(draft)}
                  />
                )}
              </CopilotTurnCard>
            )
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-on-surface-variant px-2">
              <Sparkles className="w-4 h-4 text-primary animate-pulse" />
              <span>Facie Agent is preparing your next step...</span>
            </div>
          )}
          <div ref={scrollBottomRef} />
        </div>
      )}

      {currentStep !== "auth" && (
        <DialogComposerForm
          started={started}
          input={input}
          loading={loading}
          error={error}
          placeholder={STEP_PLACEHOLDERS[currentStep]}
          onInputChange={setInput}
          onSubmit={handleSubmit}
          onStartChip={(chip) => void startConversation(chip)}
        />
      )}
    </div>
  );
}
