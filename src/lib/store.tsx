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
  type ReactNode,
} from "react";
import { useFacieAuth } from "./auth-state";
import { mapConvexSnapshotToTripRoom } from "./convex-mapper";
import {
  askCoOrganizerViaConvex,
  listMyTripsRef,
  syncArchiveTripToConvex,
  syncDeleteTripToConvex,
  syncDisputeToConvex,
  syncEnsureShortCodeToConvex,
  syncExpenseToConvex,
  syncMessageToConvex,
  syncOnboardingToConvex,
  syncPollLockToConvex,
  syncPollVoteToConvex,
  syncProfileNameToConvex,
  syncRestoreTripToConvex,
  syncRoomCreateToConvex,
} from "./convex-sync";
import {
  applyBookingCreation,
  applyExpenseDispute,
  applyExpenseDisputeResolution,
  applyExpenseLog,
  applyMemberOnboarding,
  applyPollLock,
  applyPollVote,
  applyRoomMessage,
  applySettlementTransition,
} from "./trip-reducers";
import { isShortCode, matchesTripKey } from "./short-code";
import type {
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
  createRoomFromOrganizerSetup: (room: TripRoom) => void;
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void;
  deleteTrip: (slug: string) => void;
  archiveTrip: (slug: string) => void;
  restoreTrip: (slug: string, targetStatus?: "planning" | "settled") => void;
  submitMemberOnboarding: (
    slug: string,
    participant: TripParticipant,
    customDestinations?: string[]
  ) => Promise<void>;
  voteOnPoll: (slug: string, pollId: string, optionId: string) => void;
  lockPollWinner: (slug: string, pollId: string, optionId?: string) => void;
  addRoomMessage: (slug: string, content: string, asAi?: boolean) => void;
  askCoOrganizer: (slug: string, prompt: string) => Promise<{ error?: string }>;
  addCustomBooking: (slug: string, booking: TripBooking, alsoLogExpense: boolean) => void;
  logExpense: (slug: string, expense: Omit<TripExpense, "id" | "incurredAt" | "status">) => void;
  flagExpenseDispute: (slug: string, expenseId: string, note: string) => void;
  resolveExpenseDispute: (slug: string, expenseId: string) => void;
  updateSettlementStatus: (
    slug: string,
    settlementId: string,
    status: SettlementTransfer["status"]
  ) => void;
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
  email: string | null,
  remoteName: string | null
): UserProfile {
  if (!isAuthenticated) {
    return { ...prev, email: "", name: "Your friend", initials: "YF" };
  }
  const nextEmail = email ?? prev.email;
  const cleanRemote = remoteName?.trim();
  if (cleanRemote) {
    return {
      ...prev,
      email: nextEmail,
      name: cleanRemote,
      initials: computeInitials(cleanRemote),
    };
  }
  return { ...prev, email: nextEmail };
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
  userId: string
) {
  const addCustomBooking = useCallback(
    (slug: string, booking: TripBooking, alsoLogExpense: boolean) => {
      updateTrip(slug, (trip) => applyBookingCreation(trip, booking, alsoLogExpense));
    },
    [updateTrip]
  );

  const logExpense = useCallback(
    (slug: string, expense: Omit<TripExpense, "id" | "incurredAt" | "status">) => {
      updateTrip(slug, (trip) => applyExpenseLog(trip, expense));
      syncExpenseToConvex(convexRef.current, findTrip(slug), expense);
    },
    [updateTrip, findTrip, convexRef]
  );

  const flagExpenseDispute = useCallback(
    (slug: string, expenseId: string, note: string) => {
      updateTrip(slug, (trip) => applyExpenseDispute(trip, expenseId, note, userId));
      syncDisputeToConvex(convexRef.current, findTrip(slug), expenseId, note);
    },
    [updateTrip, userId, findTrip, convexRef]
  );

  const resolveExpenseDispute = useCallback(
    (slug: string, expenseId: string) => {
      updateTrip(slug, (trip) => applyExpenseDisputeResolution(trip, expenseId, userId));
      syncDisputeToConvex(convexRef.current, findTrip(slug), expenseId);
    },
    [updateTrip, userId, findTrip, convexRef]
  );

  const updateSettlementStatus = useCallback(
    (slug: string, settlementId: string, status: SettlementTransfer["status"]) => {
      updateTrip(slug, (trip) => applySettlementTransition(trip, settlementId, status, userId));
    },
    [updateTrip, userId]
  );

  return {
    addCustomBooking,
    logExpense,
    flagExpenseDispute,
    resolveExpenseDispute,
    updateSettlementStatus,
  };
}

