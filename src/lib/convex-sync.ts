import type { ConvexReactClient } from "convex/react";
import { makeFunctionReference } from "convex/server";
import type { GdprExportData } from "@convex/gdprHelpers";
import type { SettlementView } from "@convex/settlements";
import type { StayPropertyType, StaySearchResult } from "./affiliate/types";
import type { ConvexRoomSnapshot } from "./convex-mapper";
import type { ScheduleActivityInput, ScheduleActivityPatch } from "./schedule-planner";
import type { ConfirmStayInput, StayOptionInput, StayOptionPatch } from "./stay-shortlist";
import type { TransportLegInput, TransportLegPatch } from "./transport-helpers";
import type {
  BookingEditPatch,
  DestinationCandidate,
  ExpenseEditPatch,
  ScheduleCategory,
  ScheduleSlot,
  SettlementTransfer,
  TravelWindow,
  TripExpense,
  TripParticipant,
  TripRoom,
} from "./types";

export interface InvitePreviewPayload {
  tripId: string;
  inviteSlug: string;
  shortCode?: string;
  title: string;
  organizerName: string;
  hostNote?: string;
  expectedGroupSize: number;
  candidateWindows: TravelWindow[];
  destinationCandidates: DestinationCandidate[];
  allowDestinationWriteIns: boolean;
  budgetRule: {
    mode: "floor_bound";
    currency: string;
    targetRangeMin: number;
    targetRangeMax: number;
    decisionWindowHours: number;
  };
  onboardedFirstNames: string[];
}

export interface ConvexUserProfile {
  userId: string;
  email: string | null;
  name: string | null;
  paymentProvider: "revolut" | "wise" | "venmo" | "paypal" | null;
  paymentHandle: string | null;
  currency: string | null;
  locale?: "en" | "uk" | null;
}

export const getMeRef = makeFunctionReference<
  "query",
  Record<string, never>,
  ConvexUserProfile | null
>("users:getMe");

export const updateMyProfileRef = makeFunctionReference<
  "mutation",
  {
    name: string;
    paymentProvider?: "revolut" | "wise" | "venmo" | "paypal";
    paymentHandle?: string;
    currency?: string;
  },
  {
    name: string | null;
    paymentProvider: "revolut" | "wise" | "venmo" | "paypal";
    paymentHandle: string | null;
    currency: string;
  }
>("users:updateMyProfile");

export const updateLocaleRef = makeFunctionReference<
  "mutation",
  { locale: "en" | "uk" },
  { locale: "en" | "uk" }
>("users:updateLocale");

export const exportMyDataRef = makeFunctionReference<
  "query",
  Record<string, never>,
  GdprExportData
>("users:exportMyData");

export const deleteMyAccountRef = makeFunctionReference<
  "mutation",
  { confirmText: string },
  { deleted: boolean; deletedSoloTrips: number; anonymizedSharedTrips: number }
>("users:deleteMyAccount");

export const getInvitePreviewRef = makeFunctionReference<
  "query",
  { inviteSlug: string },
  InvitePreviewPayload | null
>("trips:getInvitePreview");

export const listMyTripsRef = makeFunctionReference<
  "query",
  Record<string, never>,
  ConvexRoomSnapshot[]
>("trips:listMyTrips");

export const deleteTripRef = makeFunctionReference<
  "mutation",
  { tripId: string },
  void
>("trips:deleteTrip");

export const archiveTripRef = makeFunctionReference<
  "mutation",
  { tripId: string },
  void
>("trips:archiveTrip");

export const restoreTripRef = makeFunctionReference<
  "mutation",
  { tripId: string; targetStatus?: "planning" | "settled" },
  void
>("trips:restoreTrip");

export const updateTripStatusRef = makeFunctionReference<
  "mutation",
  { tripId: string; status: "planning" | "booked" | "active" | "settled" | "archived" },
  void
>("trips:updateTripStatus");

export const ensureShortCodeRef = makeFunctionReference<
  "mutation",
  { tripId: string },
  string
>("trips:ensureShortCode");

