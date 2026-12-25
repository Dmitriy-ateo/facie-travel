"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Plus, Send, Sparkles, X } from "lucide-react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { TravelLoadingGif } from "@/components/ui/travel-loading-gif";
import { redactCardPanStrings } from "@/lib/consensus-math";
import { parseInviteeAgentCommand } from "@/lib/invitee-chat-commands";
import type { DestinationCandidate, TripRoom } from "@/lib/types";

export function GroupVotesSidebarCard({
  trip,
  onboardedCount,
  guestName,
  nameError,
  isAuthenticated,
  userEmail,
  isSaving,
  onGuestNameChange,
  onSubmit,
}: {
  trip: TripRoom;
  onboardedCount: number;
  guestName: string;
  nameError: string | null;
  isAuthenticated: boolean;
  userEmail: string | null;
  isSaving: boolean;
  onGuestNameChange: (val: string) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  const roster = trip.participants.slice(0, 6);

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl bg-surface-container-lowest border border-outline-variant/80 p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-on-surface">Group Votes</h2>
        <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-[11px] font-semibold tabular-nums">
          {onboardedCount} of {trip.expectedGroupSize} voted
        </span>
      </div>

      <ul className="space-y-2">
        {roster.map((p) => (
          <li
            key={p.userId}
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container-low/70 text-xs"
          >
            <span className="font-semibold text-on-surface truncate">
              {p.name.split(" ")[0] || (p.role === "organizer" ? "Organizer" : "Guest")}
            </span>
            <span className="inline-flex items-center gap-1 text-secondary font-semibold shrink-0">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Voted
            </span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant text-xs">
          <span className="font-semibold text-on-surface truncate">
            {guestName.trim() || "You"}
          </span>
          <span className="text-on-surface-variant font-medium shrink-0">Voting now</span>
        </li>
      </ul>

      <div className="space-y-1.5 pt-1">
        <label
          htmlFor="invitee-first-name"
          className="block text-xs font-semibold text-on-surface-variant"
        >
          Your first name
        </label>
        <input
          id="invitee-first-name"
          type="text"
          value={guestName}
          onChange={(e) => onGuestNameChange(e.target.value)}
          placeholder="e.g. Alex"
          autoComplete="given-name"
          className="w-full px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-secondary"
        />
        {nameError && (
          <p role="alert" className="text-[11px] font-semibold text-error">
            {nameError}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSaving}
        className="w-full group inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-white text-sm font-semibold shadow-sm hover:bg-primary-container transition-all disabled:opacity-60 cursor-pointer"
      >
        <span>{isSaving ? "Saving your vote..." : "Submit my 60s vote"}</span>
        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>

      <p className="text-[11px] text-center text-on-surface-variant leading-relaxed">
        {isAuthenticated && userEmail
          ? `Signed in as ${userEmail} · updates your profile name on submit.`
          : "You'll verify your email on submit · update your vote anytime."}
      </p>
    </form>
  );
}

async function askSetupAssistant(
  message: string,
  trip: TripRoom,
  signal: AbortSignal
): Promise<{ reply: string; suggestedDestinations: DestinationCandidate[] }> {
  const res = await fetch("/api/agent/setup/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      step: "where",
      message,
      // CRITICAL PRIVACY GUARDRAIL: never send invitee's private budgetMaxPrivate
      draft: {
        title: trip.title,
        destinations: trip.destinationCandidates.map((d) => ({
          name: d.name,
          subRegion: d.subRegion,
          estimatedCostPerPerson: d.estimatedCostPerPerson,
        })),
        windows: trip.candidateWindows.map((w) => ({
          label: w.label,
          start: w.start,
          end: w.end,
          locked: w.locked,
        })),
        groupSize: trip.expectedGroupSize,
        vibeTags: [],
        budgetMax: trip.budgetRule.targetRangeMax,
        currency: trip.currency,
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
    throw new Error(data?.error || "Facie AI could not answer right now.");
  }
  return {
    reply: data.reply,
    suggestedDestinations: Array.isArray(data.suggestedDestinations)
      ? data.suggestedDestinations
      : [],
  };
}

export function InviteeAiAssistantCard({
  trip,
  currentDays,
  destinations,
  currentBudget,
  onAddSuggestion,
  onApplyDates,
  onUpdateBudget,
  onSelectVote,
}: {
  trip: TripRoom;
  currentDays: number[];
  destinations: DestinationCandidate[];
  currentBudget: number;
  onAddSuggestion: (dest: DestinationCandidate) => void;
  onApplyDates: (days: number[]) => void;
  onUpdateBudget: (max: number) => void;
  onSelectVote: (destId: string, choice: "love" | "pass") => void;
}) {
  const abortRef = useRef<AbortController | null>(null);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState(
    "Ask me about weather, direct flights, suggest a spot — or tell me e.g. \"dates 12 to 18\" or \"love Paphos\"."
  );
  const [suggestions, setSuggestions] = useState<DestinationCandidate[]>([]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const sendQuestion = (raw: string) => {
    const clean = redactCardPanStrings(raw.trim());
    if (!clean || loading) return;

    const cmd = parseInviteeAgentCommand({
      text: clean,
      windows: trip.candidateWindows,
      currentDays,
      destinations,
      currentBudget,
      currency: trip.currency,
    });
    if (cmd) {
      abortRef.current?.abort();
      setQuestion("");
      setSuggestions([]);
      if (cmd.type === "set_dates") onApplyDates(cmd.days);
      else if (cmd.type === "set_budget") onUpdateBudget(cmd.budgetMax);
      else if (cmd.type === "set_vote") onSelectVote(cmd.destId, cmd.choice);
      setReply(cmd.reply);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setQuestion("");
    setLoading(true);
    setSuggestions([]);
    void askSetupAssistant(clean, trip, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setReply(res.reply);
        setSuggestions(trip.allowDestinationWriteIns ? res.suggestedDestinations : []);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setReply(err instanceof Error ? err.message : "Could not reach Facie AI right now.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  };

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant/80 p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-on-surface leading-tight">
              Facie AI Agent
            </div>
            <div className="text-[11px] text-on-surface-variant">Trip &amp; flight assistant</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container/70 text-on-secondary-container text-[10px] font-bold shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" aria-hidden="true" />
          Ready
        </span>
      </div>

      <div className="rounded-xl bg-surface-container-low/80 border border-outline-variant/50 p-3 text-xs text-on-surface leading-relaxed space-y-2">
        <div className="font-bold text-on-surface">Facie Agent</div>
        {loading ? (
          <TravelLoadingGif label="Checking options..." size="sm" />
        ) : (
          <p className="text-on-surface-variant">{reply}</p>
        )}
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {suggestions.map((dest) => (
              <button
                key={dest.id}
                type="button"
                onClick={() => {
                  onAddSuggestion(dest);
                  setSuggestions((prev) => prev.filter((s) => s.id !== dest.id));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-secondary/35 text-[11px] font-semibold text-secondary hover:bg-secondary hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add {dest.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => sendQuestion("Which destination has the warmest weather?")}
          className="px-2.5 py-1 rounded-full border border-outline-variant/80 text-[11px] font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer"
        >
          Warmest spot?
        </button>
        {trip.allowDestinationWriteIns && (
          <button
            type="button"
            onClick={() => sendQuestion("Suggest a great alternative spot nearby")}
            className="px-2.5 py-1 rounded-full border border-outline-variant/80 text-[11px] font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer"
          >
            + Suggest another
          </button>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(question);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about flights, weather, spots..."
          aria-label="Ask Facie AI Agent"
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-secondary"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question"
          className="p-2 rounded-xl bg-primary text-white hover:bg-primary-container transition-colors disabled:opacity-45 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}

export function InviteeAuthModal({
  open,
  guestName,
  initialEmail,
  onClose,
  onAuthenticated,
}: {
  open: boolean;
  guestName: string;
  initialEmail: string;
  onClose: () => void;
  onAuthenticated: (email: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invitee-auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/45 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant shadow-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="invitee-auth-modal-title"
              className="font-display text-lg font-bold text-on-surface"
            >
              Sign in to lock in your vote
            </h3>
            <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
              Almost done, <strong className="text-on-surface">{guestName}</strong>! Verify your
              email with a 6-digit code so we can save your profile, lock your votes, and keep your
              private budget encrypted.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <EmailOtpForm
          variant="inline"
          initialEmail={initialEmail}
          submitLabel="Verify & Submit Vote"
          onAuthenticated={onAuthenticated}
        />
      </div>
    </div>
  );
}
