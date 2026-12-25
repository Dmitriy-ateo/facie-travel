"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { InviteeCompleteCard } from "@/components/onboarding/invitee-step-widgets";
import {
  GroupVotesSidebarCard,
  InviteeAiAssistantCard,
  InviteeAuthModal,
} from "@/components/onboarding/invitee-sidebar";
import {
  InviteeDatesCard,
  InviteeDestinationsCard,
  InviteePrivateBudgetCard,
  type DestinationVoteChoice,
} from "@/components/onboarding/invitee-vote-sheet";
import { useInviteeJoinRedirect } from "@/components/onboarding/use-invitee-join";
import { useFacieAuth } from "@/lib/auth-state";
import { copyToClipboard } from "@/lib/clipboard";
import { redactCardPanStrings } from "@/lib/consensus-math";
import {
  buildInviteeParticipant,
  formatInviteeDateSummary,
  type InviteeDraft,
} from "@/lib/invitee-agent";
import { getWindowDaysInMonth } from "@/lib/organizer-agent";
import { buildShortInviteUrl } from "@/lib/short-code";
import { useFacieStore } from "@/lib/store";
import type { DestinationCandidate, TripRoom } from "@/lib/types";

function buildDefaultVoteChoices(destinations: DestinationCandidate[]): Record<string, DestinationVoteChoice> {
  const map: Record<string, DestinationVoteChoice> = {};
  if (destinations[0]) map[destinations[0].id] = "love";
  return map;
}

function getUpvotedIds(
  destinations: DestinationCandidate[],
  choices: Record<string, DestinationVoteChoice>
): string[] {
  return destinations
    .filter((d) => choices[d.id] === "love" || choices[d.id] === "maybe")
    .map((d) => d.id);
}

function useInviteeOnePageDraft(trip: TripRoom, authUserName: string | null) {
  const draftKey = `facie_invite_draft_${trip.slug}`;
  const firstWindowDays = trip.candidateWindows[0]
    ? getWindowDaysInMonth(trip.candidateWindows[0], trip.candidateWindows[0].start)
    : [];

  const [draft, setDraft] = useState<InviteeDraft>(() => ({
    guestName: authUserName?.trim() || "",
    guestEmail: "",
    guestCity: "",
    selectedDays: firstWindowDays,
    localDestinations: trip.destinationCandidates,
    votedDestIds: trip.destinationCandidates[0] ? [trip.destinationCandidates[0].id] : [],
    customDestinations: [],
    budgetMaxPrivate: Math.min(3000, Math.max(400, trip.budgetRule.targetRangeMax || 1000)),
    selectedVibes: [],
    customRestrictions: [],
  }));
  const [voteChoices, setVoteChoices] = useState<Record<string, DestinationVoteChoice>>(() =>
    buildDefaultVoteChoices(trip.destinationCandidates)
  );
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  useEffect(() => {
    setDraft((prev) => {
      const serverNames = new Set(
        trip.destinationCandidates.map((d) => d.name.trim().toLowerCase())
      );
      const preservedWildcards = prev.localDestinations.filter(
        (d) =>
          (d.id.startsWith("dest_wildcard_") || d.id.startsWith("dest_ai_chat_")) &&
          !serverNames.has(d.name.trim().toLowerCase())
      );
      return {
        ...prev,
        localDestinations: [...trip.destinationCandidates, ...preservedWildcards],
      };
    });
  }, [trip.slug, trip.destinationCandidates]);

  useEffect(() => {
    if (!authUserName?.trim()) return;
    setDraft((prev) => (prev.guestName.trim() ? prev : { ...prev, guestName: authUserName.trim() }));
  }, [authUserName]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(window.sessionStorage.getItem(draftKey) || "null");
      if (parsed) {
        setDraft((prev) => ({
          ...prev,
          guestName: typeof parsed.guestName === "string" && parsed.guestName.trim() ? parsed.guestName : prev.guestName,
          guestEmail: typeof parsed.guestEmail === "string" ? parsed.guestEmail : prev.guestEmail,
          selectedDays: Array.isArray(parsed.selectedDays) && parsed.selectedDays.length > 0 ? parsed.selectedDays : prev.selectedDays,
          budgetMaxPrivate:
            typeof parsed.budgetMaxPrivate === "number" ? parsed.budgetMaxPrivate : prev.budgetMaxPrivate,
        }));
        if (parsed.voteChoices && typeof parsed.voteChoices === "object") {
          setVoteChoices(parsed.voteChoices as Record<string, DestinationVoteChoice>);
        }
      }
    } catch {
      // ignore storage errors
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
          budgetMaxPrivate: draft.budgetMaxPrivate,
          voteChoices,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [draftKey, hydratedKey, draft, voteChoices]);

  return { draft, setDraft, voteChoices, setVoteChoices };
}

function buildCopySummary(safeName: string, trip: TripRoom, draft: InviteeDraft, dateSummary: string) {
  const picks =
    draft.localDestinations
      .filter((d) => draft.votedDestIds.includes(d.id))
      .map((d) => d.name.split(",")[0])
      .join(" + ") || trip.title;
  return `${safeName} joined ${trip.title}: ${dateSummary}, voted ${picks}`;
}

