"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { PlaneTakeoff } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/layout/public-chrome";
import { InviteeChatDialog } from "@/components/onboarding/invitee-chat-dialog";
import { useFacieStore } from "@/lib/store";
import { SEED_TRIPS } from "@/lib/seed-data";

export default function InvitePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || "sicily-2026";
  const { getTripBySlug } = useFacieStore();
  const trip = useMemo(() => getTripBySlug(slug) ?? SEED_TRIPS[0], [getTripBySlug, slug]);
  const [started, setStarted] = useState(false);

  return (
    <>
      <PublicHeader
        badgeText="Onboarding"
        pwaLabel="Offline ready"
        secondaryLink={{ label: "Create Trip", href: "/" }}
      />

      <main className="w-full flex-1 pt-16 flex flex-col items-center bg-surface">
        <div
          className={`w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col flex-1 transition-all duration-300 ${
            started ? "py-5 gap-4" : "justify-center py-10 gap-6"
          }`}
        >
          <div className="text-center">
            {!started && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-fixed/60 border border-primary-container/30 text-on-primary-fixed text-[11px] font-semibold mb-4">
                <PlaneTakeoff className="w-3.5 h-3.5 text-primary" />
                <span>60-Second Group Alignment</span>
              </div>
            )}

            <h1
              className={`font-display text-on-surface font-bold tracking-tight transition-all ${
                started ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl"
              }`}
            >
              {trip.organizerName.split(" ")[0]} invited you to {trip.title}
            </h1>

            {!started && (
              <p className="mt-2 text-on-surface-variant text-sm sm:text-[15px] max-w-2xl mx-auto">
                {trip.dateRangeLabel} · Chat with Facie step by step in under a minute to align
                dates, destinations, and your private floor-bound budget cap.
              </p>
            )}
          </div>

          <InviteeChatDialog trip={trip} started={started} onStartedChange={setStarted} />
        </div>
      </main>

      <PublicFooter />
    </>
  );
}
