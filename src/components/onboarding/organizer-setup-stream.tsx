"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  Lock,
  Mail,
  MessageCircle,
  PartyPopper,
  Shield,
  Smartphone,
  Timer,
} from "lucide-react";
import { CopilotTurnCard, UserTurnBubble } from "@/components/onboarding/turn-bubble";
import { CalendarWindowPicker } from "@/components/onboarding/widgets/calendar-window-picker";
import { DestinationCardGrid } from "@/components/onboarding/widgets/destination-card-grid";
import { RefineChatBar } from "@/components/onboarding/refine-chat-bar";
import type { DestinationCandidate, TravelWindow } from "@/lib/types";

export interface RefineTurn {
  id: string;
  userText: string;
  aiReply: string;
}

interface OrganizerSetupStreamProps {
  submittedPrompt: string;
  roomTitle: string;
  roomSlug: string;
  windows: TravelWindow[];
  selectedDays: number[];
  destinations: DestinationCandidate[];
  allowWriteIns: boolean;
  budgetMin: number;
  budgetMax: number;
  refineTurns: RefineTurn[];
  copied: boolean;
  onToggleDay: (day: number) => void;
  onToggleWindow: (winId: string) => void;
  onToggleWriteIns: (allowed: boolean) => void;
  onRemoveDestination: (id: string) => void;
  onAddDestination: (name: string) => void;
  onCopyInvite: () => void;
  onOpenWorkspace: () => void;
  onRefine: (text: string) => void;
}

function OrganizerShareCard({
  roomTitle,
  roomSlug,
  lockedCount,
  windowsCount,
  destinationsCount,
  allowWriteIns,
  budgetMax,
  copied,
  onCopyInvite,
  onOpenWorkspace,
}: {
  roomTitle: string;
  roomSlug: string;
  lockedCount: number;
  windowsCount: number;
  destinationsCount: number;
  allowWriteIns: boolean;
  budgetMax: number;
  copied: boolean;
  onCopyInvite: () => void;
  onOpenWorkspace: () => void;
}) {
  const inviteUrl = `https://facie.to/join/${roomSlug}`;

  return (
    <CopilotTurnCard turnLabel="Turn 5 · Ready" highlight>
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-secondary" />
          <span className="font-display text-base sm:text-lg font-bold text-on-surface">
            Your trip room is ready to share!
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-container text-on-secondary-container">
          Ready
        </span>
      </div>

      <p className="text-sm text-on-surface-variant mb-4">
        We&apos;ve packaged your criteria into a 60-second interactive voter link. Drop it into your
        group chat so friends can tap their preferences in one minute.
      </p>

      <div className="bg-surface-sandstone/60 rounded-xl p-4 border border-border-stone mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-secondary font-semibold">
              Active Trip Room
            </span>
            <h3 className="font-display text-lg font-bold text-on-surface">{roomTitle}</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Room Link:{" "}
              <span className="font-mono text-on-surface font-medium">
                facie.to/join/{roomSlug}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onCopyInvite}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-semibold transition-all shadow-sm active:scale-95 ${
              copied ? "bg-on-secondary-container" : "bg-secondary hover:bg-on-secondary-container"
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Copied!" : "Copy Invite Link"}</span>
          </button>
        </div>

        <div className="mt-3 pt-3 border-t border-border-stone/60 flex items-center justify-between flex-wrap gap-2">
          <span className="text-[11px] font-medium text-on-surface-variant">
            Instant share to chat:
          </span>
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Let's plan ${roomTitle}! Tap your dates & preferences in 60s: ${inviteUrl}`)}`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1 rounded-md bg-surface-container-lowest border border-border-stone text-[11px] font-semibold text-on-surface hover:text-secondary flex items-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              WhatsApp
            </a>
            <a
              href={`sms:&body=${encodeURIComponent(`Plan ${roomTitle} in 60s: ${inviteUrl}`)}`}
              className="px-3 py-1 rounded-md bg-surface-container-lowest border border-border-stone text-[11px] font-semibold text-on-surface hover:text-secondary flex items-center gap-1"
            >
              <Smartphone className="w-3.5 h-3.5 text-sky-600" />
              iMessage
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Join our trip: ${roomTitle}`)}&body=${encodeURIComponent(`Tap your dates & private budget ceiling in 60s: ${inviteUrl}`)}`}
              className="px-3 py-1 rounded-md bg-surface-container-lowest border border-border-stone text-[11px] font-semibold text-on-surface hover:text-secondary flex items-center gap-1"
            >
              <Mail className="w-3.5 h-3.5 text-on-surface-variant" />
              Email
            </a>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-surface-container-low border border-border-stone/60 mb-5 text-left">
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Candidate Dates
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5">
            {lockedCount || windowsCount} Windows Active
          </div>
        </div>
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Destinations
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5">
            {destinationsCount} Curated {allowWriteIns ? "(+ Write-ins)" : ""}
          </div>
        </div>
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Budget Target
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5 tabular-nums">
            ≤ €{budgetMax.toLocaleString("en-US")} / pp
          </div>
        </div>
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Quiz Duration
          </span>
          <div className="text-xs font-semibold text-secondary mt-0.5">60s (No upfront login)</div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <Link
          href={`/join/${roomSlug}`}
          onClick={onOpenWorkspace}
          className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1.5"
        >
          <Eye className="w-4 h-4" />
          <span>Preview 60s Member Quiz</span>
        </Link>
        <Link
          href={`/dashboard/rooms/${roomSlug}`}
          onClick={onOpenWorkspace}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all hover:scale-[1.01]"
        >
          <span>Open Trip Workspace / Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </CopilotTurnCard>
  );
}

