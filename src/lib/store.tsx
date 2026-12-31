"use client";

import { useConvex, useQuery, type ConvexReactClient } from "convex/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { GdprExportData } from "@convex/gdprHelpers";
import { useFacieAuth } from "./auth-state";
import type { StayPropertyType, StaySearchResult } from "./affiliate/types";
import { mapConvexSnapshotToTripRoom } from "./convex-mapper";
import {
  askCoOrganizerViaConvex,
  createWhitelabelSsoUrlViaConvex,
  deleteMyAccountViaConvex,
  exportMyDataFromConvex,
  fetchSettlementsFromConvex,
  isConvexDocumentId,
  listMyTripsRef,
  mergeSettlementsFromServer,
  searchStaysViaConvex,
  syncAddScheduleActivityToConvex,
  syncAddStayNoteToConvex,
  syncArchiveTripToConvex,
  syncCancelBookingToConvex,
  syncConfirmStayBookingToConvex,
  syncDeleteExpenseToConvex,
  syncDeleteStayNoteToConvex,
  syncDeleteTripToConvex,
  syncDisputeToConvex,
  syncEnsureShortCodeToConvex,
  syncExpenseToConvex,
  syncLocaleToConvex,
  syncMessageToConvex,
  syncMoveScheduleActivityToConvex,
  syncOnboardingToConvex,
  syncPollLockToConvex,
  syncPollVoteToConvex,
  syncProfileToConvex,
  syncRemoveScheduleActivityToConvex,
  syncAddTransportLegToConvex,
  syncDeleteTransportLegToConvex,
  syncRemoveStayOptionToConvex,
  syncRestoreTripToConvex,
  syncTripStatusToConvex,
  syncRoomCreateToConvex,
  syncSaveStayOptionToConvex,
  syncSettlementStatusToConvex,
  syncSettlementsToConvex,
  syncToggleScheduleLockToConvex,
  syncToggleScheduleVoteToConvex,
  syncUpdateBookingToConvex,
  syncUpdateExpenseToConvex,
  syncUpdateScheduleActivityToConvex,
  syncUpdateScheduleDayMetaToConvex,
  syncUpdateStayOptionToConvex,
  syncUpdateTransportLegToConvex,
  syncUpdateTripDatesToConvex,
  syncVoteStayOptionToConvex,
} from "./convex-sync";
import { useRouter } from "next/navigation";
import { deriveAutoTripStatus } from "./trip-status";
import {
  isSupportedLocale,
  readLocaleCookie,
  writeLocaleCookie,
  type SupportedLocale,
} from "./i18n/config";
import {
  applyAddScheduleActivity,
  applyMoveScheduleActivity,
  applyRemoveScheduleActivity,
  applyToggleScheduleLock,
  applyToggleScheduleVote,
  applyUpdateScheduleActivity,
  applyUpdateScheduleDayMeta,
  applyUpdateTripDates,
  type ScheduleActivityInput,
  type ScheduleActivityPatch,
} from "./schedule-planner";
import {
  applyAddStayNote,
  applyConfirmStayBooking,
  applyDeleteStayNote,
  applyRemoveStayOption,
  applySaveStayOption,
  applyUpdateStayOption,
  applyVoteStayOption,
  buildLocalStaySearchFallback,
  type ConfirmStayInput,
  type StayOptionInput,
  type StayOptionPatch,
} from "./stay-shortlist";
import {
  applyAddTransportLeg,
  applyDeleteTransportLeg,
  applyUpdateTransportLeg,
  type TransportLegInput,
  type TransportLegPatch,
} from "./transport-helpers";
import {
  applyBookingCancellation,
  applyBookingCreation,
  applyBookingUpdate,
  applyExpenseDelete,
  applyExpenseDispute,
  applyExpenseDisputeResolution,
  applyExpenseLog,
  applyExpenseUpdate,
  applyMemberOnboarding,
  applyPollLock,
  applyPollVote,
  applyRoomMessage,
  applySettlementTransition,
} from "./trip-reducers";
import { isShortCode, matchesTripKey } from "./short-code";
import type {
  BookingEditPatch,
  ExpenseEditPatch,
  SettlementTransfer,
  TripBooking,
  TripExpense,
  TripParticipant,
  TripRoom,
} from "./types";

const STORAGE_KEY = "facie_travel_rooms_v2";
const USER_PREFS_KEY = "facie_user_prefs_v1";

export interface UserProfile {
  userId: string;
  name: string;
  initials: string;
  email: string;
  roleLabel: string;
  paymentHandle: string;
  defaultCurrency: string;
  locale?: SupportedLocale;
}

