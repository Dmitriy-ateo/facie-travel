export type TripStatus =
  | "draft_setup"
  | "onboarding"
  | "consensus_reached"
  | "planning"
  | "booked"
  | "active"
  | "settled"
  | "archived";

export interface TravelWindow {
  id: string;
  label: string;
  start: string; // ISO YYYY-MM-DD
  end: string;   // ISO YYYY-MM-DD
  timezone: string;
  locked: boolean;
}

export interface DestinationCandidate {
  id: string;
  name: string;
  subRegion: string;
  highlightIcon: "sunny" | "restaurant" | "hiking" | "waves" | "wine";
  highlightText: string;
  summaryLine: string;
  estimatedCostPerPerson: number;
  fitLabel: string;
  votes: number;
  aiSuggested: boolean;
  proposedByUserId?: string;
}

export type ScheduleSlot = "morning" | "afternoon" | "evening" | "unscheduled";

export type ScheduleCategory =
  | "food"
  | "sightseeing"
  | "activity"
  | "transport"
  | "stay"
  | "downtime";

export interface ItineraryActivity {
  id: string;
  time: string;
  slot?: ScheduleSlot;
  category?: ScheduleCategory;
  status?: "proposed" | "locked";
  icon: string;
  title: string;
  description: string;
  location: string;
  estimatedCostPerPerson?: number;
  externalUrl?: string;
  createdByUserId?: string;
  createdByName?: string;
  upvoterIds?: string[];
  verifiedAt: number;
  freshnessStatus: "verified" | "unverified";
  bookingDealId?: string;
}

export interface ItineraryDay {
  day: number;
  dateLabel: string;
  isoDate: string;
  title: string;
  status: "locked" | "voting" | "tickets_held";
  statusBadge: string;
  locationTag: string;
  imageUrl?: string;
  linkedPollId?: string;
  activities: ItineraryActivity[];
}

export interface TripParticipant {
  userId: string;
  name: string;
  initials: string;
  email?: string;
  role: "organizer" | "member";
  roleBadge: string;
  departureCity?: string;
  timezone?: string;
  flightSummary?: string;
  flightConfirmed?: boolean;
  isDriver?: boolean;
  depositPaid: number;
  quizCompleted: boolean;
  selectedWindowIds: string[];
  availability: string[]; // ISO dates
  votedDestinationIds: string[];
  travelVibe: string[];
  dietaryTags: string[];
  // Confidential field — strictly masked for non-self callers in UI & queries
  budgetMaxPrivate?: number;
  budgetVisibility?: "self" | "masked";
  leftAt?: number;
}

export interface TripMessage {
  id: string;
  scope: "organizer_setup" | "member_onboarding" | "room_chat";
  senderId: string | "ai_agent";
  senderName: string;
  senderInitials?: string;
  senderRole: string;
  content: string;
  timestampLabel: string;
  messageType?: "text" | "voice";
  audioFileId?: string;
  audioMimeType?: string;
  audioDurationSec?: number;
  transcript?: string;
  cardType?:
    | "poll"
    | "poll_resolved"
    | "price_drop"
    | "ledger_update"
    | "group_intro"
    | "stay_search_results"
    | "booking_action"
    | "expense_action"
    | "trip_dates_action";
  cardPayload?: Record<string, unknown>;
}

export interface PollOption {
  id: string;
  label: string;
  priceDeltaPerPerson?: number;
  voterNames: string[];
  voterUserIds: string[];
}

export interface TripPoll {
  id: string;
  linkedDayNumber?: number;
  category: "activity" | "transport" | "accommodation" | "general";
  title: string;
  contextNote: string;
  aiRecommendedOptionId?: string;
  closingLabel: string;
  status: "open" | "locked";
  winningOptionId?: string;
  options: PollOption[];
}

export interface TripBookingNote {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: number;
}

export type TransportBookingCategory = "flight" | "train" | "bus" | "vehicle" | "transfer";

export interface TripBooking {
  id: string;
  category: "accommodation" | TransportBookingCategory | "activity" | "dining";
  title: string;
  provider: string;
  bookingRef: string;
  pnr?: string;
  status: "proposed" | "locked" | "confirmed" | "cancelled";
  checkInLabel: string;
  checkOutLabel?: string;
  startDateIso?: string;
  endDateIso?: string;
  locationLabel: string;
  totalCost: number;
  perPersonCost: number;
  currency: string;
  paidByUserId: string;
  paidByName: string;
  freeCancellationUntil?: string;
  freeCancellationUntilIso?: string;
  freeCancellationDaysLeft?: number;
  affiliateDealId?: string;
  externalUrl?: string;
  imageUrl?: string;
  rating?: number;
  reviewCount?: number;
  nights?: number;
  guestCapacity?: number;
  propertyType?: string;
  sourceType?: "ai_search" | "manual_search" | "custom_link";
  proposedByUserId?: string;
  proposedByName?: string;
  upvoterIds?: string[];
  downvoterIds?: string[];
  notes?: TripBookingNote[];
  priceCheckedAt?: number;
  qrCodeData?: string;
  amenities?: string[];
  hostName?: string;
  hostPhone?: string;
  /** Ledger row created when this booking was logged as an expense (client `exp_*` or Convex id); cost edits follow the expense. */
  linkedExpenseId?: string;
  metadata?: Record<string, string>;
}

