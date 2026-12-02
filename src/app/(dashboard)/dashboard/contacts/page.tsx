"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import { useFacieStore } from "@/lib/store";

export default function ContactsPage() {
  const { trips } = useFacieStore();
  const uniquePeople = Array.from(
    new Map(
      trips.flatMap((t) => t.participants).map((p) => [p.userId, p])
    ).values()
  );

  return (
    <main className="w-full px-4 sm:px-8 py-6 max-w-5xl mx-auto flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-on-surface">Travel Crew</h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Friends who have traveled with you across Facie rooms. One-tap rebook ready.
          </p>
        </div>
        <Link
          href="/"
          className="px-4 py-2 rounded-lg bg-primary-container text-white text-xs font-semibold hover:bg-primary"
        >
          Plan With Crew
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {uniquePeople.map((person) => (
          <div
            key={person.userId}
            className="bg-surface-container-lowest p-4 rounded-xl border border-border-stone/40 shadow-sm flex items-center gap-3"
          >
            <div className="w-11 h-11 rounded-xl bg-primary text-white font-display font-bold flex items-center justify-center shrink-0">
              {person.initials}
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-on-surface truncate">
                {person.name}
              </div>
              <div className="text-xs text-on-surface-variant truncate">
                {person.departureCity || "EU"} • {person.roleBadge}
              </div>
            </div>
          </div>
        ))}
        {uniquePeople.length === 0 && (
          <div className="p-6 rounded-xl bg-surface-sandstone text-sm text-on-surface-variant flex items-center gap-2">
            <Users className="w-4 h-4" /> Invite friends to a room to build your travel crew.
          </div>
        )}
      </div>
    </main>
  );
}