export const createRoomRef = makeFunctionReference<
  "mutation",
  {
    inviteSlug: string;
    title: string;
    rawPrompt: string;
    currency: string;
    targetRangeMin: number;
    targetRangeMax: number;
    allowDestinationWriteIns: boolean;
    candidateWindows: TravelWindow[];
    destinationCandidates: DestinationCandidate[];
    organizerName?: string;
    expectedGroupSize?: number;
  },
  string
>("trips:createRoom");

export const submitOnboardingRef = makeFunctionReference<
  "mutation",
  {
    inviteSlug: string;
    name: string;
    email?: string;
    departureCity?: string;
    timezone?: string;
    selectedWindowIds: string[];
    availability: string[];
    votedDestinationIds: string[];
    travelVibe: string[];
    dietaryTags: string[];
    budgetMaxPrivate: number;
    customDestinations?: string[];
  },
  string
>("trips:submitOnboarding");

export const voteOnPollRef = makeFunctionReference<
  "mutation",
  { tripId: string; pollId: string; optionId: string },
  void
>("trips:voteOnPoll");

export const lockPollWinnerRef = makeFunctionReference<
  "mutation",
  { tripId: string; pollId: string; winningOptionId?: string },
  void
>("trips:lockPollWinner");

export const sendRoomMessageRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    content: string;
    audioFileId?: string;
    audioMimeType?: string;
    audioDurationSec?: number;
    transcript?: string;
  },
  void
>("messages:sendRoomMessage");

export const generateFileUploadUrlRef = makeFunctionReference<
  "mutation",
  { tripId: string },
  string
>("files:generateUploadUrl");

export const getPrivateFileUrlRef = makeFunctionReference<
  "query",
  { tripId: string; storageId: string },
  string | null
>("files:getFileUrl");

export const logExpenseRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    amount: number;
    currency: string;
    description: string;
    splitType: "equal" | "custom";
    taggedParticipantIds: string[];
  },
  string
>("expenses:logExpense");

export const flagDisputeRef = makeFunctionReference<
  "mutation",
  { tripId: string; expenseId: string; disputeNote: string },
  void
>("expenses:flagDispute");

export const resolveDisputeRef = makeFunctionReference<
  "mutation",
  { tripId: string; expenseId: string },
  void
>("expenses:resolveDispute");

export const askCoOrganizerRef = makeFunctionReference<
  "action",
  { tripId: string; prompt: string },
  { reply: string; source: "gateway" | "fallback" }
>("ai:askCoOrganizer");

export const searchStaysRef = makeFunctionReference<
  "action",
  {
    tripId: string;
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    propertyType?: StayPropertyType;
  },
  StaySearchResult
>("staysSearch:searchStays");

export const createWhitelabelSsoUrlRef = makeFunctionReference<
  "action",
  {
    tripId: string;
    fallbackPath?: string;
  },
  { url: string; sso: boolean }
>("staysSearch:createWhitelabelSsoUrl");

export const saveStayOptionRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    category?:
      | "accommodation"
      | "flight"
      | "train"
      | "bus"
      | "vehicle"
      | "transfer"
      | "activity"
      | "dining";
    title: string;
    provider?: string;
    status?: "proposed" | "confirmed";
    startDateIso?: string;
    endDateIso?: string;
    locationLabel?: string;
    totalCost: number;
    currency: string;
    nights?: number;
    guestCapacity?: number;
    propertyType?: string;
    rating?: number;
    reviewCount?: number;
    imageUrl?: string;
    amenities?: string[];
    freeCancellationUntilIso?: string;
    affiliateDealId?: string;
    externalUrl?: string;
    sourceType?: "ai_search" | "manual_search" | "custom_link";
    note?: string;
    bookingRef?: string;
    pnr?: string;
    metadata?: Record<string, string>;
    alsoLogExpense?: boolean;
  },
  string
>("bookings:saveStayOption");

export const updateStayOptionRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    bookingId: string;
    title?: string;
    provider?: string;
    locationLabel?: string;
    totalCost?: number;
    startDateIso?: string;
    endDateIso?: string;
    nights?: number;
    guestCapacity?: number;
    propertyType?: string;
    externalUrl?: string;
    freeCancellationUntilIso?: string;
  },
  void
>("bookings:updateStayOption");

export const removeStayOptionRef = makeFunctionReference<
  "mutation",
  { tripId: string; bookingId: string },
  void
