"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { resolveMemberDisplayName } from "@/lib/expenses-summary";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { TripExpense, TripParticipant } from "@/lib/types";

interface AddExpenseModalProps {
  open: boolean;
  onClose: () => void;
  currency: string;
  activeParticipants: TripParticipant[];
  currentUserId: string;
  currentUserName: string;
  onSubmit: (expense: Omit<TripExpense, "id" | "incurredAt" | "status">) => void;
}

export function AddExpenseModal({
  open,
  onClose,
  currency,
  activeParticipants,
  currentUserId,
  currentUserName,
  onSubmit,
}: AddExpenseModalProps) {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payerId, setPayerId] = useState(currentUserId);
  const [taggedIds, setTaggedIds] = useState<string[]>([]);
  const wasOpenRef = useRef(false);

  // Reset form fields only when the modal transitions from closed -> open,
  // never on real-time Convex updates while the user is typing.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDescription("");
      setAmount("");
      const defaultPayer = activeParticipants.some((p) => p.userId === currentUserId)
        ? currentUserId
        : activeParticipants[0]?.userId ?? currentUserId;
      setPayerId(defaultPayer);
      setTaggedIds(activeParticipants.map((p) => p.userId));
    }
    wasOpenRef.current = open;
  }, [open, currentUserId, activeParticipants]);

  const parsedAmount = Number(amount);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 && parsedAmount <= 100000;
  const canSubmit = Boolean(description.trim() && validAmount && taggedIds.length > 0);
  const perPersonPreview = canSubmit ? parsedAmount / taggedIds.length : 0;

  const toggleParticipant = (userId: string) => {
    setTaggedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const payer = activeParticipants.find((p) => p.userId === payerId);
    const resolvedPayer = payer
      ? resolveMemberDisplayName(payer.userId, payer.name, currentUserId, currentUserName).name
      : currentUserName;
    onSubmit({
      payerId,
      payerName: resolvedPayer,
      amount: Math.round(parsedAmount * 100) / 100,
      currency,
      description: description.trim(),
      splitType: "equal",
      taggedParticipantIds: Array.from(new Set(taggedIds)),
    });
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={t("addExpenseTitle")}
      subtitle={t("addExpenseSubtitle")}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-sm">
        <div>
          <label
            htmlFor="expense-description"
            className="text-xs font-semibold text-on-surface block mb-1"
          >
            {t("descriptionLabel")}
          </label>
          <input
            id="expense-description"
            type="text"
            required
            autoFocus
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("descriptionPlaceholder")}
            className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-low/50 text-sm focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="expense-amount"
              className="text-xs font-semibold text-on-surface block mb-1"
            >
              {t("amountLabel")} ({currency})
            </label>
            <input
              id="expense-amount"
              type="number"
              required
              min="0.01"
              max="100000"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-low/50 text-sm tabular-nums focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label
              htmlFor="expense-payer"
              className="text-xs font-semibold text-on-surface block mb-1"
            >
              {t("paidByFieldLabel")}
            </label>
            <select
              id="expense-payer"
              value={payerId}
              onChange={(e) => setPayerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-low/50 text-sm focus:outline-none focus:border-primary"
            >
              {activeParticipants.map((p) => {
                const display = resolveMemberDisplayName(
                  p.userId,
                  p.name,
                  currentUserId,
                  currentUserName
                );
                return (
                  <option key={p.userId} value={p.userId}>
                    {p.userId === currentUserId ? `${display.name} (${t("youBadge")})` : display.name}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div>
          <span className="text-xs font-semibold text-on-surface block mb-1.5">
            {t("splitWithFieldLabel")}
          </span>
          <div className="flex flex-wrap gap-2">
            {activeParticipants.map((p) => {
              const checked = taggedIds.includes(p.userId);
              const display = resolveMemberDisplayName(
                p.userId,
                p.name,
                currentUserId,
                currentUserName
              );
              return (
                <button
                  key={p.userId}
                  type="button"
                  onClick={() => toggleParticipant(p.userId)}
                  aria-pressed={checked}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    checked
                      ? "bg-primary text-on-primary border-primary"
                      : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-primary"
                  }`}
                >
                  <span>{display.initials}</span>
                  <span>
                    {p.userId === currentUserId
                      ? `${display.name} (${t("youBadge")})`
                      : display.name}
                  </span>
                </button>
              );
            })}
          </div>
          {validAmount && taggedIds.length > 0 && (
            <p className="text-[11px] text-on-surface-variant mt-2 tabular-nums">
              {t("equalShare", { amount: formatCurrencyExact(perPersonPreview, currency) })}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-bold text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
          >
            {tCommon("cancel")}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-container disabled:opacity-50 transition-colors cursor-pointer"
          >
            {t("saveExpense")}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
