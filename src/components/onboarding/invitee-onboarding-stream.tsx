"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Leaf,
  Lock,
  PartyPopper,
  Plus,
  Scale,
  Waves,
  Wine,
} from "lucide-react";
import { CopilotTurnCard, UserTurnBubble } from "@/components/onboarding/turn-bubble";
import { CalendarWindowPicker } from "@/components/onboarding/widgets/calendar-window-picker";
import { DestinationCardGrid } from "@/components/onboarding/widgets/destination-card-grid";
import { RefineChatBar } from "@/components/onboarding/refine-chat-bar";
import type { DestinationCandidate, TripRoom } from "@/lib/types";

const VIBE_OPTIONS = [
  { id: "Relax & Coastal", label: "Relax & Coastal", icon: Waves },
  { id: "Balanced Pace", label: "Balanced Pace", icon: Scale },
  { id: "Vegetarian", label: "Vegetarian", icon: Leaf },
  { id: "Wine & Foodie", label: "Wine & Foodie", icon: Wine },
];

interface InviteeOnboardingStreamProps {
  trip: TripRoom;
  guestName: string;
  guestEmail: string;
  guestGreeting: string;
  selectedDays: number[];
  localDestinations: DestinationCandidate[];
  votedDestIds: string[];
  budgetMaxPrivate: number;
  selectedVibes: string[];
  customRestrictions: string[];
  addingRestriction: boolean;
  restrictionInput: string;
  copiedSummary: boolean;
  refineNotes: { id: string; user: string; ai: string }[];
  onboardedCount: number;
  dateSummary: string;
  topPicksLabel: string;
  onToggleDay: (day: number) => void;
  onToggleVote: (id: string) => void;
  onAddWildcard: (name: string) => void;
  onBudgetChange: (val: number) => void;
  onToggleVibe: (id: string) => void;
  onSetAddingRestriction: (adding: boolean) => void;
  onRestrictionInputChange: (val: string) => void;
  onAddRestriction: () => void;
  onCopySummary: () => void;
  onCommitOnboarding: () => void;
  onRefine: (text: string) => void;
}

