"use client";

import { useState, type FormEvent } from "react";
import { Check, Pencil, Sparkles, Trash2 } from "lucide-react";
import { formatShortIsoLabel } from "@/lib/stay-shortlist";
import { useFacieStore } from "@/lib/store";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripBooking, TripExpense, TripRoom } from "@/lib/types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIso(value: unknown): string | undefined {
  return typeof value === "string" && ISO_DATE_RE.test(value) ? value : undefined;
}

function parseNum(value: unknown, min: number, max: number): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

function parseStr(value: unknown, max: number): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

/** Shared card chrome: header, applied / dismissed / unavailable terminal states. */
function ActionCardShell({
  icon,
  title,
  subtitle,
  terminal,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  terminal?: { label: string; tone: "applied" | "muted" } | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="mt-1.5 rounded-xl bg-surface-container-lowest ring-1 ring-border-stone/60 shadow-2xs p-3 flex flex-col gap-2.5 max-w-[320px]">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-secondary-container/70 text-on-secondary-container flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-on-surface leading-tight">{title}</div>
          <div className="text-[10px] text-on-surface-variant truncate">{subtitle}</div>
        </div>
      </div>
      {terminal ? (
        <div
          className={`text-[11px] font-semibold flex items-center gap-1.5 ${
            terminal.tone === "applied" ? "text-secondary" : "text-on-surface-variant"
          }`}
        >
          {terminal.tone === "applied" && <Check className="w-3.5 h-3.5" />}
          {terminal.label}
        </div>
      ) : (
        children
      )}
    </div>
  );
}

interface BookingActionCardProps {
  trip: TripRoom;
  rawPayload?: Record<string, unknown>;
}

/**
 * Confirmation card for the AI's `update_booking` / `cancel_booking` proposals.
 * Applying calls the same store actions as the manual UI (server re-validates RBAC).
 */
