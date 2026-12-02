"use client";

import Link from "next/link";
import { ArrowRight, Bot, MessageSquare } from "lucide-react";
import { useFacieStore } from "@/lib/store";

export default function MessagesInboxPage() {
  const { trips } = useFacieStore();
  const activeRooms = trips.filter((t) => t.status !== "settled");

  return (
    <main className="w-full px-4 sm:px-8 py-6 max-w-4xl mx-auto flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-on-surface">Group Streams</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Jump straight into any active trip room&apos;s live Co-Organizer conversation and polls.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {activeRooms.map((trip) => {
          const lastMsg = trip.messages[trip.messages.length - 1];
          return (
            <Link
              key={trip.slug}
              href={`/dashboard/rooms/${trip.slug}`}
              className="bg-surface-container-lowest p-4 rounded-xl border border-border-stone/40 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary-container text-white flex items-center justify-center shrink-0">
                  {lastMsg?.senderId === "ai_agent" ? (
                    <Bot className="w-5 h-5" />
                  ) : (
                    <MessageSquare className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-on-surface">
                    {trip.title}
                  </div>
                  <p className="text-xs text-on-surface-variant truncate mt-0.5">
                    {lastMsg
                      ? `${lastMsg.senderName}: ${lastMsg.content}`
                      : "Trip room ready — open to chat with Facie AI"}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
            </Link>
          );
        })}
      </div>
    </main>
  );
}