export interface TransportLeg {
  id: string;
  order: number;
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  durationLabel: string;
  routeNotes: string;
  tollOrParkingNote: string;
}

export interface TripExpense {
  id: string;
  payerId: string;
  payerName: string;
  amount: number;
  currency: string;
  description: string;
  splitType: "equal" | "custom";
  taggedParticipantIds: string[];
  status: "logged" | "disputed" | "marked_paid" | "confirmed_received";
  disputeNote?: string;
  incurredAt: number;
  receiptAttached?: boolean;
}

export interface SettlementTransfer {
  /** Stable `settle_${fromUserId}__${toUserId}` — deliberately amount-free so recomputes keep identity. */
  id: string;
  /** Direction-aware registry key `${fromUserId}__${toUserId}` shared with the Convex `settlements` table. */
  pairKey: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amount: number; // major units (display)
  amountCents: number; // integer minor unit (canonical)
  /** Amount snapshot recorded when the creditor confirmed receipt (amount drift never resets status). */
  confirmedAmountCents?: number;
  currency: string;
  status: "pending" | "pending_confirmation" | "confirmed_received";
  /** Server registry slug backing `facie.to/pay` resolution; `undefined` until synced (link disabled). */
  payLinkSlug?: string;
}

export interface TripMilestone {
  id: string;
  type: "open_vote" | "poi_unverified" | "checkin_reminder" | "cancellation_deadline";
  title: string;
  description: string;
  badgeText?: string;
  linkedPollId?: string;
}

export interface TripRoom {
  convexId?: string;
  slug: string;
  shortCode?: string;
  title: string;
  regionLabel: string;
  locationSummary: string;
  dateRangeLabel: string;
  nightsCount: number;
  synopsis: string;
  coverGradient: string;
  organizerId: string;
  organizerName: string;
  hostNote: string;
  expectedGroupSize: number;
  status: TripStatus;
  currency: string;
  rating?: number;
  settledSummary?: string;
  tripBriefPrompt: string;
  candidateWindows: TravelWindow[];
  destinationCandidates: DestinationCandidate[];
  allowDestinationWriteIns: boolean;
  budgetRule: {
    mode: "floor_bound";
    currency: string;
    targetRangeMin: number;
    targetRangeMax: number;
    floorCapComputed: number;
    decisionWindowHours: number;
  };
  participants: TripParticipant[];
  itinerary: ItineraryDay[];
  bookings: TripBooking[];
  transportLegs: TransportLeg[];
  polls: TripPoll[];
  milestones: TripMilestone[];
  expenses: TripExpense[];
  settlements: SettlementTransfer[];
  messages: TripMessage[];
}

/** Fields a member (or the AI, via confirmation card) may change on a booking. Dates use ISO `YYYY-MM-DD`. */
export interface BookingEditPatch {
  title?: string;
  provider?: string;
  bookingRef?: string;
  pnr?: string;
  totalCost?: number;
  startDateIso?: string;
  endDateIso?: string;
  locationLabel?: string;
  freeCancellationUntilIso?: string;
  metadata?: Record<string, string>;
}

/** Fields a member (or the AI, via confirmation card) may change on an expense. */
export interface ExpenseEditPatch {
  description?: string;
  amount?: number;
}

/** AI-proposed booking mutation, rendered as an Apply/Dismiss confirmation card (never auto-applied). */
export interface BookingActionPayload {
  action: "update" | "cancel";
  bookingId: string;
  bookingTitle: string;
  /** Current room-visible values (labels, not ISO dates — the card renders them as-is). */
  current: {
    checkInLabel: string;
    checkOutLabel?: string;
    totalCost: number;
    currency: string;
    title?: string;
    provider?: string;
    bookingRef?: string;
    locationLabel?: string;
  };
  /** Proposed values; only provided keys are applied. Dates are ISO `YYYY-MM-DD`. */
  proposed: BookingEditPatch & { cancelReason?: string };
}

/** AI-proposed expense mutation, rendered as an Apply/Dismiss confirmation card (never auto-applied). */
export interface ExpenseActionPayload {
  action: "update" | "delete";
  expenseId: string;
  current: {
    description: string;
    amount: number;
    currency: string;
    payerName?: string;
  };
  proposed: ExpenseEditPatch;
}