>("bookings:removeStayOption");

export const voteStayOptionRef = makeFunctionReference<
  "mutation",
  { tripId: string; bookingId: string; vote: "up" | "down" | "clear" },
  void
>("bookings:voteStayOption");

export const addStayNoteRef = makeFunctionReference<
  "mutation",
  { tripId: string; bookingId: string; text: string },
  void
>("bookings:addStayNote");

export const deleteStayNoteRef = makeFunctionReference<
  "mutation",
  { tripId: string; bookingId: string; noteId: string },
  void
>("bookings:deleteStayNote");

export const confirmStayBookingRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    bookingId: string;
    bookingRef?: string;
    finalTotalCost?: number;
    freeCancellationUntilIso?: string;
    alsoLogExpense: boolean;
  },
  void
>("bookings:confirmStayBooking");

export const updateBookingRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    bookingId: string;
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
  },
  boolean
>("bookings:updateBooking");

export const cancelBookingRef = makeFunctionReference<
  "mutation",
  { tripId: string; bookingId: string },
  boolean
>("bookings:cancelBooking");

export const updateExpenseRef = makeFunctionReference<
  "mutation",
  { tripId: string; expenseId: string; description?: string; amount?: number },
  boolean
>("expenses:updateExpense");

export const deleteExpenseRef = makeFunctionReference<
  "mutation",
  { tripId: string; expenseId: string },
  boolean
>("expenses:deleteExpense");

export const getSettlementsRef = makeFunctionReference<
  "query",
  { tripId: string },
  SettlementView[]
>("settlements:getSettlements");

export const syncSettlementsRef = makeFunctionReference<
  "mutation",
  { tripId: string },
  SettlementView[]
>("settlements:syncSettlements");

export const setSettlementStatusRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    pairKey: string;
    nextStatus: "pending_confirmation" | "confirmed_received";
  },
  {
    pairKey: string;
    status: "pending_confirmation" | "confirmed_received";
    amountCents: number;
    slug: string;
  }
>("settlements:setSettlementStatus");

export const trackInviteOpenRef = makeFunctionReference<
  "mutation",
  { inviteSlug: string },
  void
>("funnel:trackInviteOpen");

/**
 * Replaces a room's computed settlements with the canonical server registry view
 * (status + slug + confirmed amount merged by stable `pairKey` on the server).
 * Roster names win over registry names so display renames stay fresh.
 */
export function mergeSettlementsFromServer(
  trip: TripRoom,
  views: readonly SettlementView[]
): SettlementTransfer[] {
  const nameByUserId = new Map(trip.participants.map((p) => [p.userId, p.name]));
  return views.map((view) => ({
    id: `settle_${view.pairKey}`,
    pairKey: view.pairKey,
    fromUserId: view.fromUserId,
    fromName: nameByUserId.get(view.fromUserId) ?? view.fromName,
    toUserId: view.toUserId,
    toName: nameByUserId.get(view.toUserId) ?? view.toName,
    amount: view.amountCents / 100,
    amountCents: view.amountCents,
    confirmedAmountCents: view.confirmedAmountCents,
    currency: view.currency,
    status: view.status,
    payLinkSlug: view.slug,
  }));
}

/**
 * Local seed/demo IDs start with prefixes like `trip_`, `poll_`, `exp_`.
 * Real Convex document IDs are opaque base32 strings without underscores.
 */
export function isConvexDocumentId(id: string | undefined): id is string {
  return Boolean(id && /^[a-z0-9]{16,40}$/i.test(id));
}

/**
 * Fires the server-side settlement sync (fire-and-forget) and adopts the canonical
 * registry list the mutation returns. No-op in seed/demo mode (no live Convex room).
 */
export function syncSettlementsToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  onSynced: (views: SettlementView[]) => void
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(syncSettlementsRef, { tripId: trip.convexId })
    .then(onSynced)
    .catch(() => undefined);
}

/**
 * Server-side two-phase settlement transition (RBAC re-validated on the backend).
 * Fire-and-forget: the local reducer has already applied the same transition optimistically.
 */