export function FacieStoreProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, userEmail, userName } = useFacieAuth();
  const [trips, setTrips] = useState<TripRoom[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile>(DEFAULT_USER);
  const [hasLiveRemote, setHasLiveRemote] = useState(false);
  const [isTripsLoading, setIsTripsLoading] = useState(HAS_CONVEX);
  const convexRef = useRef<ConvexReactClient | null>(null);
  const tripsRef = useRef<TripRoom[]>(trips);

  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  useEffect(() => {
    setCurrentUser((prev) => syncRemoteIdentity(prev, isAuthenticated, userEmail, userName));
  }, [isAuthenticated, userEmail, userName]);

  const handleClientReady = useCallback((client: ConvexReactClient | null) => {
    convexRef.current = client;
  }, []);

  const handleRemoteTrips = useCallback((remoteTrips: TripRoom[]) => {
    setHasLiveRemote(true);
    setTrips(remoteTrips);
  }, []);

  const findTrip = useCallback((slug: string) => tripsRef.current.find((t) => matchesTripKey(t, slug)), []);

  useEffect(() => {
    const { trips: storedTrips, prefs } = readInitialLocalState();
    if (!HAS_CONVEX && storedTrips.length > 0) {
      setTrips(storedTrips);
    }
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
      setCurrentUser((prev) => {
        const cleanName = prefs.name !== undefined ? prefs.name.trim() || "Your friend" : prev.name;
        const next = {
          ...prev,
          name: cleanName,
          initials: computeInitials(cleanName),
          paymentHandle: prefs.paymentHandle.trim(),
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
        syncProfileNameToConvex(convexRef.current, remoteName);
      }
    },
    []
  );

  const updateTrip = useCallback((slug: string, updater: (trip: TripRoom) => TripRoom) => {
    setTrips((prev) => {
      const next = prev.map((t) => (matchesTripKey(t, slug) ? updater(t) : t));
      if (!HAS_CONVEX) saveToStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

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
    [findTrip]
  );

  const archiveTrip = useCallback(
    (slug: string) => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => ({ ...trip, status: "archived" }));
      syncArchiveTripToConvex(convexRef.current, target);
    },
    [findTrip, updateTrip]
  );

  const restoreTrip = useCallback(
    (slug: string, targetStatus: "planning" | "settled" = "settled") => {
      const target = findTrip(slug);
      updateTrip(slug, (trip) => ({ ...trip, status: targetStatus }));
      syncRestoreTripToConvex(convexRef.current, target, targetStatus);
    },
    [findTrip, updateTrip]
  );

  const submitMemberOnboarding = useCallback(
    (slug: string, participant: TripParticipant, customDestinations: string[] = []) => {
      updateTrip(slug, (trip) => applyMemberOnboarding(trip, participant, customDestinations));
      return syncOnboardingToConvex(convexRef.current, slug, participant, customDestinations);
    },
    [updateTrip]
  );

  const voteOnPoll = useCallback(
    (slug: string, pollId: string, optionId: string) => {
      updateTrip(slug, (trip) => applyPollVote(trip, pollId, optionId, currentUser));
      syncPollVoteToConvex(convexRef.current, findTrip(slug), pollId, optionId);
    },
    [updateTrip, currentUser, findTrip]
  );

  const lockPollWinner = useCallback(
    (slug: string, pollId: string, explicitOptionId?: string) => {
      updateTrip(slug, (trip) => applyPollLock(trip, pollId, explicitOptionId));
      syncPollLockToConvex(convexRef.current, findTrip(slug), pollId, explicitOptionId);
    },
    [updateTrip, findTrip]
  );

  const addRoomMessage = useCallback(
    (slug: string, content: string, asAi = false) => {
      updateTrip(slug, (trip) => applyRoomMessage(trip, content, currentUser, asAi));
      syncMessageToConvex(convexRef.current, findTrip(slug), content, asAi);
    },
    [updateTrip, currentUser, findTrip]
  );

  const askCoOrganizer = useCallback(
    async (slug: string, prompt: string): Promise<{ error?: string }> => {
      const trip = findTrip(slug);
      if (!trip) return { error: "Trip room not found." };
      const res = await askCoOrganizerViaConvex(convexRef.current, trip, prompt);
      return res.error ? { error: res.error } : {};
    },
    [findTrip]
  );

  const {
    addCustomBooking,
    logExpense,
    flagExpenseDispute,
    resolveExpenseDispute,
    updateSettlementStatus,
  } = useExpenseAndBookingActions(updateTrip, findTrip, convexRef, currentUser.userId);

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
      createRoomFromOrganizerSetup,
      updateTrip,
      deleteTrip,
      archiveTrip,
      restoreTrip,
      submitMemberOnboarding,
      voteOnPoll,
      lockPollWinner,
      addRoomMessage,
      askCoOrganizer,
      addCustomBooking,
      logExpense,
      flagExpenseDispute,
      resolveExpenseDispute,
      updateSettlementStatus,
    }),
    [
      syncMode,
      isTripsLoading,
      currentUser,
      trips,
      getTripBySlug,
      updateUserPreferences,
      createRoomFromOrganizerSetup,
      updateTrip,
      deleteTrip,
      archiveTrip,
      restoreTrip,
      submitMemberOnboarding,
      voteOnPoll,
      lockPollWinner,
      addRoomMessage,
      askCoOrganizer,
      addCustomBooking,
      logExpense,
      flagExpenseDispute,
      resolveExpenseDispute,
      updateSettlementStatus,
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