export function OrganizerSetupStream(props: OrganizerSetupStreamProps) {
  const lockedCount = props.windows.filter((w) => w.locked).length;

  return (
    <div className="bg-surface-container-lowest/90 backdrop-blur-sm border border-border-stone rounded-2xl shadow-sm overflow-hidden flex flex-col flex-1 divide-y divide-surface-container">
      <div className="px-5 py-3.5 bg-surface-sandstone/40 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse" />
          <span className="font-display text-[15px] font-semibold text-on-surface">
            Interactive Trip Setup Session
          </span>
          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary-container text-on-secondary-container">
            {5 + props.refineTurns.length} Turns Active
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant">
          <Lock className="w-3.5 h-3.5" />
          <span>Non-custodial private room</span>
        </div>
      </div>

      <div className="p-4 sm:p-6 flex flex-col gap-6 flex-1">
        <UserTurnBubble label="You (Organizer)" content={props.submittedPrompt} />

        <CopilotTurnCard turnLabel="Turn 2 · Dates">
          <p className="text-sm text-on-surface mb-3">
            Love this plan! Let&apos;s start with candidate travel windows in trip-local time.
            Which periods work for your group&apos;s 60-second poll?
          </p>
          <CalendarWindowPicker
            mode="organizer"
            windows={props.windows}
            selectedDays={props.selectedDays}
            onToggleDay={props.onToggleDay}
            onToggleWindow={props.onToggleWindow}
          />
        </CopilotTurnCard>

        <CopilotTurnCard turnLabel="Turn 3 · Curated Destinations">
          <p className="text-sm text-on-surface mb-3">
            Based on your budget and seasonal weather, I curated {props.destinations.length} starter
            destinations for your group to vote on:
          </p>
          <DestinationCardGrid
            mode="organizer"
            destinations={props.destinations}
            allowWriteIns={props.allowWriteIns}
            onToggleWriteIns={props.onToggleWriteIns}
            onRemoveDestination={props.onRemoveDestination}
            onAddDestination={props.onAddDestination}
          />
        </CopilotTurnCard>

        <CopilotTurnCard turnLabel="Turn 4 · Budget & Consensus Rules">
          <p className="text-sm text-on-surface mb-3">
            To prevent uncomfortable money chats later, I configured our{" "}
            <strong>Floor-Bound Budget Rule</strong>:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface-container-lowest rounded-xl p-3.5 border border-border-stone">
            <div className="flex items-start gap-2.5">
              <Shield className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <div>
                <h4 className="font-display text-[13px] font-semibold text-on-surface">
                  Floor-Bound Rule (€{props.budgetMin.toLocaleString("en-US")}–€
                  {props.budgetMax.toLocaleString("en-US")})
                </h4>
                <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  Each friend enters their private comfortable max. Facie anchors trip spending to
                  the lowest common threshold—no one is priced out or exposed.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 sm:border-l sm:border-surface-container sm:pl-3">
              <Timer className="w-5 h-5 text-warning-ochre shrink-0 mt-0.5" />
              <div>
                <h4 className="font-display text-[13px] font-semibold text-on-surface">
                  72-Hour Decision Window
                </h4>
                <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  Automated 48h/72h nudges urge everyone to complete the 60s quiz before fares
                  shift, with organizer tie-break authority.
                </p>
              </div>
            </div>
          </div>
        </CopilotTurnCard>

        <OrganizerShareCard
          roomTitle={props.roomTitle}
          roomSlug={props.roomSlug}
          lockedCount={lockedCount}
          windowsCount={props.windows.length}
          destinationsCount={props.destinations.length}
          allowWriteIns={props.allowWriteIns}
          budgetMax={props.budgetMax}
          copied={props.copied}
          onCopyInvite={props.onCopyInvite}
          onOpenWorkspace={props.onOpenWorkspace}
        />

        {props.refineTurns.map((turn) => (
          <div key={turn.id} className="flex flex-col gap-4">
            <UserTurnBubble label="You (Refinement)" content={turn.userText} />
            <CopilotTurnCard turnLabel="Live Sync">
              <p className="text-sm text-on-surface">{turn.aiReply}</p>
            </CopilotTurnCard>
          </div>
        ))}
      </div>

      <RefineChatBar
        placeholder="Refine setup... e.g. 'Add Porto as 4th option' or 'Set budget to €1,200 max'"
        helperText="Ask Facie anything to tune dates, destinations, or floor-bound rules."
        onSubmit={props.onRefine}
      />
    </div>
  );
}
