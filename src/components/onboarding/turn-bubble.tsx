"use client";

import type { ReactNode } from "react";
import { BadgeCheck, CheckCircle2, User } from "lucide-react";

interface UserBubbleProps {
  label: string;
  content: string;
  verified?: boolean;
}

export function UserTurnBubble({ label, content, verified }: UserBubbleProps) {
  return (
    <div className="flex justify-end">
      <div className="max-w-md sm:max-w-lg bg-surface-sandstone/80 text-on-surface rounded-2xl rounded-tr-sm px-4 py-3 shadow-xs border border-border-stone/60">
        <div className="text-[11px] font-semibold text-on-surface-variant mb-0.5 flex items-center gap-1.5 justify-end">
          <span>{label}</span>
          {verified ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
          ) : (
            <User className="w-3.5 h-3.5" />
          )}
        </div>
        <p className="text-sm text-on-surface leading-relaxed">&ldquo;{content}&rdquo;</p>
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
    <div className="flex items-start gap-3">
      <div
        className={`w-8 h-8 rounded-xl text-white shrink-0 flex items-center justify-center font-display font-bold text-xs shadow-sm ${
          highlight ? "bg-primary shadow-md" : "bg-primary-container"
        }`}
      >
        F
      </div>
      <div
        className={`flex-1 rounded-2xl rounded-tl-sm p-4 sm:p-5 ${
          highlight
            ? "bg-surface-container-lowest border-2 border-secondary-container shadow-md"
            : "bg-surface-bright border border-border-stone/70 shadow-xs"
        }`}
      >
        {!highlight && (
          <div className="flex items-center justify-between mb-2 gap-2">
            <span className="font-display text-[15px] font-semibold text-on-surface flex items-center gap-1.5">
              <span>Facie Copilot</span>
              <BadgeCheck className="w-4 h-4 text-secondary" />
            </span>
            <span className="text-[11px] font-semibold text-on-surface-variant tracking-wide">
              {turnLabel}
            </span>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
