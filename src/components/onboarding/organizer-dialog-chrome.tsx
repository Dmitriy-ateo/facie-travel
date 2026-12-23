"use client";

import type { FormEvent } from "react";
import { AlertCircle, ArrowRight, Compass } from "lucide-react";
import {
  SharedChatInputBar,
  SharedDialogStepperHeader,
} from "@/components/onboarding/shared-dialog-chrome";
import { INTAKE_STEP_ORDER, type IntakeStep } from "@/lib/organizer-agent";

const STARTER_CHIPS = [
  "Warm beach in October · <€1.2k · 5 friends",
  "Ski chalet in Alps · Feb · 6 friends",
  "Japan foodie loop · 10 days · Nov",
];

const STEP_LABELS: Record<IntakeStep, string> = {
  where: "Where",
  when: "When",
  who: "Who",
  budget: "Budget",
  auth: "Verify",
  ready: "Room Ready",
};

const ORGANIZER_STEPS = INTAKE_STEP_ORDER.map((id) => ({
  id,
  label: STEP_LABELS[id],
  isOutcome: id === "ready",
}));

export function DialogProgressHeader({
  activeIdx,
  onReset,
}: {
  activeIdx: number;
  onReset: () => void;
}) {
  return (
    <SharedDialogStepperHeader
      title="Trip Setup"
      steps={ORGANIZER_STEPS}
      activeIdx={activeIdx}
      onReset={onReset}
    />
  );
}

export function DialogComposerForm({
  started,
  input,
  loading,
  error,
  placeholder,
  onInputChange,
  onSubmit,
  onStartChip,
}: {
  started: boolean;
  input: string;
  loading: boolean;
  error: string | null;
  placeholder: string;
  onInputChange: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
  onStartChip: (chip: string) => void;
}) {
  if (started) {
    return (
      <div>
        <SharedChatInputBar
          inputId="organizer-chat-input"
          srLabel="Describe your trip or answer Facie Agent"
          input={input}
          placeholder={placeholder}
          disabled={loading}
          helperText="Optional — use the controls above or ask Facie to tweak anything."
          privacyBadge="Private budgets · We never hold your money"
          onInputChange={onInputChange}
          onSubmit={onSubmit}
        />
        {error && (
          <div
            role="alert"
            className="mx-5 mb-4 px-3.5 py-2 rounded-xl bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="p-4 sm:p-5">
      <label htmlFor="organizer-chat-input" className="sr-only">
        Describe your trip or answer Facie Agent
      </label>
      <textarea
        id="organizer-chat-input"
        rows={3}
        value={input}
        onChange={(e) => onInputChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !loading && input.trim()) {
            e.preventDefault();
            onStartChip(input);
          }
        }}
        placeholder="e.g. 'Bratislava or Vienna after Dec 28 with family — 3 travelers, Christmas markets & walkable old town'"
        className="w-full bg-transparent resize-none border-0 px-2 py-1.5 text-[15px] text-on-surface placeholder:text-on-surface-variant/55 focus:ring-0 focus:outline-none leading-relaxed"
      />
      <div className="flex items-center justify-between pt-3 border-t border-border-stone/40 px-1 mt-2 gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant">
          <Compass className="w-4 h-4 text-secondary shrink-0" />
          <span className="hidden sm:inline">4 quick steps → shareable group room</span>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all hover:brightness-[1.03] active:scale-[0.98] disabled:opacity-60"
        >
          <span>{loading ? "Planning..." : "Start with Facie"}</span>
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 px-3.5 py-2 rounded-xl bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-4 pt-3.5 border-t border-border-stone/35 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold text-on-surface-variant/80 mr-0.5">
          Try an idea <span className="font-normal">(starts immediately):</span>
        </span>
        {STARTER_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onStartChip(chip)}
            className="px-3 py-1.5 rounded-full bg-surface-container-low/80 ring-1 ring-border-stone/60 text-on-surface text-xs font-medium hover:bg-surface-sandstone hover:ring-primary-container/50 transition-all cursor-pointer"
          >
            {chip}
          </button>
        ))}
      </div>
    </form>
  );
}
