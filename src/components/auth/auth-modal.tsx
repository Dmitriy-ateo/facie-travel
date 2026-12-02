"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth } from "convex/react";
import { CheckCircle2, Lock, LogOut, Sparkles, UserCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ModalDialog } from "@/components/ui/modal-dialog";

const HAS_CONVEX = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

function ConvexAuthControls({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signIn, signOut } = useAuthActions();

  const [flow, setFlow] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 8) {
      setError("Enter a valid email and a password of at least 8 characters.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn("password", { email: email.trim(), password, flow });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Check your credentials or create an account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestSignIn = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await signIn("anonymous");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start guest session.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOut();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isAuthenticated ? "Your Facie Cloud Session" : "Sign in to Facie Travel"}
    >
      {isLoading ? (
        <p className="text-sm text-on-surface-variant py-4">Checking session...</p>
      ) : isAuthenticated ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-secondary-container/40 border border-secondary/20">
            <CheckCircle2 className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
            <div className="text-xs text-on-secondary-container leading-relaxed">
              <strong>Live Convex Sync Active.</strong> Your trip rooms, polls, chat, and
              encrypted private budget ceilings are syncing in real time.
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border-stone text-xs font-semibold text-on-surface hover:bg-surface-sandstone"
            >
              Done
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-on-primary-fixed-variant disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Verify on write to sync rooms, votes, and expenses across devices. Your private budget
            ceiling always stays strictly encrypted (Self + AI only).
          </p>

          <form onSubmit={handlePasswordSubmit} className="space-y-3">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-on-surface mb-1">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-on-surface mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-error">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-colors disabled:opacity-50"
            >
              {submitting
                ? "Verifying..."
                : flow === "signIn"
                ? "Sign in with Email"
                : "Create Account"}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setFlow(flow === "signIn" ? "signUp" : "signIn");
                setError(null);
              }}
              className="text-secondary font-semibold hover:underline"
            >
              {flow === "signIn" ? "Need an account? Sign up" : "Already have an account? Sign in"}
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleGuestSignIn}
              className="inline-flex items-center gap-1 text-on-surface-variant hover:text-primary font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>1-Tap Guest Session</span>
            </button>
          </div>

          <div className="pt-2 border-t border-surface-container flex items-center gap-1.5 text-[11px] text-on-surface-variant">
            <Lock className="w-3.5 h-3.5 text-secondary shrink-0" />
            <span>Powered by Convex Auth · Private budgets never shared with friends</span>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}

function ConvexAuthHeaderTrigger({ onOpen }: { onOpen: () => void }) {
  const { isAuthenticated } = useConvexAuth();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex items-center gap-1.5 text-on-surface font-medium hover:text-primary transition-colors"
    >
      {isAuthenticated && <UserCheck className="w-3.5 h-3.5 text-secondary" />}
      <span>{isAuthenticated ? "Account" : "Login"}</span>
    </button>
  );
}

export function AuthHeaderControl() {
  const [open, setOpen] = useState(false);

  if (!HAS_CONVEX) {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-on-surface font-medium hover:text-primary transition-colors"
        >
          Login
        </button>
        <ModalDialog
          open={open}
          onClose={() => setOpen(false)}
          title="Local Demo Mode"
        >
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Convex cloud URL is not set in this local environment. Run{" "}
            <code className="font-mono text-on-surface">npm run convex:dev</code> to connect your
            local app to Convex Auth, or test live sign-in on production.
          </p>
        </ModalDialog>
      </>
    );
  }

  return (
    <>
      <ConvexAuthHeaderTrigger onOpen={() => setOpen(true)} />
      <ConvexAuthControls open={open} onClose={() => setOpen(false)} />
    </>
  );
}