export function BookingActionCard({ trip, rawPayload }: BookingActionCardProps) {
  const { updateBooking, cancelBooking, currentUser } = useFacieStore();
  const payload = rawPayload ?? {};
  const action = payload.action === "cancel" ? "cancel" : "update";
  const bookingId = parseStr(payload.bookingId, 64) ?? "";
  const bookingTitle = parseStr(payload.bookingTitle, 140) ?? "a reservation";
  const booking: TripBooking | undefined = trip.bookings.find((b) => b.id === bookingId);

  const proposed = (payload.proposed ?? {}) as Record<string, unknown>;
  const [start, setStart] = useState(
    () => parseIso(proposed.startDateIso) ?? booking?.startDateIso ?? ""
  );
  const [end, setEnd] = useState(() => parseIso(proposed.endDateIso) ?? booking?.endDateIso ?? "");
  const [cost, setCost] = useState(
    () => String(parseNum(proposed.totalCost, 0, 500000) ?? booking?.totalCost ?? "")
  );
  const [applied, setApplied] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!bookingId) return null;

  if (dismissed) {
    return (
      <ActionCardShell
        icon={<Sparkles className="w-3.5 h-3.5" />}
        title={`Proposal for “${bookingTitle}”`}
        subtitle="Booking"
        terminal={{ label: "Dismissed", tone: "muted" }}
      />
    );
  }
  if (applied) {
    return (
      <ActionCardShell
        icon={<Sparkles className="w-3.5 h-3.5" />}
        title={`Proposal for “${bookingTitle}”`}
        subtitle={action === "cancel" ? "Cancelled" : "Updated"}
        terminal={{ label: "Applied — the crew can see the change", tone: "applied" }}
      />
    );
  }
  if (!booking || booking.status === "cancelled") {
    return (
      <ActionCardShell
        icon={<Sparkles className="w-3.5 h-3.5" />}
        title={`Proposal for “${bookingTitle}”`}
        subtitle="Booking"
        terminal={{
          label:
            action === "cancel" ? "Already cancelled" : "No longer available",
          tone: "muted",
        }}
      />
    );
  }

  const canApply =
    currentUser &&
    (currentUser.userId === "" ||
      trip.organizerId === currentUser.userId ||
      booking.proposedByUserId === currentUser.userId ||
      booking.paidByUserId === currentUser.userId);

  const handleApply = (e: FormEvent) => {
    e.preventDefault();
    if (!canApply) return;
    if (action === "cancel") {
      cancelBooking(trip.slug, booking.id);
      setApplied(true);
      return;
    }
    const patch: Record<string, unknown> = {};
    if (ISO_DATE_RE.test(start)) patch.startDateIso = start;
    if (ISO_DATE_RE.test(end)) patch.endDateIso = end;
    const costNum = Number(cost);
    if (cost.trim() !== "" && Number.isFinite(costNum) && costNum >= 0 && costNum !== booking.totalCost) {
      patch.totalCost = Math.round(costNum * 100) / 100;
    }
    if (Object.keys(patch).length === 0) return;
    updateBooking(trip.slug, booking.id, patch);
    setApplied(true);
  };

  return (
    <ActionCardShell
      icon={action === "cancel" ? <Trash2 className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
      title={`Proposal for “${bookingTitle}”`}
      subtitle={
        action === "cancel"
          ? "Cancel this reservation"
          : `Now ${formatShortIsoLabel(booking.startDateIso, booking.checkInLabel)}${
              booking.checkOutLabel ? ` – ${booking.checkOutLabel}` : ""
            } · ${formatCurrencyExact(booking.totalCost, booking.currency || trip.currency)}`
      }
    >
      {action === "update" ? (
        <form onSubmit={handleApply} className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] font-semibold text-on-surface-variant">Start date</span>
              <input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-border-stone bg-surface-container-low/50 text-[11px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-[10px] font-semibold text-on-surface-variant">End date</span>
              <input
                type="date"
                value={end}
                min={start || undefined}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-border-stone bg-surface-container-low/50 text-[11px] tabular-nums"
              />
            </label>
          </div>
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-on-surface-variant">
              Total cost ({booking.currency || trip.currency})
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg border border-border-stone bg-surface-container-low/50 text-[11px] tabular-nums"
            />
          </label>
          <CardApplyRow
            onApply={handleApply}
            onDismiss={() => setDismissed(true)}
            applyLabel="Apply update"
            applyDisabled={!canApply}
            hint={!canApply ? "Only the organizer, author, or payer can apply." : undefined}
          />
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          {typeof proposed.reason === "string" && proposed.reason && (
            <p className="text-[11px] text-on-surface-variant">Reason: {proposed.reason}</p>
          )}
          <p className="text-[11px] text-on-surface-variant">
            Removed from the plan — any shared-ledger entry stays untouched.
          </p>
          <CardApplyRow
            onApply={handleApply}
            onDismiss={() => setDismissed(true)}
            applyLabel="Cancel reservation"
            applyDisabled={!canApply}
            applyTone="danger"
            hint={!canApply ? "Only the organizer, author, or payer can cancel." : undefined}
          />
        </div>
      )}
    </ActionCardShell>
  );
}

interface ExpenseActionCardProps {
  trip: TripRoom;
  rawPayload?: Record<string, unknown>;
}