interface FacieStoreValue {
  syncMode: "convex" | "local";
  isTripsLoading: boolean;
  currentUser: UserProfile;
  trips: TripRoom[];
  getTripBySlug: (slug: string) => TripRoom | undefined;
  updateUserPreferences: (prefs: {
    name?: string;
    paymentHandle: string;
    defaultCurrency: string;
  }) => void;
  updateUserLocale: (locale: SupportedLocale) => void;
  createRoomFromOrganizerSetup: (room: TripRoom) => void;
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void;
  deleteTrip: (slug: string) => void;
  archiveTrip: (slug: string) => void;
  restoreTrip: (slug: string, targetStatus?: "planning" | "settled") => void;
  updateTripStatus: (
    slug: string,
    status: "planning" | "booked" | "active" | "settled" | "archived"
  ) => void;
  submitMemberOnboarding: (
    slug: string,
    participant: TripParticipant,
    customDestinations?: string[]
  ) => Promise<void>;
  voteOnPoll: (slug: string, pollId: string, optionId: string) => void;
  lockPollWinner: (slug: string, pollId: string, optionId?: string) => void;
  addRoomMessage: (
    slug: string,
    content: string,
    asAi?: boolean,
    voice?: {
      audioFileId?: string;
      audioMimeType?: string;
      audioDurationSec?: number;
      transcript?: string;
    }
  ) => void;
  askCoOrganizer: (slug: string, prompt: string) => Promise<{ error?: string }>;
  searchStays: (
    slug: string,
    params?: {
      destination?: string;
      checkIn?: string;
      checkOut?: string;
      guests?: number;
      rooms?: number;
      propertyType?: StayPropertyType;
    }
  ) => Promise<{ result?: StaySearchResult; error?: string }>;
  getWhitelabelSsoUrl: (
    slug: string,
    fallbackPath?: string
  ) => Promise<{ url: string; sso: boolean }>;
  saveStayOption: (slug: string, input: StayOptionInput) => void;
  updateStayOption: (slug: string, bookingId: string, patch: StayOptionPatch) => void;
  removeStayOption: (slug: string, bookingId: string) => void;
  voteStayOption: (slug: string, bookingId: string, vote: "up" | "down" | "clear") => void;
  addStayNote: (slug: string, bookingId: string, text: string) => void;
  deleteStayNote: (slug: string, bookingId: string, noteId: string) => void;
  confirmStayBooking: (slug: string, bookingId: string, input: ConfirmStayInput) => void;
  addCustomBooking: (slug: string, booking: TripBooking, alsoLogExpense: boolean) => void;
  updateBooking: (slug: string, bookingId: string, patch: BookingEditPatch) => void;
  cancelBooking: (slug: string, bookingId: string) => void;
  logExpense: (slug: string, expense: Omit<TripExpense, "id" | "incurredAt" | "status">) => void;
  flagExpenseDispute: (slug: string, expenseId: string, note: string) => void;
  resolveExpenseDispute: (slug: string, expenseId: string) => void;
  updateExpense: (slug: string, expenseId: string, patch: ExpenseEditPatch) => void;
  deleteExpense: (slug: string, expenseId: string) => void;
  updateSettlementStatus: (
    slug: string,
    settlementId: string,
    status: SettlementTransfer["status"]
  ) => void;
  addScheduleActivity: (slug: string, input: ScheduleActivityInput) => void;
  updateScheduleActivity: (
    slug: string,
    dayNumber: number,
    activityId: string,
    patch: ScheduleActivityPatch
  ) => void;
  removeScheduleActivity: (slug: string, dayNumber: number, activityId: string) => void;
  moveScheduleActivity: (
    slug: string,
    params: { fromDay: number; toDay: number; activityId: string; direction?: "up" | "down" }
  ) => void;
  toggleScheduleVote: (slug: string, dayNumber: number, activityId: string) => void;
  toggleScheduleLock: (slug: string, dayNumber: number, activityId: string) => void;
  updateScheduleDayMeta: (
    slug: string,
    dayNumber: number,
    patch: { title?: string; locationTag?: string }
  ) => void;
  updateTripDates: (slug: string, startIso: string, endIso: string) => void;
  addTransportLeg: (slug: string, input: TransportLegInput) => void;
  updateTransportLeg: (slug: string, legId: string, patch: TransportLegPatch) => void;
  deleteTransportLeg: (slug: string, legId: string) => void;
  exportMyData: () => Promise<GdprExportData>;
  deleteMyAccount: (confirmText: string) => Promise<{
    deleted: boolean;
    deletedSoloTrips: number;
    anonymizedSharedTrips: number;
  }>;
}

const DEFAULT_USER: UserProfile = {
  userId: "user_organizer",
  name: "Your friend",
  initials: "YF",
  email: "",
  roleLabel: "Organizer",
  paymentHandle: "",
  defaultCurrency: "EUR",
};

const FacieStoreContext = createContext<FacieStoreValue | null>(null);

function saveToStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or Safari private-mode storage errors
  }
}

function readInitialLocalState(): {
  trips: TripRoom[];
  prefs: Partial<UserProfile> | null;
} {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const parsedTrips = saved ? (JSON.parse(saved) as TripRoom[]) : [];
    const savedPrefs = window.localStorage.getItem(USER_PREFS_KEY);
    const parsedPrefs = savedPrefs ? (JSON.parse(savedPrefs) as Partial<UserProfile>) : null;
    return {
      trips: Array.isArray(parsedTrips) ? parsedTrips : [],
      prefs: parsedPrefs,
    };
  } catch {
    return { trips: [], prefs: null };
  }
}

function computeInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0]?.slice(0, 2) || "YF").toUpperCase();
}

function syncRemoteIdentity(
  prev: UserProfile,
  isAuthenticated: boolean,
  remoteUserId: string | null,
  email: string | null,
  remoteName: string | null,
  remotePaymentHandle: string | null,
  remoteCurrency: string | null
): UserProfile {
  if (!isAuthenticated) {
    return {
      ...prev,
      userId: DEFAULT_USER.userId,
      email: "",
      name: "Your friend",
      initials: "YF",
    };
  }
  const nextUserId = remoteUserId || prev.userId;
  const nextEmail = email ?? prev.email;
  // Server profile is canonical for payment prefs (a stored "" means "cleared",
  // which must still override a stale local value — hence null vs. "" matters).
  const nextPaymentHandle = remotePaymentHandle !== null ? remotePaymentHandle : prev.paymentHandle;
  const nextCurrency = remoteCurrency !== null && remoteCurrency !== "" ? remoteCurrency : prev.defaultCurrency;
  const cleanRemote = remoteName?.trim();
  if (cleanRemote) {
    return {
      ...prev,
      userId: nextUserId,
      email: nextEmail,
      name: cleanRemote,
      initials: computeInitials(cleanRemote),
      paymentHandle: nextPaymentHandle,
      defaultCurrency: nextCurrency,
    };
  }
  return {
    ...prev,
    userId: nextUserId,
    email: nextEmail,
    paymentHandle: nextPaymentHandle,
    defaultCurrency: nextCurrency,
  };
}

