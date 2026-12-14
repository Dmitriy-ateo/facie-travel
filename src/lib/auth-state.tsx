"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useQuery } from "convex/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getMeRef } from "./convex-sync";
import { isSupportedLocale, type SupportedLocale } from "./i18n/config";

const LOCAL_AUTH_KEY = "facie_local_auth_email_v1";
const CLOUD_EMAIL_KEY = "facie_cloud_auth_email_v1";

export interface FacieAuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  /** Server-side payment handle from the user profile (null when unset). */
  paymentHandle: string | null;
  /** Server-side default currency from the user profile (null when unset). */
  defaultCurrency: string | null;
  /** Server-side preferred UI locale from the user profile (null when unset). */
  locale: SupportedLocale | null;
  isLocalDemoAuth: boolean;
  requestEmailOtp: (email: string) => Promise<void>;
  verifyEmailOtp: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const FacieAuthContext = createContext<FacieAuthContextValue | null>(null);

function readSessionValue(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionValue(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function ConvexBackedAuthProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut: convexSignOut } = useAuthActions();
  const remoteMe = useQuery(getMeRef, isAuthenticated ? {} : "skip");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      setSessionEmail(readSessionValue(CLOUD_EMAIL_KEY));
    } else if (!isLoading) {
      setSessionEmail(null);
    }
  }, [isAuthenticated, isLoading]);

  const userId = remoteMe?.userId ?? null;
  const userEmail = remoteMe?.email ?? sessionEmail;
  const userName = remoteMe?.name ?? null;
  const paymentHandle = remoteMe?.paymentHandle ?? null;
  const defaultCurrency = remoteMe?.currency ?? null;
  const locale: SupportedLocale | null = isSupportedLocale(remoteMe?.locale)
    ? remoteMe.locale
    : null;

  const requestEmailOtp = useCallback(
    async (email: string) => {
      const clean = email.trim().toLowerCase();
      await signIn("email-otp", { email: clean });
    },
    [signIn]
  );

  const verifyEmailOtp = useCallback(
    async (email: string, code: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = code.trim();
      const result = await signIn("email-otp", { email: cleanEmail, code: cleanCode });
      if (!result.signingIn) {
        throw new Error("Invalid or expired verification code. Please check and try again.");
      }
      writeSessionValue(CLOUD_EMAIL_KEY, cleanEmail);
      setSessionEmail(cleanEmail);
    },
    [signIn]
  );

  const signOut = useCallback(async () => {
    await convexSignOut();
    writeSessionValue(CLOUD_EMAIL_KEY, null);
    setSessionEmail(null);
  }, [convexSignOut]);

  const value = useMemo<FacieAuthContextValue>(
    () => ({
      isAuthenticated,
      isLoading,
      userId,
      userEmail,
      userName,
      paymentHandle,
      defaultCurrency,
      locale,
      isLocalDemoAuth: false,
      requestEmailOtp,
      verifyEmailOtp,
      signOut,
    }),
    [
      isAuthenticated,
      isLoading,
      userId,
      userEmail,
      userName,
      paymentHandle,
      defaultCurrency,
      locale,
      requestEmailOtp,
      verifyEmailOtp,
      signOut,
    ]
  );

  return <FacieAuthContext.Provider value={value}>{children}</FacieAuthContext.Provider>;
}

export function LocalDemoAuthProvider({ children }: { children: ReactNode }) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setUserEmail(readSessionValue(LOCAL_AUTH_KEY));
    setIsLoading(false);
  }, []);

  const requestEmailOtp = useCallback(async (email: string) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new Error("Please enter a valid email address.");
    }
  }, []);

  const verifyEmailOtp = useCallback(async (email: string, code: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error("Enter a 6-digit numeric verification code.");
    }
    writeSessionValue(LOCAL_AUTH_KEY, cleanEmail);
    setUserEmail(cleanEmail);
  }, []);

  const signOut = useCallback(async () => {
    writeSessionValue(LOCAL_AUTH_KEY, null);
    setUserEmail(null);
  }, []);

  const value = useMemo<FacieAuthContextValue>(
    () => ({
      isAuthenticated: Boolean(userEmail),
      isLoading,
      userId: null,
      userEmail,
      userName: null,
      paymentHandle: null,
      defaultCurrency: null,
      locale: null,
      isLocalDemoAuth: true,
      requestEmailOtp,
      verifyEmailOtp,
      signOut,
    }),
    [userEmail, isLoading, requestEmailOtp, verifyEmailOtp, signOut]
  );

  return <FacieAuthContext.Provider value={value}>{children}</FacieAuthContext.Provider>;
}

export function useFacieAuth(): FacieAuthContextValue {
  const ctx = useContext(FacieAuthContext);
  if (!ctx) {
    throw new Error("useFacieAuth must be used inside ConvexClientProvider");
  }
  return ctx;
}
