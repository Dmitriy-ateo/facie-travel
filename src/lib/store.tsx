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
import { buildLocalCoOrganizerReply } from "./co-organizer";
import { mapConvexSnapshotToTripRoom } from "./convex-mapper";
import {
  askCoOrganizerViaConvex,
  listMyTripsRef,
  syncDisputeToConvex,
  syncExpenseToConvex,
  syncMessageToConvex,
  syncOnboardingToConvex,
  syncPollLockToConvex,
  syncPollVoteToConvex,
  syncRoomCreateToConvex,
} from "./convex-sync";
import { CURRENT_USER, SEED_TRIPS } from "./seed-data";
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
import type {
  SettlementTransfer,
  TripBooking,
  TripExpense,
  TripParticipant,
  TripRoom,
} from "./types";

const STORAGE_KEY = "facie_travel_rooms_v1";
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
  currentUser: UserProfile;
  trips: TripRoom[];
  getTripBySlug: (slug: string) => TripRoom | undefined;
  updateUserPreferences: (prefs: { paymentHandle: string; defaultCurrency: string }) => void;
  createRoomFromOrganizerSetup: (room: TripRoom) => void;
  updateTrip: (slug: string, updater: (trip: TripRoom) => TripRoom) => void;
  submitMemberOnboarding: (
    slug: string,
    participant: TripParticipant,
    customDestinations?: string[]
  ) => void;
  voteOnPoll: (slug: string, pollId: string, optionId: string) => void;
  lockPollWinner: (slug: string, pollId: string, optionId?: string) => void;
  addRoomMessage: (slug: string, content: string, asAi?: boolean) => void;
  askCoOrganizer: (slug: string, prompt: string) => Promise<void>;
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
  ...CURRENT_USER,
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

const HAS_CONVEX = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

function ConvexSyncBridge({
  onClientReady,
  onRemoteTrips,
}: {
  onClientReady: (client: ConvexReactClient | null) => void;
  onRemoteTrips: (remoteTrips: TripRoom[]) => void;
}) {
  const convex = useConvex();
  const remoteSnapshots = useQuery(listMyTripsRef, {});

  useEffect(() => {
    onClientReady(convex);
    return () => onClientReady(null);
  }, [convex, onClientReady]);

  useEffect(() => {
    if (!remoteSnapshots || remoteSnapshots.length === 0) return;
    onRemoteTrips(remoteSnapshots.map(mapConvexSnapshotToTripRoom));
  }, [remoteSnapshots, onRemoteTrips]);

  return null;
}

function mergeRemoteTrips(localTrips: TripRoom[], remoteTrips: TripRoom[]): TripRoom[] {
  const remoteBySlug = new Map(remoteTrips.map((t) => [t.slug, t]));
  const remainingLocal = localTrips.filter((t) => !remoteBySlug.has(t.slug));
  return [...remoteTrips, ...remainingLocal];
}

