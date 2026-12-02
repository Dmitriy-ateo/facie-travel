import type { DestinationCandidate, TravelWindow, TripRoom } from "./types";
import type { ActorIdentity } from "./trip-reducers";

export interface DraftRoomInput {
  slug: string;
  title: string;
  prompt: string;
  organizer: ActorIdentity;
  windows: TravelWindow[];
  destinations: DestinationCandidate[];
  allowDestinationWriteIns: boolean;
  expectedGroupSize?: number;
  budgetMin: number;
  budgetMax: number;
  currency?: string;
}

function formatDateRangeLabel(window?: TravelWindow): { label: string; nights: number } {
  if (!window) return { label: "Dates TBD", nights: 7 };
  const start = new Date(`${window.start}T00:00:00Z`);
  const end = new Date(`${window.end}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { label: window.label, nights: 7 };
  }
  const nights = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return {
    label: `${fmt.format(start)}–${fmt.format(end)}, ${start.getUTCFullYear()}`,
    nights,
  };
}

/**
 * Builds a clean new TripRoom from organizer setup without cloning seeded Sicily data.
 */
export function createDraftTripRoom(input: DraftRoomInput): TripRoom {
  const currency = input.currency || "EUR";
  const primaryWindow = input.windows.find((w) => w.locked) ?? input.windows[0];
  const { label: dateRangeLabel, nights } = formatDateRangeLabel(primaryWindow);
  const topDest = input.destinations[0];

  return {
    slug: input.slug,
    title: input.title,
    regionLabel: topDest?.subRegion || "Group Expedition",
    locationSummary: topDest?.name || input.title,
    dateRangeLabel,
    nightsCount: nights,
    synopsis: `Organized via Facie AI from prompt: "${input.prompt}"`,
    coverGradient: "from-[#1c5e56] via-[#006b5d] to-[#a13e27]",
    organizerId: input.organizer.userId,
    organizerName: input.organizer.name,
    hostNote: `Hey crew! Tap your dates, favorite destination, and private comfortable budget cap in 60 seconds so Facie can lock in ${input.title}.`,
    expectedGroupSize: input.expectedGroupSize ?? 5,
    status: "onboarding",
    currency,
    tripBriefPrompt: input.prompt,
    candidateWindows: input.windows,
    destinationCandidates: input.destinations,
    allowDestinationWriteIns: input.allowDestinationWriteIns,
    budgetRule: {
      mode: "floor_bound",
      currency,
      targetRangeMin: input.budgetMin,
      targetRangeMax: input.budgetMax,
      floorCapComputed: input.budgetMax,
      decisionWindowHours: 72,
    },
    participants: [
      {
        userId: input.organizer.userId,
        name: input.organizer.name,
        initials: input.organizer.initials,
        role: "organizer",
        roleBadge: "Organizer",
        depositPaid: 0,
        quizCompleted: true,
        selectedWindowIds: primaryWindow ? [primaryWindow.id] : [],
        availability: [],
        votedDestinationIds: topDest ? [topDest.id] : [],
        travelVibe: ["Balanced Pace"],
        dietaryTags: [],
        budgetMaxPrivate: input.budgetMax,
      },
    ],
    itinerary: [],
    bookings: [],
    transportLegs: [],
    polls: [],
    milestones: [
      {
        id: `ms_onboard_${input.slug}`,
        type: "open_vote",
        title: "Collect 60-second group alignment votes",
        description: "Share facie.to/join link with your friends to lock dates & destination.",
      },
    ],
    expenses: [],
    settlements: [],
    messages: [
      {
        id: `msg_init_${input.slug}`,
        scope: "room_chat",
        senderId: "ai_agent",
        senderName: "Facie AI",
        senderRole: "Co-organizer",
        timestampLabel: "Just now",
        content: `Trip room "${input.title}" is live! Share the invite link so everyone can submit dates and private floor-bound budgets.`,
      },
    ],
  };
}