/** Confirmation card for the AI's `update_expense` / `delete_expense` proposals. */
export function ExpenseActionCard({ trip, rawPayload }: ExpenseActionCardProps) {
  const { updateExpense, deleteExpense, currentUser } = useFacieStore();
  const payload = rawPayload ?? {};
  const action = payload.action === "delete" ? "delete" : "update";
  const expenseId = parseStr(payload.expenseId, 64) ?? "";
  const expense: TripExpense | undefined = trip.expenses.find((e) => e.id === expenseId);

  const current = (payload.current ?? {}) as Record<string, unknown>;
  const proposed = (payload.proposed ?? {}) as Record<string, unknown>;
  const currency =
    (typeof current.currency === "string" && current.currency) || trip.currency;
  const descriptionFallback = typeof current.description === "string" ? current.description : "";

  const [description, setDescription] = useState(
    () => parseStr(proposed.description, 160) ?? descriptionFallback
  );
  const [amount, setAmount] = useState(
    () => String(parseNum(proposed.amount, 0.01, 100000) ?? (current.amount as number) ?? "")
  );
  const [applied, setApplied] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!expenseId) return null;

  if (dismissed) {
    return (
      <ActionCardShell
        icon={<Sparkles className="w-3.5 h-3.5" />}
        title="Shared expense"
        subtitle="Ledger"
        terminal={{ label: "Dismissed", tone: "muted" }}
      />
    );
  }
  if (applied) {
    return (
      <ActionCardShell
        icon={<Sparkles className="w-3.5 h-3.5" />}
        title="Shared expense"
        subtitle={action === "delete" ? "Removed" : "Updated"}
        terminal={{ label: "Applied — balances recalculated", tone: "applied" }}
      />
    );
  }
  if (!expense) {
    return (
      <ActionCardShell
        icon={<Sparkles className="w-3.5 h-3.5" />}
        title="Shared expense"
        subtitle="Ledger"
        terminal={{ label: "No longer in the ledger", tone: "muted" }}
      />
    );
  }

  const canApply =
    currentUser &&
    (currentUser.userId === "" ||
      trip.organizerId === currentUser.userId ||
      expense.payerId === currentUser.userId ||
      (action === "delete" ? false : expense.taggedParticipantIds.includes(currentUser.userId)));

  const handleApply = (e: FormEvent) => {
    e.preventDefault();
    if (!canApply) return;
    if (action === "delete") {
      deleteExpense(trip.slug, expense.id);
      setApplied(true);
      return;
    }
    const patch: Record<string, unknown> = {};
    if (description.trim() && description.trim() !== expense.description) {
      patch.description = description.trim();
    }
    const amountNum = Number(amount);
    if (amount.trim() !== "" && Number.isFinite(amountNum) && amountNum > 0 && amountNum !== expense.amount) {
      patch.amount = Math.round(amountNum * 100) / 100;
    }
    if (Object.keys(patch).length === 0) return;
    updateExpense(trip.slug, expense.id, patch);
    setApplied(true);
  };

  return (
    <ActionCardShell
      icon={action === "delete" ? <Trash2 className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
      title={`“${expense.description}”`}
      subtitle={`${formatCurrencyExact(expense.amount, currency || trip.currency)} · paid by ${expense.payerName}`}
    >
      {action === "update" ? (
        <form onSubmit={handleApply} className="flex flex-col gap-2">
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-on-surface-variant">Description</span>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg border border-border-stone bg-surface-container-low/50 text-[11px]"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-on-surface-variant">
              Amount ({currency || trip.currency})
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg border border-border-stone bg-surface-container-low/50 text-[11px] tabular-nums"
            />
          </label>
          <CardApplyRow
            onApply={handleApply}
            onDismiss={() => setDismissed(true)}
            applyLabel="Apply update"
            applyDisabled={!canApply}
            hint={!canApply ? "Only the payer or the organizer can apply." : undefined}
          />
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          {typeof proposed.reason === "string" && proposed.reason && (
            <p className="text-[11px] text-on-surface-variant">Reason: {proposed.reason}</p>
          )}
          <p className="text-[11px] text-on-surface-variant">
            Removed from the ledger — splits &amp; balances recalculate.
          </p>
          <CardApplyRow
            onApply={handleApply}
            onDismiss={() => setDismissed(true)}
            applyLabel="Delete expense"
            applyDisabled={!canApply}
            applyTone="danger"
            hint={!canApply ? "Only the payer or the organizer can delete." : undefined}
          />
        </div>
      )}
    </ActionCardShell>
  );
}

function CardApplyRow({
  onApply,
  onDismiss,
  applyLabel,
  applyDisabled,
  applyTone,
  hint,
}: {
  onApply: (e: FormEvent) => void;
  onDismiss: () => void;
  applyLabel: string;
  applyDisabled?: boolean;
  applyTone?: "danger";
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <button
        type="button"
        disabled={applyDisabled}
        onClick={onApply}
        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white disabled:opacity-45 disabled:cursor-not-allowed ${
          applyTone === "danger" ? "bg-error hover:opacity-90" : "bg-primary hover:bg-on-primary-fixed-variant"
        } transition-colors`}
      >
        {applyLabel}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="text-[11px] font-semibold text-on-surface-variant hover:text-on-surface"
      >
        Dismiss
      </button>
      {applyDisabled && hint ? (
        <span className="text-[10px] text-on-surface-variant">{hint}</span>
      ) : null}
    </div>
  );
}
