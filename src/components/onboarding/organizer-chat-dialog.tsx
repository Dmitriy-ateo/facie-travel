"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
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
  createInitialDraft,
  INTAKE_STEP_ORDER,
  type AgentTurn,
  type IntakeStep,
  type OrganizerDraft,
} from "@/lib/organizer-agent";
import { useFacieStore } from "@/lib/store";
import { createDraftTripRoom } from "@/lib/trip-factory";
import { copyToClipboard } from "@/lib/clipboard";

const STEP_PLACEHOLDERS: Record<IntakeStep, string> = {
  where: "Type a destination (e.g. 'Add Porto') or say 'Looks good' to continue...",
  when: "Share preferred dates/month or tap 'Confirm dates' above...",
  who: "e.g. '6 friends, relaxed pace & great food'...",
  budget: "e.g. 'Under €1,200 per person' or click Create Trip Room...",
  ready: "Refine your room anytime... e.g. 'Add Lisbon' or 'Set budget to €1,100'...",
};

function AgentStepWidget({
  step,
  isCurrent,
  draft,
  copied,
  onUpdateDraft,
  onConfirmStep,
  onCopyInvite,
  onSyncRoom,
}: {
  step: IntakeStep;
  isCurrent: boolean;
  draft: OrganizerDraft;
  copied: boolean;
  onUpdateDraft: (updater: (d: OrganizerDraft) => OrganizerDraft) => void;
  onConfirmStep: (step: IntakeStep, summaryLabel: string) => void;
  onCopyInvite: () => void;
  onSyncRoom: () => void;
}) {
  if (step === "where") {
    return (
      <div className="space-y-3">
        <DestinationCardGrid
          mode="organizer"
          destinations={draft.destinations}
          allowWriteIns={draft.allowWriteIns}
          onToggleWriteIns={(val) => onUpdateDraft((d) => ({ ...d, allowWriteIns: val }))}
          onRemoveDestination={(id) =>
            onUpdateDraft((d) =>
              d.destinations.length <= 1
                ? d
                : { ...d, destinations: d.destinations.filter((x) => x.id !== id) }
            )
          }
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
                  summaryLine: "Custom candidate for group voting",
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
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                onConfirmStep(
                  "where",
                  `Confirmed destinations: ${draft.destinations.map((d) => d.name.split(",")[0]).join(", ")}`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors"
            >
              <span>Confirm destinations</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  if (step === "when") {
    return (
      <div className="space-y-3">
        <CalendarWindowPicker
          mode="organizer"
          windows={draft.windows}
          selectedDays={draft.selectedDays}
          onToggleDay={(day) =>
            onUpdateDraft((d) => ({
              ...d,
              selectedDays: d.selectedDays.includes(day)
                ? d.selectedDays.filter((x) => x !== day)
                : [...d.selectedDays, day].sort((a, b) => a - b),
            }))
          }
          onToggleWindow={(winId) =>
            onUpdateDraft((d) => ({
              ...d,
              windows: d.windows.map((w) => (w.id === winId ? { ...w, locked: !w.locked } : w)),
            }))
          }
        />
        {isCurrent && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const active = draft.windows.filter((w) => w.locked);
                const label = (active.length > 0 ? active : draft.windows)
                  .map((w) => w.label.replace(/^Window \d+:\s*/i, ""))
                  .join(" or ");
                onConfirmStep("when", `Dates look good: ${label}`);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors"
            >
              <span>Confirm dates</span>
              <ArrowRight className="w-3.5 h-3.5" />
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

  return (
    <RoomCreatedShareCard
      draft={draft}
      copied={copied}
      onCopyInvite={onCopyInvite}
      onOpenWorkspace={onSyncRoom}
    />
  );
}

async function mergeGatewaySetup(
  prompt: string,
  baseDraft: OrganizerDraft,
  signal: AbortSignal
): Promise<OrganizerDraft> {
  try {
    const res = await fetch("/api/agent/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
      signal,
    });
    if (!res.ok || res.headers.get("X-Facie-Setup-Source") !== "gateway") {
      return baseDraft;
    }
    const data = await res.json();
    return {
      ...baseDraft,
      title: data.title || baseDraft.title,
      slug: data.slug || baseDraft.slug,
      windows: Array.isArray(data.windows) ? data.windows : baseDraft.windows,
      destinations: Array.isArray(data.destinations) ? data.destinations : baseDraft.destinations,
      budgetMin: data.budgetRange?.min ?? baseDraft.budgetMin,
      budgetMax: data.budgetRange?.max ?? baseDraft.budgetMax,
    };
  } catch {
    return baseDraft;
  }
}

export function OrganizerChatDialog({
  started,
  onStartedChange,
}: {
  started: boolean;
  onStartedChange: (active: boolean) => void;
}) {
  const { createRoomFromOrganizerSetup, currentUser } = useFacieStore();
  const scrollBottomRef = useRef<HTMLDivElement>(null);
  const sessionIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<OrganizerDraft | null>(null);
  const [currentStep, setCurrentStep] = useState<IntakeStep>("where");
  const [turns, setTurns] = useState<AgentTurn[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (started) {
      scrollBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [turns, started]);

  const persistRoom = (targetDraft: OrganizerDraft) => {
    const room = createDraftTripRoom({
      slug: targetDraft.slug,
      title: targetDraft.title,
      prompt: redactCardPanStrings(targetDraft.initialPrompt),
      organizer: currentUser,
      windows: targetDraft.windows,
      destinations: targetDraft.destinations,
      allowDestinationWriteIns: targetDraft.allowWriteIns,
      expectedGroupSize: targetDraft.groupSize,
      budgetMin: targetDraft.budgetMin,
      budgetMax: targetDraft.budgetMax,
      currency: targetDraft.currency,
    });
    createRoomFromOrganizerSetup(room);
  };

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

    const baseDraft = createInitialDraft(sanitized, currentUser.defaultCurrency);
    const nextDraft = await mergeGatewaySetup(sanitized, baseDraft, controller.signal);

    if (sessionIdRef.current !== mySession) return;

    const firstPrompt = buildStepPromptText("where", nextDraft);
    setDraft(nextDraft);
    setCurrentStep("where");
    setTurns([
      userTurn,
      {
        id: `a_where_${Date.now()}`,
        role: "agent",
        text: firstPrompt.text,
        turnLabel: firstPrompt.turnLabel,
        stepWidget: "where",
      },
    ]);
    setLoading(false);
  };

  const advanceStep = (rawMessage: string, explicitStep?: IntakeStep, fromControl = false) => {
    if (!draft) return;
    const sanitized = redactCardPanStrings(rawMessage.trim());
    if (!sanitized) return;

    const activeStep = explicitStep ?? currentStep;
    const { nextDraft, nextStep, agentNote } = applyUserStepReply(
      draft,
      activeStep,
      sanitized,
      Date.now(),
      { fromControl }
    );

    setDraft(nextDraft);
    setCurrentStep(nextStep);

    const now = Date.now();
    const userTurn: AgentTurn = { id: `u_${now}`, role: "user", text: sanitized };

    if (activeStep === "ready") {
      persistRoom(nextDraft);
      setTurns((prev) => [
        ...prev,
        userTurn,
        {
          id: `a_ref_${now + 1}`,
          role: "agent",
          text: agentNote || `Synced updates to facie.to/join/${nextDraft.slug}.`,
          turnLabel: "Live Sync",
        },
      ]);
      return;
    }

    if (nextStep === "ready") persistRoom(nextDraft);

    const promptInfo = buildStepPromptText(nextStep, nextDraft);
    setTurns((prev) => [
      ...prev,
      userTurn,
      {
        id: `a_${nextStep}_${now + 1}`,
        role: "agent",
        text: promptInfo.text,
        turnLabel: promptInfo.turnLabel,
        stepWidget: nextStep,
      },
    ]);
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

  const activeIdx = INTAKE_STEP_ORDER.indexOf(currentStep);

  return (
    <div
      className={`w-full mx-auto bg-surface-container-lowest rounded-2xl border border-border-stone shadow-sm overflow-hidden flex flex-col transition-all duration-300 ${
        started ? "max-w-3xl flex-1 min-h-[64dvh]" : "max-w-2xl"
      }`}
    >
      {started && <DialogProgressHeader activeIdx={activeIdx} onReset={handleReset} />}

      {started && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-5">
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
                    onUpdateDraft={(updater) =>
                      setDraft((prev) => {
                        if (!prev) return prev;
                        const updated = updater(prev);
                        if (currentStep === "ready") persistRoom(updated);
                        return updated;
                      })
                    }
                    onConfirmStep={(step, summary) => advanceStep(summary, step, true)}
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
    </div>
  );
}
