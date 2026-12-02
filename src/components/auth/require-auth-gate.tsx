"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { useFacieAuth } from "@/lib/auth-state";

export function RequireAuthGate({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useFacieAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-xs font-semibold text-on-surface-variant">
            Verifying your Facie session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-surface-container-lowest rounded-2xl border border-border-stone shadow-sm p-6 sm:p-7 space-y-5">
          <div className="flex flex-col items-center text-center gap-2">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/brand/facie_logo_hd_transparent.png"
                alt="Facie Travel"
                width={118}
                height={40}
                className="h-9 w-auto object-contain"
                priority
              />
            </Link>
            <h1 className="font-display text-xl font-bold text-on-surface mt-1">
              Sign in to access your trip rooms
            </h1>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Enter your email to get a 6-digit verification code. No passwords needed.
            </p>
          </div>

          <EmailOtpForm variant="standalone" submitLabel="Verify & Open Dashboard" />

          <div className="text-center pt-1">
            <Link
              href="/"
              className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors"
            >
              ← Back to Trip Planner
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
