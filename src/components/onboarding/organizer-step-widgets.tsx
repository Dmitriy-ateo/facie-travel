"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Coffee,
  Copy,
  Eye,
  Landmark,
  Mail,
  MessageCircle,
  Minus,
  Mountain,
  PartyPopper,
  Plus,
  Shield,
  Smartphone,
  Timer,
  Utensils,
  Users,
  Waves,
  Wine,
} from "lucide-react";
import type { ReactNode } from "react";
import type { OrganizerDraft } from "@/lib/organizer-agent";

const VIBE_OPTIONS: ReadonlyArray<{
  tag: string;
  subtitle: string;
  icon: () => ReactNode;
}> = [
  { tag: "Beach & Coastal", subtitle: "Sun, sea & coves", icon: () => <Waves className="w-4 h-4" /> },
  { tag: "Food & Wine", subtitle: "Local tables & markets", icon: () => <Utensils className="w-4 h-4" /> },
  { tag: "Hiking & Nature", subtitle: "Trails & scenic views", icon: () => <Mountain className="w-4 h-4" /> },
  { tag: "Culture & Cities", subtitle: "Old towns & museums", icon: () => <Landmark className="w-4 h-4" /> },
  { tag: "Relaxed Pace", subtitle: "Slow mornings & cafés", icon: () => <Coffee className="w-4 h-4" /> },
  { tag: "Nightlife & Bars", subtitle: "Rooftops & late nights", icon: () => <Wine className="w-4 h-4" /> },
];

const GROUP_PRESETS = [2, 4, 6, 8];

const AVATAR_TONES = [
  "bg-primary text-white",
  "bg-secondary text-white",
  "bg-warning-ochre text-white",
  "bg-tertiary-container text-white",
  "bg-primary-container text-white",
  "bg-on-surface text-white",
];

function getCrewGuidance(groupSize: number): string {
  if (groupSize <= 4) return "Small group · Floor-bound cap protects everyone's comfort zone";
  if (groupSize <= 8) return "Sweet-spot crew · Great for shared villas & group rates";
  return "Big expedition · Facie keeps consensus voting & cost splits effortless";
}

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
  const visibleAvatars = Math.min(groupSize, 6);
  const overflowCount = Math.max(0, groupSize - visibleAvatars);

  return (
    <div className="space-y-4">
      {/* Crew Size Card */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-5 ring-1 ring-border-stone/70 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2 shrink-0" aria-hidden="true">
              {Array.from({ length: visibleAvatars }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-8 h-8 rounded-full text-[11px] font-bold flex items-center justify-center ring-2 ring-surface-container-lowest ${
                    AVATAR_TONES[idx % AVATAR_TONES.length]
                  }`}
                >
                  {idx === 0 ? "You" : `F${idx}`}
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="w-8 h-8 rounded-full bg-surface-sandstone text-on-surface text-[11px] font-bold flex items-center justify-center ring-2 ring-surface-container-lowest">
                  +{overflowCount}
                </span>
              )}
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-on-surface flex items-center gap-1.5">
                <Users className="w-4 h-4 text-secondary" />
                <span>How many travelers?</span>
              </h3>
              <p className="text-[11px] text-on-surface-variant mt-0.5">
                {getCrewGuidance(groupSize)}
              </p>
            </div>
          </div>

          {/* Crisp single-line stepper */}
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              type="button"
              disabled={disabled || groupSize <= 2}
              onClick={() => onChangeSize(Math.max(2, groupSize - 1))}
              aria-label="Decrease group size"
              className="w-9 h-9 rounded-full ring-1 ring-border-stone bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-sandstone transition-colors disabled:opacity-35"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-display text-base font-bold text-on-surface min-w-[92px] text-center whitespace-nowrap tabular-nums">
              {groupSize} {groupSize === 1 ? "person" : "travelers"}
            </span>
            <button
              type="button"
              disabled={disabled || groupSize >= 12}
              onClick={() => onChangeSize(Math.min(12, groupSize + 1))}
              aria-label="Increase group size"
              className="w-9 h-9 rounded-full ring-1 ring-border-stone bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-sandstone transition-colors disabled:opacity-35"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick-select presets */}
        {!disabled && (
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-surface-container">
            <span className="text-[11px] font-semibold text-on-surface-variant mr-1">
              Quick pick:
            </span>
            {GROUP_PRESETS.map((size) => {
              const isSelected = groupSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onChangeSize(size)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all tabular-nums ${
                    isSelected
                      ? "bg-primary text-white shadow-xs"
                      : "bg-surface-container-low text-on-surface-variant hover:bg-surface-sandstone hover:text-on-surface"
                  }`}
                >
                  {size} travelers
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Visual Vibe Card Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-on-surface-variant">
            Pick your group&apos;s travel vibe (select as many as fit):
          </span>
          <span className="text-[11px] font-bold text-secondary tabular-nums">
            {vibeTags.length} selected
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {VIBE_OPTIONS.map((vibe) => {
            const active = vibeTags.includes(vibe.tag);
            return (
              <button
                key={vibe.tag}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => onToggleVibe(vibe.tag)}
                className={`group relative flex items-start gap-2.5 p-3 rounded-2xl text-left transition-all disabled:cursor-default ${
                  active
                    ? "bg-secondary/10 ring-2 ring-secondary shadow-xs"
                    : "bg-surface-container-lowest ring-1 ring-border-stone/70 hover:ring-secondary/50 hover:bg-surface-container-low/50"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? "bg-secondary text-white"
                      : "bg-surface-sandstone/80 text-on-surface-variant group-hover:text-secondary"
                  }`}
                >
                  {vibe.icon()}
                </span>
                <div className="min-w-0 flex-1 pr-4">
                  <div className="text-xs font-bold text-on-surface leading-snug">
                    {vibe.tag}
                  </div>
                  <div className="text-[11px] text-on-surface-variant leading-tight mt-0.5">
                    {vibe.subtitle}
                  </div>
                </div>
                {active && (
                  <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-secondary text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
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
            className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-secondary text-white text-xs sm:text-sm font-semibold shadow-sm hover:bg-on-secondary-container hover:shadow transition-all"
          >
            <span>Confirm crew &amp; vibe</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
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
