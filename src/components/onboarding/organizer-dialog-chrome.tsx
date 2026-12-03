"use client";

import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Compass,
  Lock,
  RotateCcw,
  Send,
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
  ready: "Invite Link",
};

export function DialogProgressHeader({
  activeIdx,
  onReset,
}: {
  activeIdx: number;
  onReset: () => void;
}) {
  return (
    <div className="px-5 sm:px-6 py-3.5 bg-surface-container-lowest/90 backdrop-blur-md border-b border-border-stone/50 flex items-center justify-between flex-wrap gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-secondary shadow-[0_0_0_4px_rgba(0,107,93,0.14)]" />
          <span className="font-display text-sm font-bold text-on-surface tracking-tight">
            Trip Setup
          </span>
        </div>

        <ol className="hidden sm:flex items-center gap-1" aria-label="Setup progress">
          {INTAKE_STEP_ORDER.map((s, idx) => {
            const done = idx < activeIdx;
            const current = idx === activeIdx;
            return (
              <li key={s} className="flex items-center gap-1">
                {idx > 0 && (
                  <span
                    className={`w-3.5 h-px ${done ? "bg-secondary/50" : "bg-border-stone/70"}`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    done
                      ? "bg-secondary-container/60 text-on-secondary-container"
                      : current
                        ? "bg-primary text-white shadow-xs"
                        : "text-on-surface-variant/75"
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3 stroke-[2.5]" />
                  ) : (
                    <span className="text-[10px] opacity-80">{idx + 1}</span>
                  )}
                  <span>{STEP_LABELS[s]}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-sandstone/70 transition-colors"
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
      className={
        started
          ? "px-5 sm:px-6 py-4 bg-surface-container-low/55 border-t border-border-stone/45"
          : "p-4 sm:p-5"
      }
    >
      <label htmlFor="organizer-chat-input" className="sr-only">
        Describe your trip or answer Facie Agent
      </label>
      {started ? (
        <div className="relative flex items-center bg-surface-container-lowest rounded-2xl ring-1 ring-border-stone/80 shadow-xs focus-within:ring-2 focus-within:ring-secondary/60 transition-all">
          <Sparkles className="w-4 h-4 ml-4 text-secondary shrink-0 pointer-events-none" />
          <input
            id="organizer-chat-input"
            type="text"
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-3 bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/65 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="mr-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-all flex items-center gap-1.5 shrink-0 disabled:bg-surface-container disabled:text-on-surface-variant/60"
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
        </>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 px-3.5 py-2 rounded-xl bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!started ? (
        <div className="mt-4 pt-3.5 border-t border-border-stone/35 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-on-surface-variant/80 mr-0.5">
            Try an idea:
          </span>
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onStartChip(chip)}
              className="px-3 py-1.5 rounded-full bg-surface-container-low/80 ring-1 ring-border-stone/60 text-on-surface text-xs font-medium hover:bg-surface-sandstone hover:ring-primary-container/50 transition-all"
            >
              {chip}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-2.5 px-1 flex items-center justify-between text-[11px] text-on-surface-variant/80 gap-2">
          <span>Type naturally or click the controls above.</span>
          <span className="text-secondary font-semibold inline-flex items-center gap-1 shrink-0">
            <Lock className="w-3 h-3" /> Private &amp; non-custodial
          </span>
        </div>
      )}
    </form>
  );
}
