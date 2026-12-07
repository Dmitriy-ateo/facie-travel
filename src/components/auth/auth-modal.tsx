"use client";

import Link from "next/link";
import { CheckCircle2, LogOut, UserCheck } from "lucide-react";
import { useState } from "react";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useFacieAuth } from "@/lib/auth-state";

export function AuthHeaderControl() {
  const { isAuthenticated, isLoading, userEmail, signOut } = useFacieAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      setOpen(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-on-surface font-medium hover:text-primary transition-colors"
      >
        {isAuthenticated && <UserCheck className="w-3.5 h-3.5 text-secondary" />}
        <span>{isAuthenticated ? "Account" : "Login"}</span>
      </button>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title={isAuthenticated ? "Your Facie Account" : "Sign in with Email + OTP"}
      >
        {isLoading ? (
          <p className="text-sm text-on-surface-variant py-4">Checking session...</p>
        ) : isAuthenticated ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-secondary-container/40 border border-secondary/20">
              <CheckCircle2 className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
              <div className="text-xs text-on-secondary-container leading-relaxed">
                <strong>Signed in{userEmail ? ` as ${userEmail}` : ""}.</strong> Your trip rooms,
                votes, and encrypted private budget ceilings sync securely.
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-xl border border-border-stone text-xs font-semibold text-on-surface hover:bg-surface-sandstone"
              >
                Done
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <EmailOtpForm
              variant="standalone"
              helperText="Enter your email to receive a one-time 6-digit login code. All trip rooms and consensus votes require a verified session."
              onAuthenticated={() => setOpen(false)}
            />
            <p className="text-[11px] text-on-surface-variant text-center leading-relaxed">
              By signing in, you agree to our{" "}
              <Link
                href="/terms"
                onClick={() => setOpen(false)}
                className="text-primary font-semibold hover:underline"
              >
                Terms of Use
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                onClick={() => setOpen(false)}
                className="text-primary font-semibold hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