function makeWildcardDestination(name: string, trip: TripRoom, guestName: string): DestinationCandidate {
  const cleanName = redactCardPanStrings(name.trim().slice(0, 60));
  return {
    id: `dest_wildcard_${Date.now()}`,
    name: cleanName,
    subRegion: "Your Wildcard Pick",
    highlightIcon: "sunny",
    highlightText: "Added during invite vote",
    summaryLine: `Suggested by ${guestName.trim() || "Guest"}`,
    // CRITICAL PRIVACY GUARDRAIL: never stamp budgetMaxPrivate onto destination cards
    estimatedCostPerPerson: trip.budgetRule.targetRangeMax,
    fitLabel: "Wildcard",
    votes: 0,
    aiSuggested: false,
  };
}

function toggleWindowSelection(
  prevDays: number[],
  trip: TripRoom,
  winId: string,
  refStart?: string
): number[] {
  const target = trip.candidateWindows.find((w) => w.id === winId);
  if (!target) return prevDays;
  const winDays = getWindowDaysInMonth(target, refStart);
  const allSelected = winDays.length > 0 && winDays.every((d) => prevDays.includes(d));
  return allSelected
    ? prevDays.filter((d) => !winDays.includes(d))
    : Array.from(new Set([...prevDays, ...winDays])).sort((a, b) => a - b);
}

function InviteeBannerHeader({
  title,
  displayInviteUrl,
}: {
  title: string;
  displayInviteUrl: string;
}) {
  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed/80 text-on-primary-fixed font-semibold">
            Invite Room
          </span>
          <span className="font-mono text-on-surface-variant truncate">{displayInviteUrl}</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-on-surface tracking-tight leading-tight">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant">
          Vote on your favorite spots, mark the dates that work, and set your private budget cap.
        </p>
      </div>
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/60 text-xs font-semibold text-primary shrink-0 self-start sm:self-center">
        <Lock className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
        <span>Budgets stay strictly private</span>
      </span>
    </section>
  );
}

