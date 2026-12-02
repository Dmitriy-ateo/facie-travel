"use client";

import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Lock,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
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
  ready: "Link",
};

export function DialogProgressHeader({
  activeIdx,
  onReset,
}: {
  activeIdx: number;
  onReset: () => void;
}) {
  return (
    <div className="px-4 sm:px-5 py-3 bg-surface-sandstone/45 border-b border-surface-container flex items-center justify-between flex-wrap gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
        <span className="font-display text-sm font-semibold text-on-surface">
          Facie Trip Setup Agent
        </span>
        <div className="hidden sm:flex items-center gap-1 ml-1">
          {INTAKE_STEP_ORDER.map((s, idx) => (
            <span
              key={s}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                idx < activeIdx
                  ? "bg-secondary-container text-on-secondary-container"
                  : idx === activeIdx
                  ? "bg-primary text-white"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              {idx + 1}. {STEP_LABELS[s]}
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-surface-variant hover:text-primary transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Start over</span>
      </button>
    </div>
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
  return (
    <form
      onSubmit={onSubmit}
      className={`p-3 sm:p-4 ${
        started ? "bg-surface-sandstone/30 border-t border-surface-container" : ""
      }`}
    >
      <label htmlFor="organizer-chat-input" className="sr-only">
        Describe your trip or answer Facie Agent
      </label>
      {started ? (
        <div className="relative flex items-center gap-2">
          <Sparkles className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
          <input
            id="organizer-chat-input"
            type="text"
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-10 pr-24 py-2.5 bg-surface-container-lowest rounded-xl border border-border-stone text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary transition-all"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="absolute right-1.5 px-3 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors flex items-center gap-1 disabled:opacity-50"
          >
            <span>Send</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <>
          <textarea
            id="organizer-chat-input"
            rows={3}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                onStartChip(input);
              }
            }}
            placeholder="Tell Facie about your trip... e.g. 'Late October escape with 5 friends, warm water, under €1,300, good wine and easy hikes'"
            className="w-full bg-transparent resize-none border-0 p-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:ring-0 focus:outline-none"
          />
          <div className="flex items-center justify-between pt-2 border-t border-surface-container-low px-1 mt-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-on-surface-variant">
              <SlidersHorizontal className="w-4 h-4 text-secondary" />
              <span className="hidden sm:inline">Step-by-step AI intake → instant room link</span>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-60"
            >
              <span>{loading ? "Starting..." : "Start with Facie"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}

      {error && (
        <div
          role="alert"
          className="mt-2 px-3 py-1.5 rounded-lg bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!started ? (
        <div className="mt-3 pt-2.5 border-t border-surface-container-low flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider mr-1">
            Try:
          </span>
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onStartChip(chip)}
              className="px-2.5 py-1 rounded-full bg-surface-sandstone/70 border border-border-stone/70 text-on-surface text-[11px] font-semibold hover:bg-primary-fixed/50 hover:border-primary-container/40 transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-2 px-1 flex items-center justify-between text-[11px] text-on-surface-variant gap-2">
          <span>Answer in plain words or use the step controls above.</span>
          <span className="text-secondary font-semibold inline-flex items-center gap-1 shrink-0">
            <Lock className="w-3 h-3" /> Private &amp; non-custodial
          </span>
        </div>
      )}
    </form>
  );
}