export function syncSettlementStatusToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  pairKey: string,
  nextStatus: "pending_confirmation" | "confirmed_received"
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(setSettlementStatusRef, { tripId: trip.convexId, pairKey, nextStatus })
    .catch(() => undefined);
}

/**
 * Invites the join page: records `invite_opened` once (server-side 1 h dedup absorbs
 * `useQuery` refires). Fire-and-forget telemetry only.
 */
export function syncInviteOpenToConvex(
  client: ConvexReactClient | null,
  inviteSlug: string
): void {
  if (!client || !inviteSlug) return;
  void client.mutation(trackInviteOpenRef, { inviteSlug }).catch(() => undefined);
}

/**
 * One-shot read of the server settlement registry for a room (used to hydrate status +
 * slug on room load). Resolves `null` in seed/demo mode or on failure so callers can
 * fall back to locally computed settlements.
 */
export async function fetchSettlementsFromConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined
): Promise<SettlementView[] | null> {
  if (!client || !isConvexDocumentId(trip?.convexId)) return null;
  try {
    return await client.query(getSettlementsRef, { tripId: trip.convexId });
  } catch {
    return null;
  }
}

export function syncRoomCreateToConvex(
  client: ConvexReactClient | null,
  room: TripRoom,
  onCreated: (tripId: string) => void
): void {
  if (!client) return;
  void client
    .mutation(createRoomRef, {
      inviteSlug: room.slug,
      title: room.title,
      rawPrompt: room.synopsis,
      currency: room.currency,
      targetRangeMin: room.budgetRule.targetRangeMin,
      targetRangeMax: room.budgetRule.targetRangeMax,
      allowDestinationWriteIns: room.allowDestinationWriteIns,
      candidateWindows: room.candidateWindows,
      destinationCandidates: room.destinationCandidates,
      organizerName: room.organizerName,
      expectedGroupSize: room.expectedGroupSize,
    })
    .then(onCreated)
    .catch(() => undefined);
}

export function syncOnboardingToConvex(
  client: ConvexReactClient | null,
  slug: string,
  participant: TripParticipant,
  customDestinations: string[]
): Promise<void> {
  if (!client) return Promise.resolve();
  if (typeof participant.budgetMaxPrivate !== "number") {
    return Promise.reject(new Error("Please set your private budget ceiling before joining."));
  }
  return client
    .mutation(submitOnboardingRef, {
      inviteSlug: slug,
      name: participant.name,
      email: participant.email,
      departureCity: participant.departureCity,
      timezone: participant.timezone,
      selectedWindowIds: participant.selectedWindowIds,
      availability: participant.availability,
      votedDestinationIds: participant.votedDestinationIds,
      travelVibe: participant.travelVibe,
      dietaryTags: participant.dietaryTags,
      budgetMaxPrivate: participant.budgetMaxPrivate,
      customDestinations: customDestinations.length > 0 ? customDestinations : undefined,
    })
    .then(() => undefined);
}

export function syncPollVoteToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  pollId: string,
  optionId: string
): void {
  if (client && isConvexDocumentId(trip?.convexId) && isConvexDocumentId(pollId)) {
    void client.mutation(voteOnPollRef, { tripId: trip.convexId, pollId, optionId }).catch(() => undefined);
  }
}

export function syncPollLockToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  pollId: string,
  winningOptionId?: string
): void {
  if (client && isConvexDocumentId(trip?.convexId) && isConvexDocumentId(pollId)) {
    void client
      .mutation(lockPollWinnerRef, { tripId: trip.convexId, pollId, winningOptionId })
      .catch(() => undefined);
  }
}

export interface VoiceMessageMeta {
  audioFileId?: string;
  audioMimeType?: string;
  audioDurationSec?: number;
  transcript?: string;
}

export function syncMessageToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  content: string,
  asAi: boolean,
  voice?: VoiceMessageMeta
): void {
  if (!asAi && client && isConvexDocumentId(trip?.convexId)) {
    void client
      .mutation(sendRoomMessageRef, {
        tripId: trip.convexId,
        content,
        ...(voice?.audioFileId
          ? {
              audioFileId: voice.audioFileId,
              audioMimeType: voice.audioMimeType,
              audioDurationSec: voice.audioDurationSec,
              transcript: voice.transcript,
            }
          : {}),
      })
      .catch(() => undefined);
  }
}