const HAS_CONVEX = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

function ConvexSyncBridge({
  isAuthenticated,
  onClientReady,
  onRemoteTrips,
  onLoadingChange,
}: {
  isAuthenticated: boolean;
  onClientReady: (client: ConvexReactClient | null) => void;
  onRemoteTrips: (remoteTrips: TripRoom[]) => void;
  onLoadingChange: (loading: boolean) => void;
}) {
  const convex = useConvex();
  const remoteSnapshots = useQuery(listMyTripsRef, {});
  const requestedShortCodesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    onClientReady(convex);
    return () => onClientReady(null);
  }, [convex, onClientReady]);

  useEffect(() => {
    if (!isAuthenticated) {
      onLoadingChange(false);
      return;
    }
    if (remoteSnapshots === undefined) {
      onLoadingChange(true);
      return;
    }
    onLoadingChange(false);
    for (const snap of remoteSnapshots) {
      if (
        !snap.trip.shortCode &&
        !isShortCode(snap.trip.inviteSlug) &&
        !requestedShortCodesRef.current.has(snap.trip._id)
      ) {
        requestedShortCodesRef.current.add(snap.trip._id);
        syncEnsureShortCodeToConvex(convex, snap.trip._id);
      }
    }
    onRemoteTrips(remoteSnapshots.map(mapConvexSnapshotToTripRoom));
  }, [isAuthenticated, remoteSnapshots, convex, onRemoteTrips, onLoadingChange]);

  return null;
}

