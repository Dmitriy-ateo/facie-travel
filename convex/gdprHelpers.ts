export interface GdprExportData {
  exportedAt: number;
  profile: {
    userId: string;
    email: string | null;
    name: string | null;
  };
  memberships: Array<{
    tripId: string;
    role: string;
    name: string;
    email?: string;
    departureCity?: string;
    timezone?: string;
    flightSummary?: string;
    selectedWindowIds: string[];
    availability: string[];
    votedDestinationIds: string[];
    travelVibe: string[];
    dietaryTags: string[];
    budgetMaxPrivate: number;
    privateNotes?: string;
    leftAt?: number;
  }>;
  trips: Array<{
    tripId: string;
    title: string;
    inviteSlug: string;
    shortCode?: string;
    status: string;
    confirmedDestination?: string;
    confirmedDateRange?: { start: string; end: string };
    createdAt: number;
  }>;
  messages: Array<{
    tripId: string;
    scope: string;
    senderName: string;
    content: string;
    createdAt: number;
  }>;
  bookings: Array<{
    tripId: string;
    title: string;
    category: string;
    status: string;
    provider?: string;
    bookingRef?: string;
    locationLabel?: string;
    totalCost: number;
    currency: string;
    externalUrl?: string;
    createdAt: number;
  }>;
  expenses: Array<{
    tripId: string;
    amount: number;
    currency: string;
    description: string;
    status: string;
    incurredAt: number;
    payerId: string;
  }>;
}

export function isDeleteConfirmationValid(confirmText: string): boolean {
  return confirmText.trim().toUpperCase() === "DELETE";
}

export function isSoloTripForUser(
  tripParticipants: ReadonlyArray<{ userId: string }>,
  userKeys: ReadonlySet<string>
): boolean {
  if (tripParticipants.length === 0) return true;
  return tripParticipants.every((p) => userKeys.has(p.userId));
}

export function buildAnonymizedParticipantPatch(
  existingLeftAt: number | undefined,
  now: number
) {
  return {
    name: "Deleted user",
    email: undefined,
    avatarUrl: undefined,
    departureCity: undefined,
    flightSummary: undefined,
    privateNotes: undefined,
    budgetMaxPrivate: 0,
    leftAt: existingLeftAt ?? now,
  };
}
