"use client";

import { useMemo } from "react";
import { RoomChatPanel } from "@/components/dashboard/room-chat-panel";
import { useFacieStore } from "@/lib/store";
import type { TripRoom } from "@/lib/types";

interface RoomRightRailProps {
  trip: TripRoom;
  variant?: "overview" | "participants" | "transport" | "schedule" | "bookings" | "expenses";
}

export function RoomRightRail({ trip }: RoomRightRailProps) {
  const {
    currentUser,
    voteOnPoll,
    lockPollWinner,
    addRoomMessage,
    askCoOrganizer,
    logExpense,
  } = useFacieStore();

  const activeParticipants = useMemo(
    () => trip.participants.filter((p) => !p.leftAt),
    [trip.participants]
  );
  const effectiveUserId =
    trip.participants.find((p) => p.budgetVisibility === "self")?.userId ?? currentUser.userId;
  const isOrganizer = trip.organizerId === effectiveUserId;

  return (
    <div className="flex flex-col">
      <RoomChatPanel
        key={trip.slug}
        trip={trip}
        currentUser={currentUser}
        effectiveUserId={effectiveUserId}
        isOrganizer={isOrganizer}
        onVote={(pollId, optionId) => voteOnPoll(trip.slug, pollId, optionId)}
        onLockWinner={(pollId) => lockPollWinner(trip.slug, pollId)}
        onSendMessage={(content, asAi) => addRoomMessage(trip.slug, content, asAi)}
        onAskCoOrganizer={(prompt) => askCoOrganizer(trip.slug, prompt)}
        onConfirmExpense={(draft) => {
          const activeIds = activeParticipants.map((p) => p.userId);
          logExpense(trip.slug, {
            payerId: effectiveUserId,
            payerName: currentUser.name,
            amount: draft.amount,
            currency: draft.currency,
            description: draft.description,
            splitType: "equal",
            taggedParticipantIds: activeIds.length > 0 ? activeIds : [effectiveUserId],
          });
        }}
      />
    </div>
  );
}