function useExpenseAndBookingActions(
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void,
  findTrip: (slug: string) => TripRoom | undefined,
  convexRef: React.MutableRefObject<ConvexReactClient | null>,
  actor: { userId: string; name: string },
  refreshRoomSettlements: (slug: string) => void
) {
  const addCustomBooking = useCallback(
    (slug: string, booking: TripBooking, alsoLogExpense: boolean) => {
      updateTrip(slug, (trip) => applyBookingCreation(trip, booking, alsoLogExpense));
      syncSaveStayOptionToConvex(convexRef.current, findTrip(slug), {
        category: booking.category,
        title: booking.title,
        provider: booking.provider,
        status: "confirmed",
        startDateIso: booking.startDateIso,
        endDateIso: booking.endDateIso,
        locationLabel: booking.locationLabel,
        totalCost: booking.totalCost,
        currency: booking.currency,
        bookingRef: booking.bookingRef,
        alsoLogExpense,
        sourceType: "custom_link",
      });
      if (alsoLogExpense) refreshRoomSettlements(slug);
    },
    [updateTrip, findTrip, convexRef, refreshRoomSettlements]
  );

  const searchStays = useCallback(
    async (
      slug: string,
      params: {
        destination?: string;
        checkIn?: string;
        checkOut?: string;
        guests?: number;
        rooms?: number;
        propertyType?: StayPropertyType;
      } = {}
    ): Promise<{ result?: StaySearchResult; error?: string }> => {
      const trip = findTrip(slug);
      if (!trip) return { error: "Trip room not found." };
      const remote = await searchStaysViaConvex(convexRef.current, trip, params);
      if (remote.result) return { result: remote.result };
      if (remote.error === "offline") {
        return { result: buildLocalStaySearchFallback(trip, params) };
      }
      return { error: remote.error };
    },
    [findTrip, convexRef]
  );

  const getWhitelabelSsoUrl = useCallback(
    async (slug: string, fallbackPath?: string): Promise<{ url: string; sso: boolean }> => {
      return createWhitelabelSsoUrlViaConvex(convexRef.current, findTrip(slug), fallbackPath);
    },
    [findTrip, convexRef]
  );

  const saveStayOption = useCallback(
    (slug: string, input: StayOptionInput) => {
      updateTrip(slug, (trip) => applySaveStayOption(trip, input, actor));
      syncSaveStayOptionToConvex(convexRef.current, findTrip(slug), input);
    },
    [updateTrip, findTrip, convexRef, actor]
  );

  const updateStayOption = useCallback(
    (slug: string, bookingId: string, patch: StayOptionPatch) => {
      updateTrip(slug, (trip) => applyUpdateStayOption(trip, bookingId, patch));
      syncUpdateStayOptionToConvex(convexRef.current, findTrip(slug), bookingId, patch);
    },
    [updateTrip, findTrip, convexRef]
  );

  const removeStayOption = useCallback(
    (slug: string, bookingId: string) => {
      updateTrip(slug, (trip) => applyRemoveStayOption(trip, bookingId));
      syncRemoveStayOptionToConvex(convexRef.current, findTrip(slug), bookingId);
    },
    [updateTrip, findTrip, convexRef]
  );

  const voteStayOption = useCallback(
    (slug: string, bookingId: string, vote: "up" | "down" | "clear") => {
      updateTrip(slug, (trip) => applyVoteStayOption(trip, bookingId, vote, actor.userId));
      syncVoteStayOptionToConvex(convexRef.current, findTrip(slug), bookingId, vote);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const addStayNote = useCallback(
    (slug: string, bookingId: string, text: string) => {
      updateTrip(slug, (trip) => applyAddStayNote(trip, bookingId, text, actor));
      syncAddStayNoteToConvex(convexRef.current, findTrip(slug), bookingId, text);
    },
    [updateTrip, findTrip, convexRef, actor]
  );

  const deleteStayNote = useCallback(
    (slug: string, bookingId: string, noteId: string) => {
      updateTrip(slug, (trip) => applyDeleteStayNote(trip, bookingId, noteId));
      syncDeleteStayNoteToConvex(convexRef.current, findTrip(slug), bookingId, noteId);
    },
    [updateTrip, findTrip, convexRef]
  );

  const confirmStayBooking = useCallback(
    (slug: string, bookingId: string, input: ConfirmStayInput) => {
      updateTrip(slug, (trip) => applyConfirmStayBooking(trip, bookingId, input, actor));
      syncConfirmStayBookingToConvex(convexRef.current, findTrip(slug), bookingId, input);
      if (input.alsoLogExpense) refreshRoomSettlements(slug);
    },
    [updateTrip, findTrip, convexRef, actor, refreshRoomSettlements]
  );

  const updateBooking = useCallback(
    (slug: string, bookingId: string, patch: BookingEditPatch) => {
      updateTrip(slug, (trip) => applyBookingUpdate(trip, bookingId, patch, actor));
      syncUpdateBookingToConvex(convexRef.current, findTrip(slug), bookingId, patch);
      if (patch.totalCost !== undefined) refreshRoomSettlements(slug);
    },
    [updateTrip, findTrip, convexRef, actor, refreshRoomSettlements]
  );

  const cancelBooking = useCallback(
    (slug: string, bookingId: string) => {
      updateTrip(slug, (trip) => applyBookingCancellation(trip, bookingId, actor));
      syncCancelBookingToConvex(convexRef.current, findTrip(slug), bookingId);
    },
    [updateTrip, findTrip, convexRef, actor]
  );

  const logExpense = useCallback(
    (slug: string, expense: Omit<TripExpense, "id" | "incurredAt" | "status">) => {
      updateTrip(slug, (trip) => applyExpenseLog(trip, expense));
      syncExpenseToConvex(convexRef.current, findTrip(slug), expense);
      refreshRoomSettlements(slug);
    },
    [updateTrip, findTrip, convexRef, refreshRoomSettlements]
  );

  const flagExpenseDispute = useCallback(
    (slug: string, expenseId: string, note: string) => {
      updateTrip(slug, (trip) => applyExpenseDispute(trip, expenseId, note, actor.userId));
      syncDisputeToConvex(convexRef.current, findTrip(slug), expenseId, note);
      refreshRoomSettlements(slug);
    },
    [updateTrip, actor.userId, findTrip, convexRef, refreshRoomSettlements]
  );

  const resolveExpenseDispute = useCallback(
    (slug: string, expenseId: string) => {
      updateTrip(slug, (trip) => applyExpenseDisputeResolution(trip, expenseId, actor.userId));
      syncDisputeToConvex(convexRef.current, findTrip(slug), expenseId);
      refreshRoomSettlements(slug);
    },
    [updateTrip, actor.userId, findTrip, convexRef, refreshRoomSettlements]
  );

  const updateExpense = useCallback(
    (slug: string, expenseId: string, patch: ExpenseEditPatch) => {
      updateTrip(slug, (trip) => applyExpenseUpdate(trip, expenseId, patch, actor.userId));
      syncUpdateExpenseToConvex(convexRef.current, findTrip(slug), expenseId, patch);
      refreshRoomSettlements(slug);
    },
    [updateTrip, findTrip, convexRef, actor.userId, refreshRoomSettlements]
  );

  const deleteExpense = useCallback(
    (slug: string, expenseId: string) => {
      updateTrip(slug, (trip) => applyExpenseDelete(trip, expenseId, actor.userId));
      syncDeleteExpenseToConvex(convexRef.current, findTrip(slug), expenseId);
      refreshRoomSettlements(slug);
    },
    [updateTrip, findTrip, convexRef, actor.userId, refreshRoomSettlements]
  );

  const updateSettlementStatus = useCallback(
    (slug: string, settlementId: string, status: SettlementTransfer["status"]) => {
      // Optimistic local transition, then the server re-validates RBAC (forward-only)
      // against the settlement registry keyed by stable `pairKey`.
      updateTrip(slug, (trip) => applySettlementTransition(trip, settlementId, status, actor.userId));
      const target = findTrip(slug);
      if (status === "pending_confirmation" || status === "confirmed_received") {
        const pairKey = settlementId.startsWith("settle_")
          ? settlementId.slice("settle_".length)
          : settlementId;
        syncSettlementStatusToConvex(convexRef.current, target, pairKey, status);
      }
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  return {
    searchStays,
    getWhitelabelSsoUrl,
    saveStayOption,
    updateStayOption,
    removeStayOption,
    voteStayOption,
    addStayNote,
    deleteStayNote,
    confirmStayBooking,
    addCustomBooking,
    updateBooking,
    cancelBooking,
    logExpense,
    flagExpenseDispute,
    resolveExpenseDispute,
    updateExpense,
    deleteExpense,
    updateSettlementStatus,
  };
}

function useRoomInteractionActions(
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void,
  findTrip: (slug: string) => TripRoom | undefined,
  convexRef: React.MutableRefObject<ConvexReactClient | null>,
  currentUser: UserProfile,
  refreshRoomSettlements: (slug: string) => void
) {
  const submitMemberOnboarding = useCallback(
    (slug: string, participant: TripParticipant, customDestinations: string[] = []) => {
      updateTrip(slug, (trip) => applyMemberOnboarding(trip, participant, customDestinations));
      // New/changed roster re-splits the ledger — refresh the settlement registry.
      refreshRoomSettlements(slug);
      return syncOnboardingToConvex(convexRef.current, slug, participant, customDestinations);
    },
    [updateTrip, convexRef, refreshRoomSettlements]
  );

  const voteOnPoll = useCallback(
    (slug: string, pollId: string, optionId: string) => {
      updateTrip(slug, (trip) => applyPollVote(trip, pollId, optionId, currentUser));
      syncPollVoteToConvex(convexRef.current, findTrip(slug), pollId, optionId);
    },
    [updateTrip, currentUser, findTrip, convexRef]
  );

  const lockPollWinner = useCallback(
    (slug: string, pollId: string, explicitOptionId?: string) => {
      updateTrip(slug, (trip) => applyPollLock(trip, pollId, explicitOptionId));
      syncPollLockToConvex(convexRef.current, findTrip(slug), pollId, explicitOptionId);
    },
    [updateTrip, findTrip, convexRef]
  );

  const addRoomMessage = useCallback(
    (
      slug: string,
      content: string,
      asAi = false,
      voice?: {
        audioFileId?: string;
        audioMimeType?: string;
        audioDurationSec?: number;
        transcript?: string;
      }
    ) => {
      updateTrip(slug, (trip) =>
        applyRoomMessage(trip, content, currentUser, asAi, Date.now(), voice)
      );
      syncMessageToConvex(convexRef.current, findTrip(slug), content, asAi, voice);
    },
    [updateTrip, currentUser, findTrip, convexRef]
  );

  const askCoOrganizer = useCallback(
    async (slug: string, prompt: string): Promise<{ error?: string }> => {
      const trip = findTrip(slug);
      if (!trip) return { error: "Trip room not found." };
      const res = await askCoOrganizerViaConvex(convexRef.current, trip, prompt);
      return res.error ? { error: res.error } : {};
    },
    [findTrip, convexRef]
  );

  return {
    submitMemberOnboarding,
    voteOnPoll,
    lockPollWinner,
    addRoomMessage,
    askCoOrganizer,
  };
}

function isUserOrganizerOfTrip(trip: TripRoom | undefined, userId: string): boolean {
  if (!trip) return false;
  return (
    trip.organizerId === userId ||
    trip.participants.some((p) => p.userId === userId && p.role === "organizer")
  );
}

function useScheduleActions(
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void,
  findTrip: (slug: string) => TripRoom | undefined,
  convexRef: React.MutableRefObject<ConvexReactClient | null>,
  actor: { userId: string; name: string }
) {
  const addScheduleActivity = useCallback(
    (slug: string, input: ScheduleActivityInput) => {
      const stableId = input.id || `act_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const enriched = { ...input, id: stableId };
      updateTrip(slug, (trip) => applyAddScheduleActivity(trip, enriched, actor));
      syncAddScheduleActivityToConvex(convexRef.current, findTrip(slug), enriched);
    },
    [updateTrip, findTrip, convexRef, actor]
  );

  const updateScheduleActivity = useCallback(
    (slug: string, dayNumber: number, activityId: string, patch: ScheduleActivityPatch) => {
      const target = findTrip(slug);
      const isOrganizer = isUserOrganizerOfTrip(target, actor.userId);
      updateTrip(slug, (trip) =>
        applyUpdateScheduleActivity(trip, dayNumber, activityId, patch, {
          userId: actor.userId,
          isOrganizer,
        })
      );
      syncUpdateScheduleActivityToConvex(convexRef.current, target, dayNumber, activityId, patch);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const removeScheduleActivity = useCallback(
    (slug: string, dayNumber: number, activityId: string) => {
      const target = findTrip(slug);
      const isOrganizer = isUserOrganizerOfTrip(target, actor.userId);
      updateTrip(slug, (trip) => applyRemoveScheduleActivity(trip, dayNumber, activityId, isOrganizer));
      syncRemoveScheduleActivityToConvex(convexRef.current, target, dayNumber, activityId);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const moveScheduleActivity = useCallback(
    (
      slug: string,
      params: { fromDay: number; toDay: number; activityId: string; direction?: "up" | "down" }
    ) => {
      const target = findTrip(slug);
      const isOrganizer = isUserOrganizerOfTrip(target, actor.userId);
      updateTrip(slug, (trip) =>
        applyMoveScheduleActivity(trip, params, { userId: actor.userId, isOrganizer })
      );
      syncMoveScheduleActivityToConvex(convexRef.current, target, params);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const toggleScheduleVote = useCallback(
    (slug: string, dayNumber: number, activityId: string) => {
      updateTrip(slug, (trip) => applyToggleScheduleVote(trip, dayNumber, activityId, actor.userId));
      syncToggleScheduleVoteToConvex(convexRef.current, findTrip(slug), dayNumber, activityId);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const toggleScheduleLock = useCallback(
    (slug: string, dayNumber: number, activityId: string) => {
      const target = findTrip(slug);
      const isOrganizer = isUserOrganizerOfTrip(target, actor.userId);
      updateTrip(slug, (trip) => applyToggleScheduleLock(trip, dayNumber, activityId, isOrganizer));
      syncToggleScheduleLockToConvex(convexRef.current, target, dayNumber, activityId);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const updateScheduleDayMeta = useCallback(
    (slug: string, dayNumber: number, patch: { title?: string; locationTag?: string }) => {
      const target = findTrip(slug);
      const isOrganizer = isUserOrganizerOfTrip(target, actor.userId);
      updateTrip(slug, (trip) => applyUpdateScheduleDayMeta(trip, dayNumber, patch, isOrganizer));
      syncUpdateScheduleDayMetaToConvex(convexRef.current, target, dayNumber, patch);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const updateTripDates = useCallback(
    (slug: string, startIso: string, endIso: string) => {
      const target = findTrip(slug);
      const isOrganizer = isUserOrganizerOfTrip(target, actor.userId);
      updateTrip(slug, (trip) => applyUpdateTripDates(trip, startIso, endIso, isOrganizer));
      syncUpdateTripDatesToConvex(convexRef.current, target, startIso, endIso);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const addTransportLeg = useCallback(
    (slug: string, input: TransportLegInput) => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => applyAddTransportLeg(trip, input, actor.userId));
      syncAddTransportLegToConvex(convexRef.current, target, input);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const updateTransportLeg = useCallback(
    (slug: string, legId: string, patch: TransportLegPatch) => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => applyUpdateTransportLeg(trip, legId, patch, actor.userId));
      syncUpdateTransportLegToConvex(convexRef.current, target, legId, patch);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  const deleteTransportLeg = useCallback(
    (slug: string, legId: string) => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => applyDeleteTransportLeg(trip, legId, actor.userId));
      syncDeleteTransportLegToConvex(convexRef.current, target, legId);
    },
    [updateTrip, findTrip, convexRef, actor.userId]
  );

  return {
    addScheduleActivity,
    updateScheduleActivity,
    removeScheduleActivity,
    moveScheduleActivity,
    toggleScheduleVote,
    toggleScheduleLock,
    updateScheduleDayMeta,
    updateTripDates,
    addTransportLeg,
    updateTransportLeg,
    deleteTransportLeg,
  };
}

function buildLocalGdprExport(trips: TripRoom[], currentUser: UserProfile): GdprExportData {
  const mine = trips.filter((t) => t.participants.some((p) => p.userId === currentUser.userId));
  return {
    exportedAt: Date.now(),
    profile: {
      userId: currentUser.userId,
      email: currentUser.email || null,
      name: currentUser.name,
    },
    memberships: mine.flatMap((t) =>
      t.participants
        .filter((p) => p.userId === currentUser.userId)
        .map((p) => ({
          tripId: t.slug,
          role: p.role,
          name: p.name,
          email: p.email,
          departureCity: p.departureCity,
          timezone: p.timezone,
          flightSummary: p.flightSummary,
          selectedWindowIds: [],
          availability: p.availability,
          votedDestinationIds: [],
          travelVibe: p.travelVibe,
          dietaryTags: p.dietaryTags,
          budgetMaxPrivate: p.budgetMaxPrivate ?? 0,
          leftAt: p.leftAt,
        }))
    ),
    trips: mine.map((t) => ({
      tripId: t.slug,
      title: t.title,
      inviteSlug: t.slug,
      shortCode: t.shortCode,
      status: t.status,
      confirmedDestination: t.locationSummary,
      createdAt: 0,
    })),
    messages: mine.flatMap((t) =>
      t.messages
        .filter((m) => m.senderId === currentUser.userId)
        .map((m) => ({
          tripId: t.slug,
          scope: "room_chat",
          senderName: m.senderName,
          content: m.content,
          createdAt: 0,
        }))
    ),
    bookings: mine.flatMap((t) =>
      t.bookings
        .filter((b) => b.proposedByUserId === currentUser.userId || b.paidByUserId === currentUser.userId)
        .map((b) => ({
          tripId: t.slug,
          title: b.title,
          category: b.category,
          status: b.status,
          provider: b.provider,
          bookingRef: b.bookingRef,
          locationLabel: b.locationLabel,
          totalCost: b.totalCost,
          currency: b.currency,
          externalUrl: b.externalUrl,
          createdAt: 0,
        }))
    ),
    expenses: mine.flatMap((t) =>
      t.expenses
        .filter(
          (e) =>
            e.payerId === currentUser.userId ||
            e.taggedParticipantIds.includes(currentUser.userId)
        )
        .map((e) => ({
          tripId: t.slug,
          amount: e.amount,
          currency: e.currency,
          description: e.description,
          status: e.status,
          incurredAt: e.incurredAt,
          payerId: e.payerId,
        }))
    ),
  };
}

function useTripLifecycleActions(
  setTrips: Dispatch<SetStateAction<TripRoom[]>>,
  findTrip: (slug: string) => TripRoom | undefined,
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void,
  convexRef: MutableRefObject<ConvexReactClient | null>,
  trips: TripRoom[],
  currentUser: UserProfile,
  manualStatusOverridesRef?: MutableRefObject<Map<string, TripRoom["status"]>>
) {
  const deleteTrip = useCallback(
    (slug: string) => {
      const target = findTrip(slug);
      setTrips((prev) => {
        const next = prev.filter((t) => !matchesTripKey(t, slug));
        if (!HAS_CONVEX) saveToStorage(STORAGE_KEY, next);
        return next;
      });
      syncDeleteTripToConvex(convexRef.current, target);
    },
    [findTrip, setTrips, convexRef]
  );

  const archiveTrip = useCallback(
    (slug: string) => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => ({ ...trip, status: "archived" }));
      syncArchiveTripToConvex(convexRef.current, target);
    },
    [findTrip, updateTrip, convexRef]
  );

  const restoreTrip = useCallback(
    (slug: string, targetStatus: "planning" | "settled" = "settled") => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => ({ ...trip, status: targetStatus }));
      syncRestoreTripToConvex(convexRef.current, target, targetStatus);
    },
    [findTrip, updateTrip, convexRef]
  );

  const updateTripStatus = useCallback(
    (slug: string, status: "planning" | "booked" | "active" | "settled" | "archived") => {
      const target = findTrip(slug);
      manualStatusOverridesRef?.current.set(slug, status);
      updateTrip(slug, (trip) => ({ ...trip, status }));
      syncTripStatusToConvex(convexRef.current, target, status);
    },
    [findTrip, updateTrip, convexRef, manualStatusOverridesRef]
  );

  const exportMyData = useCallback(async (): Promise<GdprExportData> => {
    const remote = await exportMyDataFromConvex(convexRef.current);
    if (remote) return remote;
    return buildLocalGdprExport(trips, currentUser);
  }, [trips, currentUser, convexRef]);

  const deleteMyAccount = useCallback(
    async (confirmText: string) => {
      const remote = await deleteMyAccountViaConvex(convexRef.current, confirmText);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(USER_PREFS_KEY);
      } catch {
        // ignore storage errors
      }
      if (remote) return remote;
      setTrips([]);
      return { deleted: true, deletedSoloTrips: 0, anonymizedSharedTrips: 0 };
    },
    [setTrips, convexRef]
  );

  return { deleteTrip, archiveTrip, restoreTrip, updateTripStatus, exportMyData, deleteMyAccount };
}

function useLocaleSync(
  isAuthenticated: boolean,
  remoteLocale: SupportedLocale | null,
  convexRef: MutableRefObject<ConvexReactClient | null>,
  setCurrentUser: Dispatch<SetStateAction<UserProfile>>
) {
  const router = useRouter();
  const manualSwitchRef = useRef(false);
  const hydratedLocaleRef = useRef<SupportedLocale | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !remoteLocale || manualSwitchRef.current) return;
    if (hydratedLocaleRef.current === remoteLocale) return;
    hydratedLocaleRef.current = remoteLocale;
    setCurrentUser((prev) => ({ ...prev, locale: remoteLocale }));
    if (readLocaleCookie() !== remoteLocale) {
      writeLocaleCookie(remoteLocale);
      router.refresh();
    }
  }, [isAuthenticated, remoteLocale, router, setCurrentUser]);

  return useCallback(
    (locale: SupportedLocale) => {
      if (!isSupportedLocale(locale)) return;
      manualSwitchRef.current = true;
      writeLocaleCookie(locale);
      setCurrentUser((prev) => ({ ...prev, locale }));
      syncLocaleToConvex(convexRef.current, locale);
    },
    [convexRef, setCurrentUser]
  );
}

function mergeRemoteTripsWithStatus(
  prev: TripRoom[],
  remoteTrips: TripRoom[],
  manualOverrides?: ReadonlyMap<string, TripRoom["status"]>
): TripRoom[] {
  return remoteTrips.map((remote) => {
    const existing = prev.find((t) => matchesTripKey(t, remote.slug));
    const merged =
      existing && existing.settlements.length > 0 && remote.settlements.length === 0
        ? { ...remote, settlements: existing.settlements }
        : remote;
    const override = manualOverrides?.get(merged.slug);
    if (override) return merged.status === override ? merged : { ...merged, status: override };
    const autoStatus = deriveAutoTripStatus(merged);
    return autoStatus !== merged.status ? { ...merged, status: autoStatus } : merged;
  });
}

export function FacieStoreProvider({ children }: { children: ReactNode }) {
  const {
    isAuthenticated,
    userId: authUserId,
    userEmail,
    userName,
    paymentHandle: remotePaymentHandle,
    defaultCurrency: remoteCurrency,
    locale: remoteLocale,
  } = useFacieAuth();
  const [trips, setTrips] = useState<TripRoom[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile>(DEFAULT_USER);
  const [hasLiveRemote, setHasLiveRemote] = useState(false);
  const [isTripsLoading, setIsTripsLoading] = useState(HAS_CONVEX);
  const convexRef = useRef<ConvexReactClient | null>(null);
  const tripsRef = useRef<TripRoom[]>(trips);
  const settlementsFetchedRef = useRef<Set<string>>(new Set());
  const manualStatusOverridesRef = useRef<Map<string, TripRoom["status"]>>(new Map());
  const updateUserLocale = useLocaleSync(isAuthenticated, remoteLocale, convexRef, setCurrentUser);

  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  useEffect(() => {
    setCurrentUser((prev) =>
      syncRemoteIdentity(
        prev,
        isAuthenticated,
        authUserId,
        userEmail,
        userName,
        remotePaymentHandle,
        remoteCurrency
      )
    );
  }, [isAuthenticated, authUserId, userEmail, userName, remotePaymentHandle, remoteCurrency]);

  const handleClientReady = useCallback((client: ConvexReactClient | null) => {
    convexRef.current = client;
  }, []);

  const handleRemoteTrips = useCallback((remoteTrips: TripRoom[]) => {
    setHasLiveRemote(true);
    // Preserve hydrated settlement registry across live Convex pushes (chat messages,
    // schedule edits, votes, etc.) because `listMyTrips` does not embed settlements.
    setTrips((prev) => mergeRemoteTripsWithStatus(prev, remoteTrips, manualStatusOverridesRef.current));
    // Hydrate each live room's settlement registry (status + pay-link slug) once per
    // session per room; subsequent ledger changes refresh via the sync mutations.
    for (const remote of remoteTrips) {
      if (!isConvexDocumentId(remote.convexId) || settlementsFetchedRef.current.has(remote.convexId as string)) {
        continue;
      }
      settlementsFetchedRef.current.add(remote.convexId as string);
      void fetchSettlementsFromConvex(convexRef.current, remote).then((views) => {
        if (!views) return;
        setTrips((prev) =>
          prev.map((t) =>
            matchesTripKey(t, remote.slug)
              ? { ...t, settlements: mergeSettlementsFromServer(t, views) }
              : t
          )
        );
      });
    }
  }, []);

  const findTrip = useCallback((slug: string) => tripsRef.current.find((t) => matchesTripKey(t, slug)), []);

  const updateTrip = useCallback((slug: string, updater: (trip: TripRoom) => TripRoom) => {
    setTrips((prev) => {
      const next = prev.map((t) => (matchesTripKey(t, slug) ? updater(t) : t));
      if (!HAS_CONVEX) saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const refreshRoomSettlements = useCallback(
    (slug: string) => {
      const target = tripsRef.current.find((t) => matchesTripKey(t, slug));
      syncSettlementsToConvex(convexRef.current, target, (views) =>
        updateTrip(slug, (trip) => ({
          ...trip,
          settlements: mergeSettlementsFromServer(trip, views),
        }))
      );
    },
    [updateTrip]
  );

  useEffect(() => {
    const { trips: storedTrips, prefs } = readInitialLocalState();
    if (!HAS_CONVEX && storedTrips.length > 0) setTrips(storedTrips);
    if (prefs) {
      setCurrentUser((prev) => {
        const cleanName = prefs.name?.trim();
        return {
          ...prev,
          name: cleanName || prev.name,
          initials: cleanName ? computeInitials(cleanName) : prev.initials,
          paymentHandle: prefs.paymentHandle || prev.paymentHandle,
          defaultCurrency: prefs.defaultCurrency || prev.defaultCurrency,
        };
      });
    }
  }, []);

  const updateUserPreferences = useCallback(
    (prefs: { name?: string; paymentHandle: string; defaultCurrency: string }) => {
      const cleanHandle = prefs.paymentHandle.trim();
      setCurrentUser((prev) => {
        const cleanName = prefs.name !== undefined ? prefs.name.trim() || "Your friend" : prev.name;
        const next = {
          ...prev,
          name: cleanName,
          initials: computeInitials(cleanName),
          paymentHandle: cleanHandle,
          defaultCurrency: prefs.defaultCurrency || prev.defaultCurrency,
        };
        saveToStorage(USER_PREFS_KEY, {
          name: next.name,
          paymentHandle: next.paymentHandle,
          defaultCurrency: next.defaultCurrency,
        });
        return next;
      });
      if (prefs.name !== undefined) {
        const remoteName = prefs.name.trim() === "Your friend" ? "" : prefs.name.trim();
        // Server profile sync (name + payment handle + currency). An empty currency keeps
        // the server-side value; the settings form always sends a valid code.
        syncProfileToConvex(convexRef.current, {
          name: remoteName,
          paymentHandle: cleanHandle,
          currency: prefs.defaultCurrency,
        });
      }
    },
    []
  );

  const createRoomFromOrganizerSetup = useCallback((room: TripRoom) => {
    setTrips((prev) => {
      const exists = prev.some((t) => t.slug === room.slug);
      const next = exists ? prev.map((t) => (t.slug === room.slug ? room : t)) : [room, ...prev];
      if (!HAS_CONVEX) saveToStorage(STORAGE_KEY, next);
      return next;
    });
    syncRoomCreateToConvex(convexRef.current, room, (convexId) => {
      setTrips((prev) => prev.map((t) => (t.slug === room.slug ? { ...t, convexId } : t)));
    });
  }, []);

  const { deleteTrip, archiveTrip, restoreTrip, updateTripStatus, exportMyData, deleteMyAccount } =
    useTripLifecycleActions(setTrips, findTrip, updateTrip, convexRef, trips, currentUser, manualStatusOverridesRef);

  const actor = useMemo(
    () => ({ userId: currentUser.userId, name: currentUser.name }),
    [currentUser.userId, currentUser.name]
  );
  const roomActions = useRoomInteractionActions(
    updateTrip,
    findTrip,
    convexRef,
    currentUser,
    refreshRoomSettlements
  );
  const bookingActions = useExpenseAndBookingActions(
    updateTrip,
    findTrip,
    convexRef,
    actor,
    refreshRoomSettlements
  );
  const scheduleActions = useScheduleActions(updateTrip, findTrip, convexRef, actor);
  const getTripBySlug = useCallback((slug: string) => trips.find((t) => matchesTripKey(t, slug)), [trips]);
  const syncMode: "convex" | "local" = HAS_CONVEX && hasLiveRemote ? "convex" : "local";

  const value = useMemo<FacieStoreValue>(
    () => ({
      syncMode,
      isTripsLoading,
      currentUser,
      trips,
      getTripBySlug,
      updateUserPreferences,
      updateUserLocale,
      createRoomFromOrganizerSetup,
      updateTrip,
      deleteTrip,
      archiveTrip,
      restoreTrip,
      updateTripStatus,
      exportMyData,
      deleteMyAccount,
      ...roomActions,
      ...bookingActions,
      ...scheduleActions,
    }),
    [
      syncMode,
      isTripsLoading,
      currentUser,
      trips,
      getTripBySlug,
      updateUserPreferences,
      updateUserLocale,
      createRoomFromOrganizerSetup,
      updateTrip,
      deleteTrip,
      archiveTrip,
      restoreTrip,
      updateTripStatus,
      exportMyData,
      deleteMyAccount,
      roomActions,
      bookingActions,
      scheduleActions,
    ]
  );

  return (
    <FacieStoreContext.Provider value={value}>
      {HAS_CONVEX && (
        <ConvexSyncBridge
          isAuthenticated={isAuthenticated}
          onClientReady={handleClientReady}
          onRemoteTrips={handleRemoteTrips}
          onLoadingChange={setIsTripsLoading}
        />
      )}
      {children}
    </FacieStoreContext.Provider>
  );
}

export function useFacieStore() {
  const ctx = useContext(FacieStoreContext);
  if (!ctx) throw new Error("useFacieStore must be used inside FacieStoreProvider");
  return ctx;
}
