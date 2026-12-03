"use client";

import type { ReactNode } from "react";
import { BadgeCheck, CheckCircle2, Sparkles } from "lucide-react";

interface UserBubbleProps {
  label: string;
  content: string;
  verified?: boolean;
}

export function UserTurnBubble({ label, content, verified }: UserBubbleProps) {
  return (
    <div className="flex justify-end facie-turn-enter">
      <div className="max-w-md sm:max-w-lg bg-surface-sandstone/75 text-on-surface rounded-2xl rounded-br-md px-4 py-3 ring-1 ring-border-stone/50">
        <div className="text-[11px] font-semibold text-on-surface-variant/85 mb-1 flex items-center gap-1.5 justify-end">
          <span>{label}</span>
          {verified && <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />}
        </div>
        <p className="text-sm text-on-surface leading-relaxed font-medium">{content}</p>
      </div>
    </div>
  );
}

interface CopilotTurnProps {
  turnLabel: string;
  highlight?: boolean;
  children: ReactNode;
}

export function CopilotTurnCard({ turnLabel, highlight, children }: CopilotTurnProps) {
  return (
    <div className="flex items-start gap-3.5 facie-turn-enter">
      <div
        className={`w-9 h-9 rounded-xl text-white shrink-0 flex items-center justify-center font-display font-bold text-sm shadow-sm mt-0.5 ${
          highlight
            ? "bg-gradient-to-br from-secondary to-tertiary-container shadow-md"
            : "bg-gradient-to-br from-primary to-primary-container"
        }`}
      >
        {highlight ? <Sparkles className="w-4 h-4" /> : "F"}
      </div>

      <div
        className={`flex-1 min-w-0 ${
          highlight
            ? "rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-surface-container-lowest via-surface-container-lowest to-secondary-container/20 ring-1 ring-secondary/30 shadow-md"
            : "pt-0.5"
        }`}
      >
        {!highlight && (
          <div className="flex items-center justify-between mb-2.5 gap-2">
            <span className="font-display text-sm font-bold text-on-surface flex items-center gap-1.5">
              <span>Facie Copilot</span>
              <BadgeCheck className="w-4 h-4 text-secondary" />
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low text-[11px] font-semibold text-on-surface-variant">
              {turnLabel}
            </span>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
