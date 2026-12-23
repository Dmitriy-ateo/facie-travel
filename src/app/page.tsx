"use client";

import { useState } from "react";
import { Lock, Sparkles, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { OrganizerChatDialog } from "@/components/onboarding/organizer-chat-dialog";

export default function MainPage() {
  const [started, setStarted] = useState(false);
  const t = useTranslations("home");

  return (
    <div className="facie-ambient-canvas min-h-dvh w-full flex flex-col">
      <PublicHeader />

      <main
        id="top"
        className={`w-full flex-1 flex flex-col items-center px-4 sm:px-6 ${
          started
            ? "py-5 sm:py-7 min-h-[calc(100dvh-4rem)]"
            : "justify-start pt-10 sm:pt-16 pb-12"
        }`}
      >
        <div
          className={`w-full max-w-4xl mx-auto flex flex-col transition-all duration-300 ${
            started ? "gap-4 flex-1" : "gap-7"
          }`}
        >
          {started ? (
            <h1 className="sr-only">{t("setupTitle")}</h1>
          ) : (
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant shadow-xs text-on-surface text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>{t("badge")}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold text-on-surface tracking-tight leading-[1.12] text-balance">
                {t("heroLead")}{" "}
                <span className="text-secondary">
                  {t("heroAccent")}
                </span>
              </h1>

              <p className="text-on-surface-variant text-sm sm:text-base leading-relaxed max-w-xl mx-auto text-pretty">
                {t("heroSubtitle")}
              </p>
            </div>
          )}

          <OrganizerChatDialog started={started} onStartedChange={setStarted} />

          {!started && (
            <div className="flex flex-col items-center gap-3.5">
              {/* 3-step visual room preview strip */}
              <div className="inline-flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-on-surface">
                <span className="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/80">
                  1 · Vote on spots
                </span>
                <span className="text-on-surface-variant/60" aria-hidden="true">→</span>
                <span className="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/80">
                  2 · Lock dates
                </span>
                <span className="text-on-surface-variant/60" aria-hidden="true">→</span>
                <span className="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/80">
                  3 · Private budget match
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-secondary shrink-0" />
                  {t("trustPrivateBudgets")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-primary shrink-0" />
                  {t("trustVotingLink")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-warning-ochre shrink-0" />
                  {t("trustNoAppStore")}
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