function InviteeCompletionCard({
  tripSlug,
  safeName,
  firstName,
  initials,
  dateSummary,
  topPick,
  dietaryList,
  selectedVibes,
  copiedSummary,
  onCopySummary,
  onCommitOnboarding,
}: {
  tripSlug: string;
  safeName: string;
  firstName: string;
  initials: string;
  dateSummary: string;
  topPick: string;
  dietaryList: string[];
  selectedVibes: string[];
  copiedSummary: boolean;
  onCopySummary: () => void;
  onCommitOnboarding: () => void;
}) {
  return (
    <CopilotTurnCard turnLabel="Complete" highlight>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-secondary" />
          <span className="font-display text-base sm:text-lg font-bold text-on-surface">
            You are all set! Welcome to the trip room
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-container text-on-secondary-container">
          Consensus Updated
        </span>
      </div>

      <p className="text-sm text-on-surface-variant mb-4">
        Your preferences have aligned with the group. {firstName}, you unlocked date consensus and
        strengthened {topPick} as a contender.
      </p>

      <div className="bg-surface-sandstone/60 rounded-xl p-4 border border-border-stone mb-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left mb-3">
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
              {selectedVibes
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

        <Link
          href={`/dashboard/rooms/${tripSlug}`}
          onClick={onCommitOnboarding}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all hover:scale-[1.01] active:scale-95"
        >
          <span>Go to Trip Workspace &amp; Live Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </CopilotTurnCard>
  );
}

export function InviteeOnboardingStream(props: InviteeOnboardingStreamProps) {
  const safeName = props.guestName.trim() || "Guest Traveler";
  const firstName = safeName.split(/\s+/)[0];
  const initials = safeName
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const topPick =
    props.topPicksLabel || props.localDestinations[0]?.name.split(",")[0] || props.trip.title;
  const dietaryList = [
    ...props.selectedVibes.filter((v) => v === "Vegetarian"),
    ...props.customRestrictions,
  ];
  const tz = props.trip.candidateWindows[0]?.timezone || "CET";

  return (
    <div className="bg-surface-container-lowest/90 backdrop-blur-sm border border-border-stone rounded-2xl shadow-sm overflow-hidden flex flex-col flex-1 divide-y divide-surface-container">
      <div className="px-5 py-3.5 bg-surface-sandstone/40 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse" />
          <span className="font-display text-[15px] font-semibold text-on-surface">
            60-Second Onboarding Session
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary-container text-on-secondary-container">
            5 Steps Synced
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
          <Lock className="w-3.5 h-3.5" />
          <span>Private encrypted voter</span>
        </div>
      </div>

      <div className="p-4 sm:p-6 flex flex-col gap-6 flex-1">
        <UserTurnBubble
          label={props.guestEmail.trim() ? `${safeName} (${props.guestEmail.trim()})` : safeName}
          content={props.guestGreeting}
          verified
        />

        <CopilotTurnCard turnLabel={`Turn 2 · Dates (${tz})`}>
          <p className="text-sm text-on-surface mb-3">
            Awesome, {firstName}! {props.trip.organizerName.split(" ")[0]} proposed{" "}
            {props.trip.candidateWindows.length} candidate travel windows. Tap the dates you can fly
            out or join the group:
          </p>
          <CalendarWindowPicker
            mode="invitee"
            windows={props.trip.candidateWindows}
            selectedDays={props.selectedDays}
            onToggleDay={props.onToggleDay}
            overlapSummary={`Aligned with ${props.onboardedCount} friends`}
          />
        </CopilotTurnCard>

        <CopilotTurnCard turnLabel="Turn 3 · Destination Voting">
          <p className="text-sm text-on-surface mb-3">
            Here are the {props.localDestinations.length} destinations shortlisted by{" "}
            {props.trip.organizerName.split(" ")[0]}. Upvote your favorites
            {props.trip.allowDestinationWriteIns ? " or write in a wildcard:" : ":"}
          </p>
          <DestinationCardGrid
            mode="invitee"
            destinations={props.localDestinations}
            allowWriteIns={props.trip.allowDestinationWriteIns}
            votedIds={props.votedDestIds}
            onToggleVote={props.onToggleVote}
            onAddDestination={props.onAddWildcard}
          />
        </CopilotTurnCard>

        <CopilotTurnCard turnLabel="Turn 4 · Budget Ceiling">
          <p className="text-sm text-on-surface mb-3">
            What is your comfortable maximum budget for flights + stays? We lock everyone to the
            lowest comfortable threshold.
          </p>
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-border-stone">
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-secondary-container/40 border border-secondary/20 mb-3">
              <Lock className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
              <p className="text-[11px] text-on-secondary-container leading-relaxed">
                <strong>100% Private (Self + AI only).</strong> Your number is NEVER shown to
                friends or raw in chat.
              </p>
            </div>
            <div className="bg-surface-container-low rounded-lg p-3.5">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-xs font-medium text-on-surface-variant">
                  Your comfortable max ceiling
                </span>
                <span className="font-display text-2xl text-primary font-bold tabular-nums">
                  €{props.budgetMaxPrivate.toLocaleString("en-US")}{" "}
                  <span className="text-xs text-on-surface-variant font-normal">/ person</span>
                </span>
              </div>
              <input
                type="range"
                min={400}
                max={2000}
                step={50}
                value={props.budgetMaxPrivate}
                onChange={(e) => props.onBudgetChange(Number(e.target.value))}
                aria-label="Private maximum budget per person"
                className="w-full accent-primary cursor-pointer"
              />
              <div className="flex justify-between mt-1 text-[11px] text-on-surface-variant tabular-nums">
                <span>€400</span>
                <span className="text-secondary font-semibold">
                  Group target: €{props.trip.budgetRule.targetRangeMin.toLocaleString("en-US")}–€
                  {props.trip.budgetRule.targetRangeMax.toLocaleString("en-US")}
                </span>
                <span>€2,000</span>
              </div>
            </div>
          </div>
        </CopilotTurnCard>

        <CopilotTurnCard turnLabel="Turn 5 · Vibe & Dietary">
          <p className="text-sm text-on-surface mb-3">
            Quick vibe check &amp; dietary needs for dinner reservations:
          </p>
          <div className="flex flex-wrap gap-2">
            {VIBE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = props.selectedVibes.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => props.onToggleVibe(opt.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    active
                      ? "bg-secondary text-white shadow-xs"
                      : "bg-surface-sandstone text-on-surface-variant hover:bg-surface-container-high"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
            {props.customRestrictions.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1.5 rounded-full bg-warning-ochre/15 text-warning-ochre text-xs font-semibold"
              >
                {tag}
              </span>
            ))}
            {props.addingRestriction ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={props.restrictionInput}
                  onChange={(e) => props.onRestrictionInputChange(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && props.onAddRestriction()}
                  placeholder="e.g. Gluten-free"
                  className="px-2.5 py-1 text-xs rounded-full border border-border-stone bg-surface-container-lowest focus:outline-none focus:border-secondary"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={props.onAddRestriction}
                  className="px-2.5 py-1 rounded-full bg-secondary text-white text-xs font-semibold"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => props.onSetAddingRestriction(true)}
                className="px-3 py-1.5 rounded-full bg-surface-sandstone text-on-surface-variant text-xs font-medium hover:bg-surface-container-high transition-colors inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add restriction
              </button>
            )}
          </div>
        </CopilotTurnCard>

        <InviteeCompletionCard
          tripSlug={props.trip.slug}
          safeName={safeName}
          firstName={firstName}
          initials={initials}
          dateSummary={props.dateSummary}
          topPick={topPick}
          dietaryList={dietaryList}
          selectedVibes={props.selectedVibes}
          copiedSummary={props.copiedSummary}
          onCopySummary={props.onCopySummary}
          onCommitOnboarding={props.onCommitOnboarding}
        />

        {props.refineNotes.map((r) => (
          <div key={r.id} className="flex flex-col gap-4">
            <UserTurnBubble label={safeName} content={r.user} />
            <CopilotTurnCard turnLabel="Preferences Synced">
              <p className="text-sm text-on-surface">{r.ai}</p>
            </CopilotTurnCard>
          </div>
        ))}
      </div>

      <RefineChatBar
        placeholder="Need to tweak your answers? Ask Facie to update availability or budget..."
        helperText={`Facie instantly re-syncs consensus with ${props.trip.organizerName.split(" ")[0]} and the group.`}
        onSubmit={props.onRefine}
      />
    </div>
  );
}