export async function uploadVoiceNoteToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  blob: Blob,
  mimeType: string
): Promise<string | null> {
  if (!client || !isConvexDocumentId(trip?.convexId)) return null;
  const uploadUrl = await client.mutation(generateFileUploadUrlRef, {
    tripId: trip.convexId,
  });
  const res = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": mimeType || "audio/webm" },
    body: blob,
  });
  if (!res.ok) {
    throw new Error("Could not upload voice recording to trip room storage.");
  }
  const data = (await res.json()) as { storageId?: string };
  return typeof data.storageId === "string" && data.storageId ? data.storageId : null;
}

export async function resolvePrivateFileUrl(
  client: ConvexReactClient | null,
  tripId: string | undefined,
  storageId: string | undefined
): Promise<string | null> {
  if (!client || !isConvexDocumentId(tripId) || !storageId) return null;
  return await client.query(getPrivateFileUrlRef, { tripId, storageId });
}

export function syncExpenseToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  expense: Omit<TripExpense, "id" | "incurredAt" | "status">
): void {
  if (client && isConvexDocumentId(trip?.convexId)) {
    void client
      .mutation(logExpenseRef, {
        tripId: trip.convexId,
        amount: expense.amount,
        currency: expense.currency,
        description: expense.description,
        splitType: expense.splitType,
        taggedParticipantIds: expense.taggedParticipantIds,
      })
      .catch(() => undefined);
  }
}

export function syncDisputeToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  expenseId: string,
  note?: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(expenseId)) return;
  if (note !== undefined) {
    void client
      .mutation(flagDisputeRef, { tripId: trip.convexId, expenseId, disputeNote: note })
      .catch(() => undefined);
  } else {
    void client
      .mutation(resolveDisputeRef, { tripId: trip.convexId, expenseId })
      .catch(() => undefined);
  }
}

export function syncProfileToConvex(
  client: ConvexReactClient | null,
  prefs: { name: string; paymentHandle?: string; currency?: string }
): void {
  if (!client) return;
  void client
    .mutation(updateMyProfileRef, {
      name: prefs.name,
      paymentHandle: prefs.paymentHandle,
      currency: prefs.currency,
    })
    .catch(() => undefined);
}

export function syncLocaleToConvex(
  client: ConvexReactClient | null,
  locale: "en" | "uk"
): void {
  if (!client) return;
  void client.mutation(updateLocaleRef, { locale }).catch(() => undefined);
}

export function syncDeleteTripToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined
): void {
  if (client && isConvexDocumentId(trip?.convexId)) {
    void client.mutation(deleteTripRef, { tripId: trip.convexId }).catch(() => undefined);
  }
}

export function syncArchiveTripToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined
): void {
  if (client && isConvexDocumentId(trip?.convexId)) {
    void client.mutation(archiveTripRef, { tripId: trip.convexId }).catch(() => undefined);
  }
}

export function syncRestoreTripToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  targetStatus: "planning" | "settled" = "settled"
): void {
  if (client && isConvexDocumentId(trip?.convexId)) {
    void client
      .mutation(restoreTripRef, { tripId: trip.convexId, targetStatus })
      .catch(() => undefined);
  }
}

export function syncTripStatusToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  status: "planning" | "booked" | "active" | "settled" | "archived"
): void {
  if (client && isConvexDocumentId(trip?.convexId)) {
    void client
      .mutation(updateTripStatusRef, { tripId: trip.convexId, status })
      .catch(() => undefined);
  }
}

export function syncEnsureShortCodeToConvex(
  client: ConvexReactClient | null,
  tripId: string | undefined
): void {
  if (client && isConvexDocumentId(tripId)) {
    void client.mutation(ensureShortCodeRef, { tripId }).catch(() => undefined);
  }
}

export function isTransientActionConnectionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /connection lost|in flight|websocket|network|failed to fetch/i.test(msg);
}