export function InviteeChatDialog({ trip }: { trip: TripRoom }) {
  const { submitMemberOnboarding, updateUserPreferences, currentUser } = useFacieStore();
  const { isAuthenticated, userEmail, userName } = useFacieAuth();
  const { joinState, joinAndRedirect, roomPath } = useInviteeJoinRedirect(trip.slug);
  const { draft, setDraft, voteChoices, setVoteChoices } = useInviteeOnePageDraft(trip, userName);

  const pendingSubmitAfterAuthRef = useRef(false);
  const pendingAuthEmailRef = useRef<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const refStart = trip.candidateWindows[0]?.start;
  const dateSummary = formatInviteeDateSummary(draft.selectedDays, refStart);
  const onboardedCount = Math.max(0, Math.min(trip.expectedGroupSize, trip.participants.length));
  const displayInviteUrl = buildShortInviteUrl(trip.shortCode || trip.slug).replace(/^https?:\/\//, "");

  const finalizeSubmission = (verifiedEmail: string | null) => {
    const cleanName = redactCardPanStrings(draft.guestName.trim());
    const cleanEmail = (verifiedEmail || userEmail || draft.guestEmail || "").trim().toLowerCase();
    const votedDestIds = getUpvotedIds(draft.localDestinations, voteChoices);
    const finalDraft: InviteeDraft = {
      ...draft,
      guestName: cleanName,
      guestEmail: cleanEmail,
      votedDestIds,
    };

    // Update profile with the name from the form field and keep authenticated email on the participant.
    updateUserPreferences({
      name: cleanName,
      paymentHandle: currentUser.paymentHandle,
      defaultCurrency: currentUser.defaultCurrency || trip.currency,
    });

    setDraft(finalDraft);
    setSubmitted(true);
    setAuthModalOpen(false);

    const participant = buildInviteeParticipant(finalDraft, trip);
    void joinAndRedirect(() =>
      submitMemberOnboarding(trip.slug, participant, finalDraft.customDestinations)
    );
  };

  useEffect(() => {
    if (!isAuthenticated || !pendingSubmitAfterAuthRef.current) return;
    pendingSubmitAfterAuthRef.current = false;
    const verifiedEmail = pendingAuthEmailRef.current || userEmail || draft.guestEmail;
    pendingAuthEmailRef.current = null;
    finalizeSubmission(verifiedEmail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, userEmail]);

  const handleSubmitVote = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.guestName.trim()) {
      setNameError("Please enter your first name before submitting.");
      document.getElementById("invitee-first-name")?.focus();
      return;
    }
    setNameError(null);
    if (!isAuthenticated) {
      setAuthModalOpen(true);
      return;
    }
    finalizeSubmission(userEmail);
  };

  const handleAddCustomDestination = (name: string) => {
    const newDest = makeWildcardDestination(name, trip, draft.guestName);
    const existing = draft.localDestinations.find(
      (d) => d.name.trim().toLowerCase() === newDest.name.toLowerCase()
    );
    if (existing) {
      setVoteChoices((prev) => ({ ...prev, [existing.id]: "love" }));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      localDestinations: [...prev.localDestinations, newDest],
      customDestinations: [...prev.customDestinations, newDest.name],
    }));
    setVoteChoices((prev) => ({ ...prev, [newDest.id]: "love" }));
  };

  const handleAddAiSuggestion = (suggested: DestinationCandidate) => {
    const cleanName = redactCardPanStrings(suggested.name.trim());
    if (!cleanName) return;
    const existing = draft.localDestinations.find(
      (d) => d.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) {
      setVoteChoices((prev) => ({ ...prev, [existing.id]: "love" }));
      return;
    }
    const safeDest: DestinationCandidate = {
      ...suggested,
      name: cleanName,
      // Never copy private budget onto wildcard cards
      estimatedCostPerPerson: suggested.estimatedCostPerPerson || trip.budgetRule.targetRangeMax,
    };
    setDraft((prev) => ({
      ...prev,
      localDestinations: [...prev.localDestinations, safeDest],
      customDestinations: [...prev.customDestinations, cleanName],
    }));
    setVoteChoices((prev) => ({ ...prev, [safeDest.id]: "love" }));
  };

  if (submitted) {
    return (
      <div className="w-full max-w-3xl mx-auto rounded-3xl bg-surface-container-lowest border border-outline-variant/80 p-6 sm:p-8 shadow-sm">
        <InviteeCompleteCard
          trip={trip}
          draft={draft}
          dateSummary={dateSummary}
          copiedSummary={copiedSummary}
          joinState={joinState}
          roomPath={roomPath}
          onRetryJoin={() => finalizeSubmission(userEmail || draft.guestEmail)}
          onCopySummary={async () => {
            const safeName = draft.guestName.trim() || "Guest Traveler";
            if (await copyToClipboard(buildCopySummary(safeName, trip, draft, dateSummary))) {
              setCopiedSummary(true);
              window.setTimeout(() => setCopiedSummary(false), 2000);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <InviteeBannerHeader title={trip.title} displayInviteUrl={displayInviteUrl} />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <InviteeDestinationsCard
            destinations={draft.localDestinations}
            allowWriteIns={trip.allowDestinationWriteIns}
            currency={trip.currency}
            voteChoices={voteChoices}
            onSelectVote={(destId, choice) =>
              setVoteChoices((prev) => ({ ...prev, [destId]: choice }))
            }
            onAddDestination={handleAddCustomDestination}
          />

          <InviteeDatesCard
            trip={trip}
            selectedDays={draft.selectedDays}
            dateSummary={dateSummary}
            onboardedCount={onboardedCount}
            onToggleDay={(day) =>
              setDraft((prev) => ({
                ...prev,
                selectedDays: prev.selectedDays.includes(day)
                  ? prev.selectedDays.filter((x) => x !== day)
                  : [...prev.selectedDays, day].sort((a, b) => a - b),
              }))
            }
            onToggleWindow={(winId) =>
              setDraft((prev) => ({
                ...prev,
                selectedDays: toggleWindowSelection(prev.selectedDays, trip, winId, refStart),
              }))
            }
          />

          <InviteePrivateBudgetCard
            budgetMaxPrivate={draft.budgetMaxPrivate}
            currency={trip.currency}
            onChange={(budgetMaxPrivate) => setDraft((prev) => ({ ...prev, budgetMaxPrivate }))}
          />
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20">
          <GroupVotesSidebarCard
            trip={trip}
            onboardedCount={onboardedCount}
            guestName={draft.guestName}
            nameError={nameError}
            isAuthenticated={isAuthenticated}
            userEmail={userEmail}
            isSaving={joinState.status === "saving"}
            onGuestNameChange={(guestName) => {
              setNameError(null);
              setDraft((prev) => ({ ...prev, guestName }));
            }}
            onSubmit={handleSubmitVote}
          />

          <InviteeAiAssistantCard
            trip={trip}
            currentDays={draft.selectedDays}
            destinations={draft.localDestinations}
            currentBudget={draft.budgetMaxPrivate}
            onAddSuggestion={handleAddAiSuggestion}
            onApplyDates={(days) => setDraft((prev) => ({ ...prev, selectedDays: days }))}
            onUpdateBudget={(budgetMaxPrivate) =>
              setDraft((prev) => ({ ...prev, budgetMaxPrivate }))
            }
            onSelectVote={(destId, choice) =>
              setVoteChoices((prev) => ({ ...prev, [destId]: choice }))
            }
          />
        </aside>
      </div>

      <InviteeAuthModal
        open={authModalOpen}
        guestName={draft.guestName.trim() || "Friend"}
        initialEmail={draft.guestEmail}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(verifiedEmail) => {
          if (isAuthenticated) {
            finalizeSubmission(verifiedEmail);
            return;
          }
          pendingAuthEmailRef.current = verifiedEmail;
          pendingSubmitAfterAuthRef.current = true;
        }}
      />
    </div>
  );
}