export function FacieStoreProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<TripRoom[]>(SEED_TRIPS);
  const [currentUser, setCurrentUser] = useState<UserProfile>(DEFAULT_USER);
  const [hasLiveRemote, setHasLiveRemote] = useState(false);
  const convexRef = useRef<ConvexReactClient | null>(null);
  const tripsRef = useRef<TripRoom[]>(trips);

  useEffect(() => {
    tripsRef.current = trips;
  }, [trips]);

  const handleClientReady = useCallback((client: ConvexReactClient | null) => {
    convexRef.current = client;
  }, []);
  const handleRemoteTrips = useCallback((remoteTrips: TripRoom[]) => {
    setHasLiveRemote(remoteTrips.length > 0);
    setTrips((prev) => mergeRemoteTrips(prev, remoteTrips));
  }, []);
  const findTrip = useCallback((slug: string) => tripsRef.current.find((t) => t.slug === slug), []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as TripRoom[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTrips(parsed);
        }
      }
      const savedPrefs = window.localStorage.getItem(USER_PREFS_KEY);
      if (savedPrefs) {
        const parsedPrefs = JSON.parse(savedPrefs) as Partial<UserProfile>;
        setCurrentUser((prev) => ({
          ...prev,
          paymentHandle: parsedPrefs.paymentHandle || prev.paymentHandle,
          defaultCurrency: parsedPrefs.defaultCurrency || prev.defaultCurrency,
        }));
      }
    } catch {
      // Fallback to seed state if localStorage is unavailable
    }
  }, []);

  const updateUserPreferences = useCallback(
    (prefs: { paymentHandle: string; defaultCurrency: string }) => {
      setCurrentUser((prev) => {
        const next = {
          ...prev,
          paymentHandle: prefs.paymentHandle.trim() || prev.paymentHandle,
          defaultCurrency: prefs.defaultCurrency || prev.defaultCurrency,
        };
        saveToStorage(USER_PREFS_KEY, {
          paymentHandle: next.paymentHandle,
          defaultCurrency: next.defaultCurrency,
        });
        return next;
      });
    },
    []
  );

  const updateTrip = useCallback(
    (slug: string, updater: (trip: TripRoom) => TripRoom) => {
      setTrips((prev) => {
        const next = prev.map((t) => (t.slug === slug ? updater(t) : t));
        saveToStorage(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const createRoomFromOrganizerSetup = useCallback((room: TripRoom) => {
    setTrips((prev) => {
      const exists = prev.some((t) => t.slug === room.slug);
      const next = exists ? prev.map((t) => (t.slug === room.slug ? room : t)) : [room, ...prev];
      saveToStorage(STORAGE_KEY, next);
      return next;
    });
    syncRoomCreateToConvex(convexRef.current, room, (convexId) => {
      setTrips((prev) => prev.map((t) => (t.slug === room.slug ? { ...t, convexId } : t)));
    });
  }, []);

  const submitMemberOnboarding = useCallback(
    (slug: string, participant: TripParticipant, customDestinations: string[] = []) => {
      updateTrip(slug, (trip) => applyMemberOnboarding(trip, participant, customDestinations));
      syncOnboardingToConvex(convexRef.current, slug, participant, customDestinations);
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
    async (slug: string, prompt: string) => {
      const trip = findTrip(slug);
      if (!trip) return;
      const remoteReply = await askCoOrganizerViaConvex(convexRef.current, trip, prompt);
      if (remoteReply) return;
      const localReply = buildLocalCoOrganizerReply(trip, prompt);
      updateTrip(slug, (t) => applyRoomMessage(t, localReply, currentUser, true));
    },
    [findTrip, updateTrip, currentUser]
  );

  const addCustomBooking = useCallback(
    (slug: string, booking: TripBooking, alsoLogExpense: boolean) => {
      updateTrip(slug, (trip) => applyBookingCreation(trip, booking, alsoLogExpense));
    },
    [updateTrip]
  );

  const logExpense = useCallback(
    (slug: string, expense: Omit<TripExpense, "id" | "incurredAt" | "status">) => {
      updateTrip(slug, (trip) => applyExpenseLog(trip, expense));
      syncExpenseToConvex(
        convexRef.current,
        tripsRef.current.find((t) => t.slug === slug),
        expense
      );
    },
    [updateTrip]
  );

  const flagExpenseDispute = useCallback(
    (slug: string, expenseId: string, note: string) => {
      updateTrip(slug, (trip) => applyExpenseDispute(trip, expenseId, note, currentUser.userId));
      syncDisputeToConvex(
        convexRef.current,
        tripsRef.current.find((t) => t.slug === slug),
        expenseId,
        note
      );
    },
    [updateTrip, currentUser.userId]
  );

  const resolveExpenseDispute = useCallback(
    (slug: string, expenseId: string) => {
      updateTrip(slug, (trip) => applyExpenseDisputeResolution(trip, expenseId, currentUser.userId));
      syncDisputeToConvex(
        convexRef.current,
        tripsRef.current.find((t) => t.slug === slug),
        expenseId
      );
    },
    [updateTrip, currentUser.userId]
  );

  const updateSettlementStatus = useCallback(
    (slug: string, settlementId: string, status: SettlementTransfer["status"]) => {
      updateTrip(slug, (trip) =>
        applySettlementTransition(trip, settlementId, status, currentUser.userId)
      );
    },
    [updateTrip, currentUser.userId]
  );

  const getTripBySlug = useCallback(
    (slug: string) => trips.find((t) => t.slug === slug),
    [trips]
  );

  const syncMode: "convex" | "local" = HAS_CONVEX && hasLiveRemote ? "convex" : "local";

  const value = useMemo<FacieStoreValue>(
    () => ({
      syncMode,
      currentUser,
      trips,
      getTripBySlug,
      updateUserPreferences,
      createRoomFromOrganizerSetup,
      updateTrip,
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
      currentUser,
      trips,
      getTripBySlug,
      updateUserPreferences,
      createRoomFromOrganizerSetup,
      updateTrip,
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
          onClientReady={handleClientReady}
          onRemoteTrips={handleRemoteTrips}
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