export function formatActionError(
  err: unknown,
  fallback: string,
  transientMessage = "Reconnected to your trip room — please tap again to retry."
): string {
  const raw = err instanceof Error ? err.message : "";
  if (!raw) return fallback;
  if (isTransientActionConnectionError(err)) {
    return transientMessage;
  }
  const cleaned = raw
    .replace(/^\[CONVEX [^\]]+\]\s*/i, "")
    .replace(/\s*Called by client\s*$/i, "")
    .trim();
  return cleaned || fallback;
}

export async function runActionWithReconnectRetry<T>(
  invoke: () => Promise<T>,
  options?: { maxElapsedMsForRetry?: number; retryDelayMs?: number }
): Promise<T> {
  const startedAt = Date.now();
  try {
    return await invoke();
  } catch (err) {
    if (!isTransientActionConnectionError(err)) throw err;
    const elapsedMs = Date.now() - startedAt;
    if (
      typeof options?.maxElapsedMsForRetry === "number" &&
      elapsedMs >= options.maxElapsedMsForRetry
    ) {
      throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, options?.retryDelayMs ?? 900));
    return invoke();
  }
}

export async function askCoOrganizerViaConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  prompt: string
): Promise<{ reply?: string; error?: string }> {
  if (!client || !isConvexDocumentId(trip?.convexId)) {
    return { error: "Sign in to a live Convex trip room to use Facie Co-Organizer AI." };
  }
  const tripId = trip.convexId;
  const startedAt = Date.now();
  try {
    const res = await runActionWithReconnectRetry(
      () => client.action(askCoOrganizerRef, { tripId, prompt }),
      { maxElapsedMsForRetry: 2500 }
    );
    if (!res?.reply) {
      return { error: "Facie AI returned an empty response. Please try again." };
    }
    return { reply: res.reply };
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const transientCopy =
      elapsedMs >= 2500
        ? "Connection refreshed while Facie was replying — wait a moment or ask again if no reply appears."
        : "Reconnected to your trip room — please tap again to retry.";
    return {
      error: formatActionError(
        err,
        "Facie AI could not respond right now. Please try again.",
        transientCopy
      ),
    };
  }
}

export async function searchStaysViaConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  params: {
    destination?: string;
    checkIn?: string;
    checkOut?: string;
    guests?: number;
    rooms?: number;
    propertyType?: StayPropertyType;
  }
): Promise<{ result?: StaySearchResult; error?: string }> {
  if (!client || !isConvexDocumentId(trip?.convexId)) {
    return { error: "offline" };
  }
  const tripId = trip.convexId;
  try {
    const result = await runActionWithReconnectRetry(() =>
      client.action(searchStaysRef, { tripId, ...params })
    );
    return { result };
  } catch (err) {
    return {
      error: formatActionError(err, "Could not search stays right now."),
    };
  }
}

const CLIENT_SAFE_GO_FALLBACK_PATTERN = /^\/api\/go\/[a-zA-Z0-9_-]{1,128}(\?src=[a-zA-Z0-9_-]{1,32})?$/;

export function sanitizeClientGoFallbackPath(rawPath: string | undefined): string {
  const trimmed = rawPath?.trim();
  if (trimmed && CLIENT_SAFE_GO_FALLBACK_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return "https://stays.facie.name";
}

export async function createWhitelabelSsoUrlViaConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  fallbackPath?: string
): Promise<{ url: string; sso: boolean }> {
  const safeFallback = sanitizeClientGoFallbackPath(fallbackPath);
  if (!client || !isConvexDocumentId(trip?.convexId)) {
    return { url: safeFallback, sso: false };
  }
  try {
    return await client.action(createWhitelabelSsoUrlRef, {
      tripId: trip.convexId,
      fallbackPath,
    });
  } catch {
    return { url: safeFallback, sso: false };
  }
}

export function syncSaveStayOptionToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  input: StayOptionInput
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(saveStayOptionRef, {
      tripId: trip.convexId,
      category: input.category,
      title: input.title,
      provider: input.provider,
      status: input.status,
      startDateIso: input.startDateIso,
      endDateIso: input.endDateIso,
      locationLabel: input.locationLabel,
      totalCost: input.totalCost,
      currency: input.currency || trip.currency,
      nights: input.nights,
      guestCapacity: input.guestCapacity,
      propertyType: input.propertyType,
      rating: input.rating,
      reviewCount: input.reviewCount,
      imageUrl: input.imageUrl,
      amenities: input.amenities,
      freeCancellationUntilIso: input.freeCancellationUntilIso,
      affiliateDealId: input.affiliateDealId,
      externalUrl: input.externalUrl,
      sourceType: input.sourceType,
      note: input.note,
      bookingRef: input.bookingRef,
      pnr: input.pnr,
      metadata: input.metadata,
      alsoLogExpense: input.alsoLogExpense,
    })
    .catch(() => undefined);
}

