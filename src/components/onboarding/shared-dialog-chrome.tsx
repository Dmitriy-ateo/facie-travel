"use client";

import type { FormEvent, ReactNode } from "react";
import { Check, Lock, RotateCcw, Send, Sparkles } from "lucide-react";

export interface StepperItem {
  id: string;
  label: string;
  isOutcome?: boolean;
}

export function SharedDialogStepperHeader({
  title,
  steps,
  activeIdx,
  onReset,
}: {
  title: string;
  steps: ReadonlyArray<StepperItem>;
  activeIdx: number;
  onReset: () => void;
}) {
  return (
    <div className="px-5 sm:px-6 py-3.5 bg-surface-container-lowest/90 backdrop-blur-md border-b border-border-stone/50 flex items-center justify-between flex-wrap gap-3">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-secondary shadow-[0_0_0_4px_rgba(0,107,93,0.14)]" />
          <span className="font-display text-sm font-bold text-on-surface tracking-tight">
            {title}
          </span>
        </div>

        <ol className="hidden sm:flex items-center gap-1" aria-label={`${title} progress`}>
          {steps.map((s, idx) => {
            const done = idx < activeIdx || (s.isOutcome && idx === activeIdx);
            const current = idx === activeIdx && !s.isOutcome;
            return (
              <li key={s.id} className="flex items-center gap-1">
                {idx > 0 && (
                  <span
                    className={`w-3.5 h-px ${done || current ? "bg-secondary/50" : "bg-border-stone/70"}`}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    done
                      ? "bg-secondary-container/75 text-on-secondary-container"
                      : current
                        ? "bg-primary text-white shadow-xs"
                        : "text-on-surface-variant/75"
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3 stroke-[2.5]" />
                  ) : !s.isOutcome ? (
                    <span className="text-[10px] opacity-80">{idx + 1}</span>
                  ) : null}
                  <span>{s.label}</span>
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

export function SharedChatInputBar({
  inputId,
  srLabel,
  input,
  placeholder,
  disabled,
  helperText,
  privacyBadge,
  onInputChange,
  onSubmit,
}: {
  inputId: string;
  srLabel: string;
  input: string;
  placeholder: string;
  disabled?: boolean;
  helperText: string;
  privacyBadge: string;
  onInputChange: (v: string) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="px-5 sm:px-6 py-3 bg-surface-container-low/40 border-t border-border-stone/35"
    >
      <label htmlFor={inputId} className="sr-only">
        {srLabel}
      </label>
      <div className="relative flex items-center bg-surface-container-lowest/90 rounded-xl border border-outline-variant/70 focus-within:border-primary/60 transition-all">
        <Sparkles className="w-3.5 h-3.5 ml-3.5 text-on-surface-variant/70 shrink-0 pointer-events-none" />
        <input
          id={inputId}
          type="text"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-2.5 py-2 bg-transparent text-xs sm:text-[13px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={disabled || !input.trim()}
          className="mr-1 px-3 py-1.5 rounded-lg bg-surface-container text-on-surface text-xs font-semibold hover:bg-primary hover:text-white transition-all flex items-center gap-1 shrink-0 disabled:opacity-45 cursor-pointer"
        >
          <span>Send</span>
          <Send className="w-3 h-3" />
        </button>
      </div>
      <div className="mt-2 px-0.5 flex items-center justify-between text-[11px] text-on-surface-variant/75 gap-2">
        <span>{helperText}</span>
        <span className="text-secondary font-medium inline-flex items-center gap-1 shrink-0">
          <Lock className="w-3 h-3" /> {privacyBadge}
        </span>
      </div>
    </form>
  );
}

export interface VibeCardOption {
  id: string;
  label: string;
  subtitle: string;
  icon: () => ReactNode;
}

export function SharedVibeCardGrid({
  heading,
  options,
  selectedIds,
  disabled,
  onToggle,
}: {
  heading: string;
  options: ReadonlyArray<VibeCardOption>;
  selectedIds: string[];
  disabled?: boolean;
  onToggle: (id: string) => void;
}) {
  const validSelectedIds = selectedIds.filter((id) => options.some((o) => o.id === id));

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-on-surface-variant">{heading}</span>
        <span className="text-[11px] font-bold text-secondary tabular-nums">
          {validSelectedIds.length} selected
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {options.map((vibe) => {
          const active = selectedIds.includes(vibe.id);
          return (
            <button
              key={vibe.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => onToggle(vibe.id)}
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
                <div className="text-xs font-bold text-on-surface leading-snug">{vibe.label}</div>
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
  );
}
