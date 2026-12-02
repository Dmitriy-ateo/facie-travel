"use client";

import { useRef, useState } from "react";
import { AlertCircle, ArrowRight, SlidersHorizontal, Sparkles } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import {
  OrganizerSetupStream,
  type RefineTurn,
} from "@/components/onboarding/organizer-setup-stream";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";
import { createDraftTripRoom } from "@/lib/trip-factory";
import { copyToClipboard } from "@/lib/clipboard";
import type { DestinationCandidate, TravelWindow } from "@/lib/types";

const STARTER_CHIPS = [
  "Warm beach in October · <€1.2k · 5 friends",
  "Ski chalet in Alps · Feb · 6 friends",
  "Japan foodie loop · 10 days · Nov",
];

function MainHeroPrompt({
  prompt,
  expanded,
  loading,
  setupError,
  onPromptChange,
  onStartPlan,
}: {
  prompt: string;
  expanded: boolean;
  loading: boolean;
  setupError: string | null;
  onPromptChange: (value: string) => void;
  onStartPlan: () => void;
}) {
  return (
    <section
      className={`w-full max-w-4xl mx-auto px-6 text-center transition-all duration-300 ${
        expanded ? "pt-6 pb-4" : "pt-16 sm:pt-24 pb-12 my-auto"
      }`}
    >
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-fixed/60 border border-primary-container/30 text-on-primary-fixed text-[11px] font-semibold mb-4">
        <Sparkles className="w-3.5 h-3.5 text-primary" />
        <span>Zero-stress group trip initiator</span>
      </div>

      <h1 className="font-display text-3xl sm:text-4xl text-on-surface font-bold tracking-tight">
        Where are we heading?
      </h1>

      <p className="mt-2 text-on-surface-variant text-sm sm:text-[15px] max-w-xl mx-auto">
        Describe your group trip in plain words. Facie orchestrates dates, destinations, and a fair
        floor-bound budget rule in seconds.
      </p>

      <div className="mt-6 text-left relative max-w-2xl mx-auto bg-surface-container-lowest rounded-2xl p-3 border border-border-stone shadow-sm hover:border-primary/40 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all">
        <label htmlFor="prompt-input" className="sr-only">
          Trip vision
        </label>
        <textarea
          id="prompt-input"
          rows={expanded ? 2 : 3}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") onStartPlan();
          }}
          placeholder="Tell Facie about the trip in your own words... e.g. 'Late October escape with 5 friends, warm water, under €1,300, good wine and easy hikes'"
          className="w-full bg-transparent resize-none border-0 p-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:ring-0 focus:outline-none"
        />
        <div className="flex items-center justify-between pt-2 border-t border-surface-container-low px-1 mt-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-on-surface-variant">
            <SlidersHorizontal className="w-4 h-4 text-secondary" />
            <span className="hidden sm:inline">Auto-generates 60s group quiz &amp; dates</span>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onStartPlan}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
          >
            <span>
              {loading ? "Orchestrating..." : expanded ? "Regenerate Plan" : "Start Plan"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {setupError && (
        <div
          role="alert"
          className="mt-3 max-w-2xl mx-auto px-3.5 py-2 rounded-xl bg-error-container text-on-error-container text-xs font-semibold flex items-center justify-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{setupError}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
        <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider">
          Try:
        </span>
        {STARTER_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onPromptChange(chip)}
            className="px-3 py-1 rounded-full bg-surface-sandstone/70 border border-border-stone/70 text-on-surface text-[11px] font-semibold hover:bg-primary-fixed/50 hover:border-primary-container/40 transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>
    </section>
  );
}

export default function MainPage() {
  const { createRoomFromOrganizerSetup, currentUser } = useFacieStore();
  const streamRef = useRef<HTMLDivElement>(null);

  const [prompt, setPrompt] = useState(
    "Planning a late October trip for 5 of us to southern Europe. Good food, coastal walks, under €1,300 per person."
  );
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [submittedPrompt, setSubmittedPrompt] = useState("");

  const [roomTitle, setRoomTitle] = useState("Sicily & Southern Europe 2026");
  const [roomSlug, setRoomSlug] = useState("med-escape-2026");
  const [windows, setWindows] = useState<TravelWindow[]>(SEED_TRIPS[0].candidateWindows);
  const [selectedDays, setSelectedDays] = useState<number[]>([10, 11, 17, 18, 19]);
  const [destinations, setDestinations] = useState<DestinationCandidate[]>(
    SEED_TRIPS[0].destinationCandidates
  );
  const [allowWriteIns, setAllowWriteIns] = useState(true);
  const [budgetMin, setBudgetMin] = useState(1000);
  const [budgetMax, setBudgetMax] = useState(1300);
  const [refineTurns, setRefineTurns] = useState<RefineTurn[]>([]);
  const [copied, setCopied] = useState(false);

  const syncRoomToStore = (overrides?: {
    slug?: string;
    title?: string;
    destinations?: DestinationCandidate[];
    windows?: TravelWindow[];
    budgetMin?: number;
    budgetMax?: number;
    allowWriteIns?: boolean;
  }) => {
    const room = createDraftTripRoom({
      slug: overrides?.slug ?? roomSlug,
      title: overrides?.title ?? roomTitle,
      prompt: submittedPrompt || prompt,
      organizer: currentUser,
      windows: overrides?.windows ?? windows,
      destinations: overrides?.destinations ?? destinations,
      allowDestinationWriteIns: overrides?.allowWriteIns ?? allowWriteIns,
      budgetMin: overrides?.budgetMin ?? budgetMin,
      budgetMax: overrides?.budgetMax ?? budgetMax,
      currency: currentUser.defaultCurrency,
    });
    createRoomFromOrganizerSetup(room);
  };

  const handleStartPlan = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setSetupError("Please describe your trip idea first.");
      return;
    }
    setLoading(true);
    setSetupError(null);
    setSubmittedPrompt(trimmed);

    try {
      const res = await fetch("/api/agent/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setSetupError(errBody.error || "Could not generate trip setup. Please try again.");
        return;
      }
      const data = await res.json();
      setRoomTitle(data.title);
      setRoomSlug(data.slug);
      setWindows(data.windows);
      setDestinations(data.destinations);
      setBudgetMin(data.budgetRange.min);
      setBudgetMax(data.budgetRange.max);
      syncRoomToStore({
        slug: data.slug,
        title: data.title,
        destinations: data.destinations,
        windows: data.windows,
        budgetMin: data.budgetRange.min,
        budgetMax: data.budgetRange.max,
      });
      setExpanded(true);
      window.setTimeout(() => {
        streamRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } catch {
      setSetupError("Network offline — using local starter draft so you can keep planning.");
      syncRoomToStore();
      setExpanded(true);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDestination = (name: string) => {
    const newDest: DestinationCandidate = {
      id: `dest_${Date.now()}`,
      name,
      subRegion: "Organizer pick",
      highlightIcon: "sunny",
      highlightText: "Added during setup",
      summaryLine: "Custom candidate for group voting",
      estimatedCostPerPerson: Math.round((budgetMin + budgetMax) / 2),
      fitLabel: "Custom",
      votes: 0,
      aiSuggested: false,
    };
    const next = [...destinations, newDest];
    setDestinations(next);
    syncRoomToStore({ destinations: next });
  };

  const handleRefine = (text: string) => {
    let aiReply = `Updated your room setup and re-synced https://facie.to/join/${roomSlug}.`;
    const addMatch = text.match(/add\s+([\p{L}\s'-]+?)(?:\s+as\b|$)/iu);
    const budgetMatch = text.match(/(?:budget|max|under)\s*(?:to)?\s*[€$£]?\s*(\d{3,5})/i);

    if (addMatch) {
      const place = addMatch[1].trim();
      handleAddDestination(place);
      aiReply = `Added "${place}" to your destination voting cards and synced it to the invite link.`;
    } else if (budgetMatch) {
      const newMax = Number(budgetMatch[1]);
      const newMin = Math.min(newMax, Math.max(150, Math.round((newMax * 0.8) / 50) * 50));
      setBudgetMax(newMax);
      setBudgetMin(newMin);
      syncRoomToStore({ budgetMin: newMin, budgetMax: newMax });
      aiReply = `Updated your Floor-Bound Budget Rule target to €${newMin.toLocaleString("en-US")}–€${newMax.toLocaleString("en-US")}/pp and re-synced the 60s member quiz.`;
    }
    setRefineTurns((prev) => [...prev, { id: `ref_${Date.now()}`, userText: text, aiReply }]);
  };

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(`https://facie.to/join/${roomSlug}`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <PublicHeader badgeText="AI Travel" pwaLabel="PWA Ready" />
      <main className="w-full flex-1 pt-16 flex flex-col items-center">
        <MainHeroPrompt
          prompt={prompt}
          expanded={expanded}
          loading={loading}
          setupError={setupError}
          onPromptChange={setPrompt}
          onStartPlan={handleStartPlan}
        />

        <section
          ref={streamRef}
          aria-hidden={!expanded}
          className={`w-full max-w-3xl mx-auto px-6 flex flex-col ${
            expanded ? "flex-1 pb-16" : "pb-0"
          }`}
        >
          <div className="expand-panel flex-1" data-open={expanded ? "true" : "false"}>
            <div className="expand-panel-inner flex flex-col flex-1">
              {expanded && (
                <OrganizerSetupStream
                  submittedPrompt={submittedPrompt || prompt}
                  roomTitle={roomTitle}
                  roomSlug={roomSlug}
                  windows={windows}
                  selectedDays={selectedDays}
                  destinations={destinations}
                  allowWriteIns={allowWriteIns}
                  budgetMin={budgetMin}
                  budgetMax={budgetMax}
                  refineTurns={refineTurns}
                  copied={copied}
                  onToggleDay={(day) =>
                    setSelectedDays((prev) =>
                      prev.includes(day)
                        ? prev.filter((d) => d !== day)
                        : [...prev, day].sort((a, b) => a - b)
                    )
                  }
                  onToggleWindow={(winId) => {
                    const next = windows.map((w) =>
                      w.id === winId ? { ...w, locked: !w.locked } : w
                    );
                    setWindows(next);
                    syncRoomToStore({ windows: next });
                  }}
                  onToggleWriteIns={(val) => {
                    setAllowWriteIns(val);
                    syncRoomToStore({ allowWriteIns: val });
                  }}
                  onRemoveDestination={(id) => {
                    if (destinations.length <= 1) return;
                    const next = destinations.filter((d) => d.id !== id);
                    setDestinations(next);
                    syncRoomToStore({ destinations: next });
                  }}
                  onAddDestination={handleAddDestination}
                  onCopyInvite={handleCopyInvite}
                  onOpenWorkspace={() => syncRoomToStore()}
                  onRefine={handleRefine}
                />
              )}
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}