export function syncUpdateStayOptionToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string,
  patch: StayOptionPatch
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(updateStayOptionRef, { tripId: trip.convexId, bookingId, ...patch })
    .catch(() => undefined);
}

export function syncRemoveStayOptionToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(removeStayOptionRef, { tripId: trip.convexId, bookingId })
    .catch(() => undefined);
}

export function syncVoteStayOptionToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string,
  vote: "up" | "down" | "clear"
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(voteStayOptionRef, { tripId: trip.convexId, bookingId, vote })
    .catch(() => undefined);
}

export function syncAddStayNoteToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string,
  text: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(addStayNoteRef, { tripId: trip.convexId, bookingId, text })
    .catch(() => undefined);
}

export function syncDeleteStayNoteToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string,
  noteId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(deleteStayNoteRef, { tripId: trip.convexId, bookingId, noteId })
    .catch(() => undefined);
}

export function syncConfirmStayBookingToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string,
  input: ConfirmStayInput
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(confirmStayBookingRef, { tripId: trip.convexId, bookingId, ...input })
    .catch(() => undefined);
}

export function syncUpdateBookingToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string,
  patch: BookingEditPatch
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(updateBookingRef, { tripId: trip.convexId, bookingId, ...patch })
    .catch(() => undefined);
}

export function syncCancelBookingToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  bookingId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(bookingId)) return;
  void client
    .mutation(cancelBookingRef, { tripId: trip.convexId, bookingId })
    .catch(() => undefined);
}

export function syncUpdateExpenseToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  expenseId: string,
  patch: ExpenseEditPatch
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(expenseId)) return;
  void client
    .mutation(updateExpenseRef, { tripId: trip.convexId, expenseId, ...patch })
    .catch(() => undefined);
}

export function syncDeleteExpenseToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  expenseId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(expenseId)) return;
  void client
    .mutation(deleteExpenseRef, { tripId: trip.convexId, expenseId })
    .catch(() => undefined);
}

export async function exportMyDataFromConvex(
  client: ConvexReactClient | null
): Promise<GdprExportData | null> {
  if (!client) return null;
  return client.query(exportMyDataRef, {});
}

export async function deleteMyAccountViaConvex(
  client: ConvexReactClient | null,
  confirmText: string
): Promise<{ deleted: boolean; deletedSoloTrips: number; anonymizedSharedTrips: number } | null> {
  if (!client) return null;
  return client.mutation(deleteMyAccountRef, { confirmText });
}

const addScheduleActivityRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    id?: string;
    day: number;
    slot?: ScheduleSlot;
    time?: string;
    category: ScheduleCategory;
    title: string;
    description?: string;
    location?: string;
    estimatedCostPerPerson?: number;
    externalUrl?: string;
    bookingDealId?: string;
  },
  string | undefined
>("schedule:addActivity");

const updateScheduleActivityRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    day: number;
    activityId: string;
    targetDay?: number;
    slot?: ScheduleSlot;
    time?: string;
    category?: ScheduleCategory;
    title?: string;
    description?: string;
    location?: string;
    estimatedCostPerPerson?: number | null;
    externalUrl?: string;
  },
  void
>("schedule:updateActivity");

const removeScheduleActivityRef = makeFunctionReference<
  "mutation",
  { tripId: string; day: number; activityId: string },
  void
>("schedule:removeActivity");

const moveScheduleActivityRef = makeFunctionReference<
  "mutation",
  { tripId: string; fromDay: number; toDay: number; activityId: string; direction?: "up" | "down" },
  void
>("schedule:moveActivity");

const toggleScheduleVoteRef = makeFunctionReference<
  "mutation",
  { tripId: string; day: number; activityId: string },
  void
