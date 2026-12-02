"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowRight, PlaneTakeoff, Users } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { InviteeOnboardingStream } from "@/components/onboarding/invitee-onboarding-stream";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";
import { copyToClipboard } from "@/lib/clipboard";
import type { DestinationCandidate, TripParticipant, TripRoom } from "@/lib/types";

function getWindowYearMonth(startIso?: string): { prefix: string; monthShort: string } {
  if (!startIso) return { prefix: "2026-10", monthShort: "Oct" };
  const [y, m] = startIso.split("-").map(Number);
  if (!y || !m) return { prefix: "2026-10", monthShort: "Oct" };
  const monthShort = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
  return { prefix: `${y}-${String(m).padStart(2, "0")}`, monthShort };
}

function InviteHeroSection({
  trip,
  expanded,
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
  onExpand,
}: {
  trip: TripRoom;
  expanded: boolean;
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
  onExpand: () => void;
}) {
  return (
    <section
      className={`w-full max-w-4xl mx-auto px-6 text-center transition-all duration-300 ${
        expanded ? "pt-6 pb-4" : "pt-12 sm:pt-16 pb-10 my-auto"
      }`}
    >
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-fixed/60 border border-primary-container/30 text-on-primary-fixed text-[11px] font-semibold mb-4">
        <PlaneTakeoff className="w-3.5 h-3.5 text-primary" />
        <span>60-Second Group Alignment</span>
      </div>

      <h1 className="font-display text-3xl sm:text-4xl text-on-surface font-bold tracking-tight">
        {trip.organizerName.split(" ")[0]} invited you to join the trip
      </h1>

      <p className="mt-2 text-on-surface-variant text-sm sm:text-[15px] max-w-2xl mx-auto">
        {trip.title} · {trip.dateRangeLabel} · Answer 4 quick questions in under a minute so Facie
        AI can align group dates, destinations, and a fair floor-bound budget.
      </p>

      <div className="mt-6 max-w-2xl mx-auto bg-surface-container-lowest rounded-2xl p-4 sm:p-5 border border-border-stone shadow-sm text-left">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-display font-bold shrink-0 shadow-sm">
            {trip.organizerName[0] || "D"}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[15px] font-semibold text-on-surface">
                {trip.organizerName} (Trip Organizer)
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

        <div className="mt-3 pt-3 border-t border-surface-container flex items-center justify-between flex-wrap gap-2 text-[11px] text-on-surface-variant">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-secondary font-semibold">
              <Users className="w-4 h-4" />
              {onboardedCount}/{trip.expectedGroupSize} friends already onboarded
            </span>
            <span className="text-on-surface-variant/50">•</span>
            <span>{onboardedNames.join(", ")}</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-[10px] font-bold uppercase tracking-wider">
            60s Quiz
          </span>
        </div>

        <div className="mt-4 pt-4 border-t border-surface-container flex flex-col gap-3">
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
              type="button"
              onClick={onExpand}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all active:scale-95 shrink-0"
            >
              <span>{expanded ? "Jump to Onboarding" : "Start 60s Alignment"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function buildParticipantRecord(params: {
  guestName: string;
  guestEmail: string;
  guestCity: string;
  selectedDays: number[];
  votedDestIds: string[];
  selectedVibes: string[];
  customRestrictions: string[];
  budgetMaxPrivate: number;
  ymPrefix: string;
  trip: TripRoom;
}): TripParticipant {
  const cleanName = params.guestName.trim() || "Guest Traveler";
  const initials = cleanName
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return {
    userId: `user_${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "_") || "guest"}`,
    name: cleanName,
    initials: initials || "GU",
    email: params.guestEmail.trim() || undefined,
    role: "member",
    roleBadge: "Confirmed Member",
    departureCity: params.guestCity.trim() || undefined,
    timezone: params.trip.candidateWindows[0]?.timezone || "CET",
    depositPaid: 0,
    quizCompleted: true,
    selectedWindowIds: [params.trip.candidateWindows[0]?.id || "win_1"],
    availability: params.selectedDays.map((d) => `${params.ymPrefix}-${String(d).padStart(2, "0")}`),
    votedDestinationIds: params.votedDestIds,
    travelVibe: params.selectedVibes.filter((v) => v !== "Vegetarian"),
    dietaryTags: [
      ...params.selectedVibes.filter((v) => v === "Vegetarian"),
      ...params.customRestrictions,
    ],
    budgetMaxPrivate: params.budgetMaxPrivate,
  };
}

export default function InvitePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "sicily-2026";
  const { getTripBySlug, submitMemberOnboarding } = useFacieStore();
  const streamRef = useRef<HTMLDivElement>(null);
  const trip = useMemo(() => getTripBySlug(slug) ?? SEED_TRIPS[0], [getTripBySlug, slug]);

  const [guestName, setGuestName] = useState("Elena Martinez");
  const [guestEmail, setGuestEmail] = useState("elena@example.com");
  const [guestCity, setGuestCity] = useState("Milan (CET)");
  const [guestGreeting, setGuestGreeting] = useState(
    "Excited for this! Let's align on dates and lock in our top destination."
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const [selectedDays, setSelectedDays] = useState<number[]>([14, 15, 16, 17, 18]);
  const [localDestinations, setLocalDestinations] = useState<DestinationCandidate[]>(
    trip.destinationCandidates
  );
  const [votedDestIds, setVotedDestIds] = useState<string[]>(
    trip.destinationCandidates[0] ? [trip.destinationCandidates[0].id] : []
  );
  const [customDestinations, setCustomDestinations] = useState<string[]>([]);
  const [budgetMaxPrivate, setBudgetMaxPrivate] = useState(1150);
  const [selectedVibes, setSelectedVibes] = useState<string[]>(["Relax & Coastal", "Balanced Pace", "Vegetarian", "Wine & Foodie"]);
  const [customRestrictions, setCustomRestrictions] = useState<string[]>([]);
  const [addingRestriction, setAddingRestriction] = useState(false);
  const [restrictionInput, setRestrictionInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [refineNotes, setRefineNotes] = useState<{ id: string; user: string; ai: string }[]>([]);

  useEffect(() => {
    setLocalDestinations(trip.destinationCandidates);
    setVotedDestIds((prev) => {
      const valid = prev.filter((id) => trip.destinationCandidates.some((d) => d.id === id));
      if (valid.length > 0) return valid;
      return trip.destinationCandidates[0] ? [trip.destinationCandidates[0].id] : [];
    });
  }, [trip.slug, trip.destinationCandidates]);

  const draftKey = `facie_invite_draft_${slug}`;
  useEffect(() => {
    try {
      const parsed = JSON.parse(window.sessionStorage.getItem(draftKey) || "null");
      if (!parsed) return;
      if (parsed.guestName) setGuestName(parsed.guestName);
      if (parsed.guestEmail) setGuestEmail(parsed.guestEmail);
      if (Array.isArray(parsed.selectedDays)) setSelectedDays(parsed.selectedDays);
      if (Array.isArray(parsed.votedDestIds)) setVotedDestIds(parsed.votedDestIds);
      if (typeof parsed.budgetMaxPrivate === "number") setBudgetMaxPrivate(parsed.budgetMaxPrivate);
      if (Array.isArray(parsed.selectedVibes)) setSelectedVibes(parsed.selectedVibes);
    } catch {
      // ignore
    }
  }, [draftKey]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        draftKey,
        JSON.stringify({ guestName, guestEmail, selectedDays, votedDestIds, budgetMaxPrivate, selectedVibes })
      );
    } catch {
      // ignore
    }
  }, [draftKey, guestName, guestEmail, selectedDays, votedDestIds, budgetMaxPrivate, selectedVibes]);

  const { prefix: ymPrefix, monthShort } = getWindowYearMonth(trip.candidateWindows[0]?.start);
  const topPicksLabel = localDestinations
    .filter((d) => votedDestIds.includes(d.id))
    .map((d) => d.name.split(",")[0])
    .join(" + ");
  const minDay = selectedDays.length > 0 ? Math.min(...selectedDays) : 14;
  const maxDay = selectedDays.length > 0 ? Math.max(...selectedDays) : 18;
  const dateSummary = `${monthShort} ${minDay}–${maxDay}`;
  const onboardedNames = trip.participants.slice(0, 4).map((p) => p.name.split(" ")[0]);
  const onboardedCount = Math.max(0, Math.min(trip.expectedGroupSize, trip.participants.length));

  const commitOnboarding = () => {
    if (submitted) return;
    const participant = buildParticipantRecord({
      guestName,
      guestEmail,
      guestCity,
      selectedDays,
      votedDestIds,
      selectedVibes,
      customRestrictions,
      budgetMaxPrivate,
      ymPrefix,
      trip,
    });
    submitMemberOnboarding(trip.slug, participant, customDestinations);
    setSubmitted(true);
  };

  return (
    <>
      <PublicHeader
        badgeText="Onboarding"
        pwaLabel="Offline ready"
        secondaryLink={{ label: "Create Trip", href: "/" }}
      />
      <main className="w-full flex-1 pt-16 flex flex-col items-center bg-surface">
        <InviteHeroSection
          trip={trip}
          expanded={expanded}
          onboardedCount={onboardedCount}
          onboardedNames={onboardedNames}
          guestName={guestName}
          guestEmail={guestEmail}
          guestCity={guestCity}
          guestGreeting={guestGreeting}
          nameError={nameError}
          onGuestNameChange={setGuestName}
          onGuestEmailChange={setGuestEmail}
          onGuestCityChange={setGuestCity}
          onGuestGreetingChange={setGuestGreeting}
          onExpand={() => {
            if (!guestName.trim()) {
              setNameError("Please enter your name to start the 60-second alignment.");
              return;
            }
            setNameError(null);
            setExpanded(true);
            window.setTimeout(() => {
              streamRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 120);
          }}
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
                <InviteeOnboardingStream
                  trip={trip}
                  guestName={guestName}
                  guestEmail={guestEmail}
                  guestGreeting={guestGreeting}
                  selectedDays={selectedDays}
                  localDestinations={localDestinations}
                  votedDestIds={votedDestIds}
                  budgetMaxPrivate={budgetMaxPrivate}
                  selectedVibes={selectedVibes}
                  customRestrictions={customRestrictions}
                  addingRestriction={addingRestriction}
                  restrictionInput={restrictionInput}
                  copiedSummary={copiedSummary}
                  refineNotes={refineNotes}
                  onboardedCount={onboardedCount}
                  dateSummary={dateSummary}
                  topPicksLabel={topPicksLabel}
                  onToggleDay={(day) =>
                    setSelectedDays((prev) =>
                      prev.includes(day)
                        ? prev.filter((d) => d !== day)
                        : [...prev, day].sort((a, b) => a - b)
                    )
                  }
                  onToggleVote={(id) =>
                    setVotedDestIds((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                    )
                  }
                  onAddWildcard={(name) => {
                    const newId = `dest_wildcard_${Date.now()}`;
                    setLocalDestinations((prev) => [
                      ...prev,
                      { id: newId, name, subRegion: "Your Wildcard Pick", highlightIcon: "sunny", highlightText: "Added during 60s quiz", summaryLine: `Suggested by ${guestName.trim() || "Guest"}`, estimatedCostPerPerson: trip.budgetRule.targetRangeMax, fitLabel: "Wildcard", votes: 0, aiSuggested: false },
                    ]);
                    setVotedDestIds((prev) => [...prev, newId]);
                    setCustomDestinations((prev) => [...prev, name]);
                  }}
                  onBudgetChange={setBudgetMaxPrivate}
                  onToggleVibe={(id) =>
                    setSelectedVibes((prev) =>
                      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                    )
                  }
                  onSetAddingRestriction={setAddingRestriction}
                  onRestrictionInputChange={setRestrictionInput}
                  onAddRestriction={() => {
                    if (!restrictionInput.trim()) return;
                    setCustomRestrictions((prev) => [...prev, restrictionInput.trim()]);
                    setRestrictionInput("");
                    setAddingRestriction(false);
                  }}
                  onCopySummary={async () => {
                    const ok = await copyToClipboard(
                      `${guestName.trim() || "Guest"} joined ${trip.title}: ${dateSummary}, voted ${topPicksLabel || trip.title}`
                    );
                    if (ok) {
                      setCopiedSummary(true);
                      window.setTimeout(() => setCopiedSummary(false), 2000);
                    }
                  }}
                  onCommitOnboarding={commitOnboarding}
                  onRefine={(text) => {
                    let ai =
                      "Updated your private onboarding preferences and re-synced group consensus!";
                    const budgetMatch = text.match(/(?:€|\$|£|budget|max)\s*(\d{3,5})/i);
                    if (budgetMatch) {
                      const val = Math.min(2000, Math.max(400, Number(budgetMatch[1])));
                      setBudgetMaxPrivate(val);
                      ai = `Encrypted budget ceiling updated to €${val.toLocaleString("en-US")}/pp (still 100% private to you & Facie AI).`;
                    }
                    setRefineNotes((prev) => [...prev, { id: `r_${Date.now()}`, user: text, ai }]);
                  }}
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
