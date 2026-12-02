"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { OrganizerChatDialog } from "@/components/onboarding/organizer-chat-dialog";

export default function MainPage() {
  const [started, setStarted] = useState(false);

  return (
    <>
      <PublicHeader badgeText="AI Travel" pwaLabel="PWA Ready" />

      <main className="w-full flex-1 pt-16 flex flex-col items-center">
        <div
          className={`w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col flex-1 transition-all duration-300 ${
            started ? "py-5 gap-4" : "justify-center py-12 gap-6"
          }`}
        >
          <div className="text-center">
            {!started && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-fixed/60 border border-primary-container/30 text-on-primary-fixed text-[11px] font-semibold mb-4">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>Conversational group trip agent</span>
              </div>
            )}

            <h1
              className={`font-display text-on-surface font-bold tracking-tight transition-all ${
                started ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"
              }`}
            >
              Where are we heading?
            </h1>

            {!started && (
              <p className="mt-2 text-on-surface-variant text-sm sm:text-[15px] max-w-xl mx-auto">
                Chat with Facie step by step — where, when, who&apos;s coming, and your budget —
                and get a shareable 60-second group room link.
              </p>
            )}
          </div>

          <OrganizerChatDialog started={started} onStartedChange={setStarted} />
        </div>
      </main>

      <PublicFooter />
    </>
  );
}
