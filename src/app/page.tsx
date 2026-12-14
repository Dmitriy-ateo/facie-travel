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
    <>
      <PublicHeader />

      <main className="facie-ambient-canvas w-full flex-1 pt-16 flex flex-col items-center">
        <div
          className={`w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col flex-1 transition-all duration-300 ${
            started ? "py-5 sm:py-7 gap-4" : "justify-center py-12 sm:py-16 gap-8"
          }`}
        >
          {started ? (
            <h1 className="sr-only">{t("setupTitle")}</h1>
          ) : (
            <div className="text-center space-y-3.5 max-w-2xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-lowest/90 border border-border-stone/70 shadow-xs text-on-surface-variant text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>{t("badge")}</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-bold text-on-surface tracking-tight leading-[1.1]">
                {t("heroLead")}{" "}
                <span className="bg-gradient-to-r from-primary via-primary-container to-secondary bg-clip-text text-transparent">
                  {t("heroAccent")}
                </span>
              </h1>

              <p className="text-on-surface-variant text-sm sm:text-base leading-relaxed max-w-xl mx-auto">
                {t("heroSubtitle")}
              </p>
            </div>
          )}

          <OrganizerChatDialog started={started} onStartedChange={setStarted} />

          {!started && (
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-on-surface-variant/85">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-secondary" />
                {t("trustPrivateBudgets")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-primary" />
                {t("trustVotingLink")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-warning-ochre" />
                {t("trustNoAppStore")}
              </span>
            </div>
          )}
        </div>
      </main>

      <PublicFooter />
    </>
  );
}
