"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CopilotTurnCard, UserTurnBubble } from "@/components/onboarding/turn-bubble";
import {
  InviteeChatComposer,
  InviteeEntryCard,
  InviteeProgressHeader,
} from "@/components/onboarding/invitee-dialog-chrome";
import { InviteeStepWidget } from "@/components/onboarding/invitee-step-widgets";
import { useFacieAuth } from "@/lib/auth-state";
import { redactCardPanStrings } from "@/lib/consensus-math";
import { copyToClipboard } from "@/lib/clipboard";
import {
  applyInviteeStepReply,
  buildInviteeParticipant,
  buildInviteeStepPrompt,
  formatInviteeDateSummary,
  INVITEE_STEP_ORDER,
  type InviteeDraft,
  type InviteeStep,
  type InviteeTurn,
} from "@/lib/invitee-agent";
import { useFacieStore } from "@/lib/store";
import type { TripRoom } from "@/lib/types";
import { useInviteeJoinRedirect } from "@/components/onboarding/use-invitee-join";

const STEP_PLACEHOLDERS: Record<InviteeStep, string> = {
  dates: "e.g. '14-18 works for me' or tap dates above...",
  destinations: "e.g. 'Vote Sicily' or 'Add Puglia'...",
  budget: "e.g. '€1,150 max' (100% private to you & Facie AI)...",
  vibe: "e.g. 'Vegetarian & relaxed pace' or click Finish...",
  auth: "Verify your email with the 6-digit code above to join the room...",
  complete: "Need to tweak your private budget or answers? Type here...",
};

function useInviteeSessionDraft(trip: TripRoom) {
  const [draft, setDraft] = useState<InviteeDraft>(() => ({
    guestName: "",
    guestEmail: "",
    guestCity: "",
    selectedDays: [],
    localDestinations: trip.destinationCandidates,
    votedDestIds: [],
    customDestinations: [],
    budgetMaxPrivate: trip.budgetRule.targetRangeMax || 1000,
    selectedVibes: [],
    customRestrictions: [],
  }));
  const draftKey = `facie_invite_draft_${trip.slug}`;
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  useEffect(() => {
    setDraft((prev) => {
      const serverNames = new Set(
        trip.destinationCandidates.map((d) => d.name.trim().toLowerCase())
      );
      const preservedWildcards = prev.localDestinations.filter(
        (d) => d.id.startsWith("dest_wildcard_") && !serverNames.has(d.name.trim().toLowerCase())
      );
      const mergedDestinations = [...trip.destinationCandidates, ...preservedWildcards];
      return {
        ...prev,
        localDestinations: mergedDestinations,
        votedDestIds: prev.votedDestIds.some((id) => mergedDestinations.some((d) => d.id === id))
          ? prev.votedDestIds
          : mergedDestinations[0]
          ? [mergedDestinations[0].id]
          : [],
      };
    });
  }, [trip.slug, trip.destinationCandidates]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(window.sessionStorage.getItem(draftKey) || "null");
      if (parsed) {
        setDraft((prev) => ({
          ...prev,
          guestName: typeof parsed.guestName === "string" ? parsed.guestName : prev.guestName,
          guestEmail: typeof parsed.guestEmail === "string" ? parsed.guestEmail : prev.guestEmail,
          selectedDays: Array.isArray(parsed.selectedDays)
            ? parsed.selectedDays
            : prev.selectedDays,
          votedDestIds: Array.isArray(parsed.votedDestIds)
            ? parsed.votedDestIds
            : prev.votedDestIds,
          budgetMaxPrivate:
            typeof parsed.budgetMaxPrivate === "number"
              ? parsed.budgetMaxPrivate
              : prev.budgetMaxPrivate,
          selectedVibes: Array.isArray(parsed.selectedVibes)
            ? parsed.selectedVibes
            : prev.selectedVibes,
        }));
      }
    } catch {
      // ignore
    } finally {
      setHydratedKey(draftKey);
    }
  }, [draftKey]);

  useEffect(() => {
    if (hydratedKey !== draftKey) return;
    try {
      window.sessionStorage.setItem(
        draftKey,
        JSON.stringify({
          guestName: draft.guestName,
          guestEmail: draft.guestEmail,
          selectedDays: draft.selectedDays,
          votedDestIds: draft.votedDestIds,
          budgetMaxPrivate: draft.budgetMaxPrivate,
          selectedVibes: draft.selectedVibes,
        })
      );
    } catch {
      // ignore
    }
  }, [draftKey, hydratedKey, draft]);

  return [draft, setDraft] as const;
}

function formatInviteeCopySummary(
  safeName: string,
  trip: TripRoom,
  draft: InviteeDraft,
  dateSummary: string
): string {
  const topPick =
    draft.localDestinations
      .filter((d) => draft.votedDestIds.includes(d.id))
      .map((d) => d.name.split(",")[0])
      .join(" + ") || trip.title;
  return `${safeName} joined ${trip.title}: ${dateSummary}, voted ${topPick}`;
}