>("schedule:toggleActivityVote");

const toggleScheduleLockRef = makeFunctionReference<
  "mutation",
  { tripId: string; day: number; activityId: string },
  void
>("schedule:toggleActivityLock");

const updateScheduleDayMetaRef = makeFunctionReference<
  "mutation",
  { tripId: string; day: number; title?: string; locationTag?: string },
  void
>("schedule:updateDayMeta");

const updateTripDatesRef = makeFunctionReference<
  "mutation",
  { tripId: string; startIso: string; endIso: string },
  { startIso: string; endIso: string; dateRangeLabel: string; dayCount: number; nights: number }
>("schedule:updateTripDates");

export function syncAddScheduleActivityToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  input: ScheduleActivityInput
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(addScheduleActivityRef, { tripId: trip.convexId, ...input })
    .catch(() => undefined);
}

export function syncUpdateScheduleActivityToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  day: number,
  activityId: string,
  patch: ScheduleActivityPatch
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  const { day: targetDay, ...rest } = patch;
  void client
    .mutation(updateScheduleActivityRef, {
      tripId: trip.convexId,
      day,
      activityId,
      targetDay,
      ...rest,
    })
    .catch(() => undefined);
}

export function syncRemoveScheduleActivityToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  day: number,
  activityId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(removeScheduleActivityRef, { tripId: trip.convexId, day, activityId })
    .catch(() => undefined);
}

export function syncMoveScheduleActivityToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  params: { fromDay: number; toDay: number; activityId: string; direction?: "up" | "down" }
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(moveScheduleActivityRef, { tripId: trip.convexId, ...params })
    .catch(() => undefined);
}

export function syncToggleScheduleVoteToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  day: number,
  activityId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(toggleScheduleVoteRef, { tripId: trip.convexId, day, activityId })
    .catch(() => undefined);
}

export function syncToggleScheduleLockToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  day: number,
  activityId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(toggleScheduleLockRef, { tripId: trip.convexId, day, activityId })
    .catch(() => undefined);
}

export function syncUpdateScheduleDayMetaToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  day: number,
  patch: { title?: string; locationTag?: string }
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(updateScheduleDayMetaRef, { tripId: trip.convexId, day, ...patch })
    .catch(() => undefined);
}

export function syncUpdateTripDatesToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  startIso: string,
  endIso: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(updateTripDatesRef, { tripId: trip.convexId, startIso, endIso })
    .catch(() => undefined);
}

const addTransportLegRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    fromLabel: string;
    toLabel: string;
    distanceKm: number;
    durationMinutes: number;
    routeNotes?: string;
    tollOrParkingNote?: string;
  },
  string
>("transportLegs:addTransportLeg");

const updateTransportLegRef = makeFunctionReference<
  "mutation",
  {
    tripId: string;
    legId: string;
    fromLabel?: string;
    toLabel?: string;
    distanceKm?: number;
    durationMinutes?: number;
    routeNotes?: string;
    tollOrParkingNote?: string;
  },
  string
>("transportLegs:updateTransportLeg");

const deleteTransportLegRef = makeFunctionReference<
  "mutation",
  { tripId: string; legId: string },
  string
>("transportLegs:deleteTransportLeg");

export function syncAddTransportLegToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  input: TransportLegInput
): void {
  if (!client || !isConvexDocumentId(trip?.convexId)) return;
  void client
    .mutation(addTransportLegRef, { tripId: trip.convexId, ...input })
    .catch(() => undefined);
}

export function syncUpdateTransportLegToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  legId: string,
  patch: TransportLegPatch
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(legId)) return;
  void client
    .mutation(updateTransportLegRef, { tripId: trip.convexId, legId, ...patch })
    .catch(() => undefined);
}

export function syncDeleteTransportLegToConvex(
  client: ConvexReactClient | null,
  trip: TripRoom | undefined,
  legId: string
): void {
  if (!client || !isConvexDocumentId(trip?.convexId) || !isConvexDocumentId(legId)) return;
  void client
    .mutation(deleteTransportLegRef, { tripId: trip.convexId, legId })
    .catch(() => undefined);
}
