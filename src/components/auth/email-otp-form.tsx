"use client";

import { ArrowRight, KeyRound, Lock, Mail, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useFacieAuth } from "@/lib/auth-state";

interface EmailOtpFormProps {
  variant?: "inline" | "standalone";
  initialEmail?: string;
  submitLabel?: string;
  helperText?: string;
  onAuthenticated?: (email: string) => void;
}

export function EmailOtpForm({
  variant = "standalone",
  initialEmail = "",
  submitLabel = "Verify & Continue",
  helperText,
  onAuthenticated,
}: EmailOtpFormProps) {
  const { isLocalDemoAuth, requestEmailOtp, verifyEmailOtp } = useFacieAuth();
  const [phase, setPhase] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const didInitEmailRef = useRef(Boolean(initialEmail));

  useEffect(() => {
    if (!didInitEmailRef.current && initialEmail) {
      didInitEmailRef.current = true;
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleSendCode = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await requestEmailOtp(clean);
      setEmail(clean);
      setPhase("code");
      setCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault();
    if (verified || submitting) return;
    const digits = code.replace(/\D/g, "");
    if (digits.length !== 6) {
      setError("Enter the 6-digit code sent to your email.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await verifyEmailOtp(email, digits);
      setVerified(true);
      onAuthenticated?.(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired code. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await requestEmailOtp(email);
      setCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const containerClass =
    variant === "inline"
      ? "bg-surface-container-lowest rounded-xl p-4 border border-border-stone space-y-3"
      : "space-y-4";

  return (
    <div className={containerClass}>
      {helperText && (
        <p className="text-xs text-on-surface-variant leading-relaxed">{helperText}</p>
      )}

      {phase === "email" ? (
        <form onSubmit={handleSendCode} className="space-y-3">
          <div>
            <label
              htmlFor={`otp-email-${variant}`}
              className="block text-xs font-semibold text-on-surface mb-1"
            >
              Email address
            </label>
            <div className="relative flex items-center">
              <Mail className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none" />
              <input
                id={`otp-email-${variant}`}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-primary text-white text-xs font-semibold shadow hover:bg-on-primary-fixed-variant transition-colors disabled:opacity-50"
          >
            <span>{submitting ? "Sending code..." : "Send 6-digit login code"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} className="space-y-3">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>
              Code sent to <strong className="text-on-surface">{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setPhase("email");
                setCode("");
                setError(null);
              }}
              className="text-secondary font-semibold hover:underline"
            >
              Change
            </button>
          </div>

          <div>
            <label
              htmlFor={`otp-code-${variant}`}
              className="block text-xs font-semibold text-on-surface mb-1"
            >
              6-digit verification code
            </label>
            <div className="relative flex items-center">
              <KeyRound className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none" />
              <input
                id={`otp-code-${variant}`}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={12}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-border-stone bg-surface-container-low/60 text-sm font-mono tracking-[0.25em] text-on-surface focus:outline-none focus:border-secondary"
              />
            </div>
            {isLocalDemoAuth && (
              <p className="mt-1 text-[11px] text-secondary font-medium">
                Local offline dev mode: enter any 6 digits (e.g. 123456) to verify.
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || verified || code.length < 6}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-secondary text-white text-xs font-semibold shadow hover:bg-on-secondary-container transition-colors disabled:opacity-50"
          >
            <span>
              {verified
                ? "Verified! Finishing sign-in..."
                : submitting
                  ? "Verifying..."
                  : submitLabel}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center justify-between text-[11px] text-on-surface-variant pt-0.5">
            <span>Didn&apos;t receive it?</span>
            <button
              type="button"
              disabled={cooldown > 0 || submitting || verified}
              onClick={handleResend}
              className="inline-flex items-center gap-1 text-secondary font-semibold hover:underline disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}</span>
            </button>
          </div>
        </form>
      )}

      <div className="pt-2 border-t border-surface-container flex items-center gap-1.5 text-[11px] text-on-surface-variant">
        <Lock className="w-3.5 h-3.5 text-secondary shrink-0" />
        <span>Passwordless Email + OTP · Private budgets stay strictly Self + AI only</span>
      </div>
    </div>
  );
}
