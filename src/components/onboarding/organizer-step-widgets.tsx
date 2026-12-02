"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  Mail,
  MessageCircle,
  Minus,
  PartyPopper,
  Plus,
  Shield,
  Smartphone,
  Timer,
  Users,
} from "lucide-react";
import type { OrganizerDraft } from "@/lib/organizer-agent";

const VIBE_CHIPS = [
  "Beach & Coastal",
  "Food & Wine",
  "Hiking & Nature",
  "Culture & Cities",
  "Relaxed Pace",
  "Nightlife & Bars",
];

export function GroupCrewWidget({
  groupSize,
  vibeTags,
  disabled,
  onChangeSize,
  onToggleVibe,
  onConfirm,
}: {
  groupSize: number;
  vibeTags: string[];
  disabled?: boolean;
  onChangeSize: (next: number) => void;
  onToggleVibe: (tag: string) => void;
  onConfirm: () => void;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-4 border border-border-stone space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-secondary" />
          <span className="text-xs font-semibold text-on-surface">How many travelers?</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled || groupSize <= 2}
            onClick={() => onChangeSize(Math.max(2, groupSize - 1))}
            aria-label="Decrease group size"
            className="w-7 h-7 rounded-lg border border-border-stone bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-sandstone disabled:opacity-40"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="font-display text-base font-bold text-on-surface w-16 text-center tabular-nums">
            {groupSize} {groupSize === 1 ? "person" : "friends"}
          </span>
          <button
            type="button"
            disabled={disabled || groupSize >= 12}
            onClick={() => onChangeSize(Math.min(12, groupSize + 1))}
            aria-label="Increase group size"
            className="w-7 h-7 rounded-lg border border-border-stone bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-sandstone disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div>
        <span className="text-[11px] font-semibold text-on-surface-variant block mb-2">
          Group travel vibe
        </span>
        <div className="flex flex-wrap gap-1.5">
          {VIBE_CHIPS.map((tag) => {
            const active = vibeTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                disabled={disabled}
                onClick={() => onToggleVibe(tag)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? "bg-secondary text-white"
                    : "bg-surface-sandstone text-on-surface-variant hover:bg-surface-container-high"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {!disabled && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors"
          >
            <span>Confirm crew &amp; vibe</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function BudgetRuleWidget({
  budgetMin,
  budgetMax,
  disabled,
  onChangeMax,
  onCreateRoom,
}: {
  budgetMin: number;
  budgetMax: number;
  disabled?: boolean;
  onChangeMax: (max: number) => void;
  onCreateRoom: () => void;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-4 border border-border-stone space-y-3.5">
      <div className="bg-surface-container-low rounded-lg p-3.5">
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-xs font-medium text-on-surface-variant">
            Target budget ceiling per person
          </span>
          <span className="font-display text-xl text-primary font-bold tabular-nums">
            €{budgetMin.toLocaleString("en-US")}–€{budgetMax.toLocaleString("en-US")}{" "}
            <span className="text-xs text-on-surface-variant font-normal">/ pp</span>
          </span>
        </div>
        <input
          type="range"
          min={400}
          max={3000}
          step={50}
          disabled={disabled}
          value={budgetMax}
          onChange={(e) => onChangeMax(Number(e.target.value))}
          aria-label="Target maximum budget per person"
          className="w-full accent-primary cursor-pointer"
        />
        <div className="flex justify-between mt-1 text-[11px] text-on-surface-variant tabular-nums">
          <span>€400</span>
          <span className="text-secondary font-semibold">Floor-Bound Rule (Self + AI only)</span>
          <span>€3,000</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="flex items-start gap-2">
          <Shield className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
          <p className="text-on-surface-variant leading-relaxed">
            Friends enter private caps; Facie anchors spending to the lowest comfortable threshold.
          </p>
        </div>
        <div className="flex items-start gap-2">
          <Timer className="w-4 h-4 text-warning-ochre shrink-0 mt-0.5" />
          <p className="text-on-surface-variant leading-relaxed">
            72-hour decision window with automated nudges so fares don&apos;t drift.
          </p>
        </div>
      </div>

      {!disabled && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onCreateRoom}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-colors"
          >
            <span>Create Trip Room &amp; Invite Link</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function RoomCreatedShareCard({
  draft,
  copied,
  onCopyInvite,
  onOpenWorkspace,
}: {
  draft: OrganizerDraft;
  copied: boolean;
  onCopyInvite: () => void;
  onOpenWorkspace: () => void;
}) {
  const inviteUrl = `https://facie.to/join/${draft.slug}`;
  const lockedCount = draft.windows.filter((w) => w.locked).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <PartyPopper className="w-5 h-5 text-secondary" />
          <span className="font-display text-base sm:text-lg font-bold text-on-surface">
            Your trip room is ready to share!
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary-container text-on-secondary-container">
          Live Room
        </span>
      </div>

      <div className="bg-surface-sandstone/60 rounded-xl p-4 border border-border-stone">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-secondary font-semibold">
              Active Trip Room
            </span>
            <h3 className="font-display text-lg font-bold text-on-surface">{draft.title}</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Room Link:{" "}
              <span className="font-mono text-on-surface font-medium">
                facie.to/join/{draft.slug}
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
              href={`https://wa.me/?text=${encodeURIComponent(`Let's plan ${draft.title}! Tap your dates & preferences in 60s: ${inviteUrl}`)}`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1 rounded-md bg-surface-container-lowest border border-border-stone text-[11px] font-semibold text-on-surface hover:text-secondary flex items-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              WhatsApp
            </a>
            <a
              href={`sms:&body=${encodeURIComponent(`Plan ${draft.title} in 60s: ${inviteUrl}`)}`}
              className="px-3 py-1 rounded-md bg-surface-container-lowest border border-border-stone text-[11px] font-semibold text-on-surface hover:text-secondary flex items-center gap-1"
            >
              <Smartphone className="w-3.5 h-3.5 text-sky-600" />
              iMessage
            </a>
            <a
              href={`mailto:?subject=${encodeURIComponent(`Join our trip: ${draft.title}`)}&body=${encodeURIComponent(`Tap your dates & private budget ceiling in 60s: ${inviteUrl}`)}`}
              className="px-3 py-1 rounded-md bg-surface-container-lowest border border-border-stone text-[11px] font-semibold text-on-surface hover:text-secondary flex items-center gap-1"
            >
              <Mail className="w-3.5 h-3.5 text-on-surface-variant" />
              Email
            </a>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-surface-container-low border border-border-stone/60 text-left">
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Travelers
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5">
            {draft.groupSize} Friends
          </div>
        </div>
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Candidate Dates
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5">
            {lockedCount || draft.windows.length} Windows Active
          </div>
        </div>
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Destinations
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5">
            {draft.destinations.length} Curated {draft.allowWriteIns ? "(+ Write-ins)" : ""}
          </div>
        </div>
        <div>
          <span className="text-[10px] text-on-surface-variant uppercase font-semibold">
            Floor Target
          </span>
          <div className="text-xs font-semibold text-on-surface mt-0.5 tabular-nums">
            ≤ €{draft.budgetMax.toLocaleString("en-US")} / pp
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <Link
          href={`/join/${draft.slug}`}
          onClick={onOpenWorkspace}
          className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1.5"
        >
          <Eye className="w-4 h-4" />
          <span>Preview 60s Member Quiz</span>
        </Link>
        <Link
          href={`/dashboard/rooms/${draft.slug}`}
          onClick={onOpenWorkspace}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all hover:scale-[1.01]"
        >
          <span>Open Trip Workspace / Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