function buildInviteeReplyTurns(
  activeStep: InviteeStep,
  nextStep: InviteeStep,
  sanitized: string,
  fromControl: boolean,
  budgetUpdated: boolean | undefined,
  agentNote: string | undefined,
  trip: TripRoom,
  nextDraft: InviteeDraft,
  now: number
): InviteeTurn[] {
  const displayText =
    !fromControl && (activeStep === "budget" || budgetUpdated)
      ? activeStep === "complete"
        ? "Updated private budget ceiling (Self + AI only)"
        : "Private budget ceiling vaulted (Self + AI only)"
      : sanitized;
  const userTurn: InviteeTurn = { id: `u_${now}`, role: "user", text: displayText };

  if (activeStep === "complete") {
    return [
      userTurn,
      {
        id: `a_ref_${now + 1}`,
        role: "agent",
        text: agentNote || "Preferences updated!",
        turnLabel: "Preferences Synced",
      },
    ];
  }

  const promptInfo = buildInviteeStepPrompt(nextStep, trip, nextDraft);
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

function buildAuthVerifiedInviteeTurns(
  verifiedEmail: string,
  trip: TripRoom,
  finalDraft: InviteeDraft,
  now: number
): InviteeTurn[] {
  const promptInfo = buildInviteeStepPrompt("complete", trip, finalDraft);
  return [
    { id: `u_auth_${now}`, role: "user", text: `Verified email (${verifiedEmail})` },
    {
      id: `a_complete_${now + 1}`,
      role: "agent",
      text: promptInfo.text,
      turnLabel: promptInfo.turnLabel,
      stepWidget: "complete",
    },
  ];
}

export function InviteeChatDialog({
  trip,
  started,
  onStartedChange,
}: {
  trip: TripRoom;
  started: boolean;
  onStartedChange: (active: boolean) => void;
}) {
  const { submitMemberOnboarding } = useFacieStore();
  const { isAuthenticated, userEmail } = useFacieAuth();
  const scrollBottomRef = useRef<HTMLDivElement>(null);
  const pendingAuthEmailRef = useRef<string | null>(null);
  const finalDraftRef = useRef<InviteeDraft | null>(null);
  const { joinState, joinAndRedirect, roomPath } = useInviteeJoinRedirect(trip.slug);

  const [draft, setDraft] = useInviteeSessionDraft(trip);
  const [guestGreeting, setGuestGreeting] = useState(
    "Excited for this! Let's align on dates and lock in our top destination."
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<InviteeStep>("dates");
  const [turns, setTurns] = useState<InviteeTurn[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [addingRestriction, setAddingRestriction] = useState(false);
  const [restrictionInput, setRestrictionInput] = useState("");
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    if (started) scrollBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, started]);

  const dateSummary = formatInviteeDateSummary(draft.selectedDays, trip.candidateWindows[0]?.start);
  const onboardedNames = trip.participants.slice(0, 4).map((p) => p.name.split(" ")[0]);
  const onboardedCount = Math.max(0, Math.min(trip.expectedGroupSize, trip.participants.length));

  const commitToStore = (finalDraft: InviteeDraft) => {
    const participant = buildInviteeParticipant(finalDraft, trip);
    return submitMemberOnboarding(trip.slug, participant, finalDraft.customDestinations);
  };

  const joinRoom = (finalDraft: InviteeDraft) => {
    finalDraftRef.current = finalDraft;
    void joinAndRedirect(() => commitToStore(finalDraft));
  };

  const handleStart = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.guestName.trim()) {
      setNameError("Please enter your name to start the 60-second alignment.");
      return;
    }
    setNameError(null);
    const sanitizedGreeting = redactCardPanStrings(
      guestGreeting.trim() || "Ready to align on our trip!"
    );
    const firstPrompt = buildInviteeStepPrompt("dates", trip, draft);
    const now = Date.now();
    setCurrentStep("dates");
    setTurns([
      { id: `u_${now}`, role: "user", text: sanitizedGreeting },
      {
        id: `a_dates_${now + 1}`,
        role: "agent",
        text: firstPrompt.text,
        turnLabel: firstPrompt.turnLabel,
        stepWidget: "dates",
      },
    ]);
    onStartedChange(true);
  };

  const advanceStep = (rawMessage: string, explicitStep?: InviteeStep, fromControl = false) => {
    const sanitized = redactCardPanStrings(rawMessage.trim());
    if (!sanitized) return;
    const activeStep = explicitStep ?? currentStep;
    if (activeStep === "auth") return;
    const { nextDraft, nextStep, agentNote, budgetUpdated } = applyInviteeStepReply(
      draft,
      activeStep,
      sanitized,
      trip,
      Date.now(),
      { fromControl, isAuthenticated }
    );

    setDraft(nextDraft);
    setCurrentStep(nextStep);
    if (activeStep === "complete") {
      commitToStore(nextDraft).catch(() => undefined);
    } else if (nextStep === "complete") {
      joinRoom(nextDraft);
    }
    const newTurns = buildInviteeReplyTurns(
      activeStep, nextStep, sanitized, fromControl, budgetUpdated, agentNote, trip, nextDraft, Date.now()
    );
    setTurns((prev) => [...prev, ...newTurns]);
  };

  useEffect(() => {
    if (!isAuthenticated || currentStep !== "auth") return;
    const verifiedEmail = pendingAuthEmailRef.current || userEmail || draft.guestEmail;
    pendingAuthEmailRef.current = null;
    const finalDraft: InviteeDraft = { ...draft, guestEmail: verifiedEmail };
    setDraft(finalDraft);
    joinRoom(finalDraft);
    setCurrentStep("complete");
    setTurns((prev) => [
      ...prev,
      ...buildAuthVerifiedInviteeTurns(verifiedEmail, trip, finalDraft, Date.now()),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, currentStep, userEmail]);

  const activeIdx = currentStep === "auth" ? 3 : INVITEE_STEP_ORDER.indexOf(currentStep);
  const safeName = draft.guestName.trim() || "Guest Traveler";

  return (
    <div
      className={`w-full mx-auto bg-surface-container-lowest/95 backdrop-blur-sm rounded-3xl ring-1 ring-border-stone/60 shadow-[0_24px_64px_-24px_rgba(22,29,29,0.14)] overflow-hidden flex flex-col transition-all duration-300 ${
        started ? "max-w-4xl" : "max-w-2xl"
      }`}
    >
      {started ? (
        <>
          <InviteeProgressHeader
            activeIdx={activeIdx}
            onReset={() => {
              setTurns([]);
              setCurrentStep("dates");
              setChatInput("");
              setAddingRestriction(false);
              setRestrictionInput("");
              onStartedChange(false);
            }}
          />

          <div className="flex-1 overflow-y-auto p-5 sm:p-7 flex flex-col gap-6 sm:max-h-[calc(100dvh-13rem)]">
            {turns.map((turn) =>
              turn.role === "user" ? (
                <UserTurnBubble
                  key={turn.id}
                  label={
                    draft.guestEmail.trim() ? `${safeName} (${draft.guestEmail.trim()})` : safeName
                  }
                  content={turn.text}
                  verified
                />
              ) : (
                <CopilotTurnCard
                  key={turn.id}
                  turnLabel={turn.turnLabel || "Facie Agent"}
                  highlight={turn.stepWidget === "complete"}
                >
                  <p className="text-sm text-on-surface mb-3 leading-relaxed">{turn.text}</p>
                  {turn.stepWidget && (
                    <InviteeStepWidget
                      step={turn.stepWidget}
                      isCurrent={turn.stepWidget === currentStep}
                      trip={trip}
                      draft={draft}
                      onboardedCount={onboardedCount}
                      dateSummary={dateSummary}
                      addingRestriction={addingRestriction}
                      restrictionInput={restrictionInput}
                      copiedSummary={copiedSummary}
                      joinState={joinState}
                      roomPath={roomPath}
                      onRetryJoin={() => {
                        if (finalDraftRef.current) joinRoom(finalDraftRef.current);
                      }}
                      onUpdateDraft={setDraft}
                      onSetAddingRestriction={setAddingRestriction}
                      onRestrictionInputChange={setRestrictionInput}
                      onAddRestriction={() => {
                        if (!restrictionInput.trim()) return;
                        setDraft((prev) => ({
                          ...prev,
                          customRestrictions: [...prev.customRestrictions, restrictionInput.trim()],
                        }));
                        setRestrictionInput("");
                        setAddingRestriction(false);
                      }}
                      onConfirmStep={(step, summary) => advanceStep(summary, step, true)}
                      onAuthVerified={(email) => {
                        pendingAuthEmailRef.current = email;
                      }}
                      onCopySummary={async () => {
                        const ok = await copyToClipboard(
                          formatInviteeCopySummary(safeName, trip, draft, dateSummary)
                        );
                        if (ok) {
                          setCopiedSummary(true);
                          window.setTimeout(() => setCopiedSummary(false), 2000);
                        }
                      }}
                    />
                  )}
                </CopilotTurnCard>
              )
            )}
            <div ref={scrollBottomRef} />
          </div>

          {currentStep !== "auth" && (
            <InviteeChatComposer
              input={chatInput}
              placeholder={STEP_PLACEHOLDERS[currentStep]}
              hostFirstName={trip.organizerName.split(" ")[0]}
              onInputChange={setChatInput}
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                const msg = chatInput;
                setChatInput("");
                advanceStep(msg);
              }}
            />
          )}
        </>
      ) : (
        <InviteeEntryCard
          trip={trip}
          onboardedCount={onboardedCount}
          onboardedNames={onboardedNames}
          guestName={draft.guestName}
          guestEmail={draft.guestEmail}
          guestCity={draft.guestCity}
          guestGreeting={guestGreeting}
          nameError={nameError}
          onGuestNameChange={(guestName) => setDraft((d) => ({ ...d, guestName }))}
          onGuestEmailChange={(guestEmail) => setDraft((d) => ({ ...d, guestEmail }))}
          onGuestCityChange={(guestCity) => setDraft((d) => ({ ...d, guestCity }))}
          onGuestGreetingChange={setGuestGreeting}
          onStart={handleStart}
        />
      )}
    </div>
  );
}
