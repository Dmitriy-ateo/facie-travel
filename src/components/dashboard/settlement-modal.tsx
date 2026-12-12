"use client";

import { useState } from "react";
import { AlertTriangle, Check, CheckCircle2, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { ExpenseEditPatch, SettlementTransfer, TripExpense } from "@/lib/types";

interface SettlementModalProps {
  open: boolean;
  onClose: () => void;
  transfers: SettlementTransfer[];
  expenses: TripExpense[];
  currentUserId: string;
  organizerId: string;
  onUpdateSettlement: (settlementId: string, status: SettlementTransfer["status"]) => void;
  onFlagDispute: (expenseId: string, note: string) => void;
  onResolveDispute: (expenseId: string) => void;
  onUpdateExpense: (expenseId: string, patch: ExpenseEditPatch) => void;
  onDeleteExpense: (expenseId: string) => void;
}

function SettlementTransferRow({
  tr,
  currentUserId,
  isOrganizer,
  onUpdateSettlement,
}: {
  tr: SettlementTransfer;
  currentUserId: string;
  isOrganizer: boolean;
  onUpdateSettlement: SettlementModalProps["onUpdateSettlement"];
}) {
              const canMarkPaid = tr.fromUserId === currentUserId || isOrganizer;
              const canConfirm = tr.toUserId === currentUserId || isOrganizer;
              // The pay link is resolved SERVER-SIDE from the settlement registry slug
              // (facie.to/pay) — no client-supplied handle/amount is ever trusted.
              const payLink = tr.payLinkSlug
                ? `/api/pay/${encodeURIComponent(tr.payLinkSlug)}`
                : null;

              return (
                <div
                  key={tr.id}
                  className="p-3.5 rounded-xl bg-surface-sandstone/60 border border-border-stone flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm text-on-surface">
                      <strong>{tr.fromName}</strong> pays <strong>{tr.toName}</strong>
                    </div>
                    <span className="font-display text-base font-bold text-primary tabular-nums">
                      €{tr.amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        tr.status === "confirmed_received"
                          ? "bg-secondary-container text-on-secondary-container"
                          : tr.status === "pending_confirmation"
                          ? "bg-warning-ochre/20 text-warning-ochre"
                          : "bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      {tr.status === "confirmed_received"
                        ? "Confirmed Received ✓"
                        : tr.status === "pending_confirmation"
                        ? "Pending Creditor Confirmation"
                        : "Unpaid"}
                    </span>

                    <div className="flex items-center gap-2">
                      {tr.status === "pending" && canMarkPaid && (
                        <>
                          {payLink ? (
                            <a
                              href={payLink}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-border-stone text-xs font-semibold text-on-surface hover:text-secondary inline-flex items-center gap-1"
                            >
                              <span>Pay via Facie</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span
                              title="This settlement is not synced to the registry yet — add your payment handle in Settings and reopen the room."
                              className="px-2.5 py-1 rounded-lg bg-surface-container-low border border-border-stone text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1"
                            >
                              <span>Link unavailable</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onUpdateSettlement(tr.id, "pending_confirmation")}
                            className="px-2.5 py-1 rounded-lg bg-primary-container text-white text-xs font-semibold hover:bg-primary"
                          >
                            Mark as Paid
                          </button>
                        </>
                      )}
                      {tr.status === "pending_confirmation" && canConfirm && (
                        <button
                          type="button"
                          onClick={() => onUpdateSettlement(tr.id, "confirmed_received")}
                          className="px-2.5 py-1 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Confirm Received
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
}

export function SettlementModal({
  open,
  onClose,
  transfers,
  expenses,
  currentUserId,
  organizerId,
  onUpdateSettlement,
  onFlagDispute,
  onResolveDispute,
  onUpdateExpense,
  onDeleteExpense,
}: SettlementModalProps) {
  const [disputeNote, setDisputeNote] = useState("");
  const [disputingExpenseId, setDisputingExpenseId] = useState<string | null>(null);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);
  const isOrganizer = currentUserId === organizerId;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Group Ledger & Two-Phase Settlement"
      subtitle="Non-custodial: Facie computes minimal transfers and redirects to your payment app."
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <h3 className="font-display text-sm font-semibold text-on-surface">
            Minimum Transfers to Settle ({transfers.length})
          </h3>
          {transfers.length === 0 ? (
            <div className="p-4 rounded-xl bg-secondary-container/30 text-on-secondary-container text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              All balances are settled!
            </div>
          ) : (
            transfers.map((tr) => (
              <SettlementTransferRow
                key={tr.id}
                tr={tr}
                currentUserId={currentUserId}
                isOrganizer={isOrganizer}
                onUpdateSettlement={onUpdateSettlement}
              />
            ))
          )}
        </div>

        <div className="flex flex-col gap-2 pt-3 border-t border-border-stone">
          <h3 className="font-display text-sm font-semibold text-on-surface">
            Logged Expenses ({expenses.length})
          </h3>
          {expenses.map((exp) => {
            const canDispute =
              exp.taggedParticipantIds.includes(currentUserId) ||
              exp.payerId === currentUserId ||
              isOrganizer;
            const canResolve = exp.payerId === currentUserId || isOrganizer;
            const canDeleteExpense = exp.payerId === currentUserId || isOrganizer;
            const canEditExpense = canDeleteExpense || exp.taggedParticipantIds.includes(currentUserId);

            return (
              <div
                key={exp.id}
                className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-on-surface">{exp.description}</span>
                    <span className="text-on-surface-variant ml-2">Paid by {exp.payerName}</span>
                  </div>
                  <span className="font-bold text-on-surface tabular-nums">
                    €{exp.amount.toFixed(2)}
                  </span>
                </div>

                {editingExpenseId === exp.id ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      aria-label="Expense description"
                      className="flex-1 min-w-[120px] px-2 py-1 rounded border border-border-stone bg-white text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      aria-label="Expense amount"
                      className="w-20 px-2 py-1 rounded border border-border-stone bg-white text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const patch: ExpenseEditPatch = {};
                        if (editDescription.trim() && editDescription.trim() !== exp.description) {
                          patch.description = editDescription.trim();
                        }
                        const amt = Number(editAmount);
                        if (editAmount !== "" && Number.isFinite(amt) && amt > 0 && amt !== exp.amount) {
                          patch.amount = Math.round(amt * 100) / 100;
                        }
                        if (Object.keys(patch).length > 0) {
                          onUpdateExpense(exp.id, patch);
                        }
                        setEditingExpenseId(null);
                      }}
                      className="px-2 py-1 rounded bg-primary text-white font-semibold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingExpenseId(null)}
                      className="px-2 py-1 rounded text-on-surface-variant hover:text-on-surface"
                    >
                      Cancel
                    </button>
                  </div>
                ) : exp.status === "disputed" ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] text-warning-ochre font-semibold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Disputed: {exp.disputeNote}</span>
                    </div>
                    {canResolve && (
                      <button
                        type="button"
                        onClick={() => onResolveDispute(exp.id)}
                        className="text-[11px] font-semibold text-secondary hover:underline shrink-0"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                ) : disputingExpenseId === exp.id ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="text"
                      value={disputeNote}
                      onChange={(e) => setDisputeNote(e.target.value)}
                      placeholder="Reason for split dispute..."
                      className="flex-1 px-2 py-1 rounded border border-border-stone bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (disputeNote.trim()) {
                          onFlagDispute(exp.id, disputeNote.trim());
                        }
                        setDisputingExpenseId(null);
                        setDisputeNote("");
                      }}
                      className="px-2 py-1 rounded bg-warning-ochre text-white font-semibold"
                    >
                      Flag
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                    <span>Split equally ({exp.taggedParticipantIds.length} members)</span>
                    <div className="flex items-center gap-2">
                      {canDispute && (
                        <button
                          type="button"
                          onClick={() => setDisputingExpenseId(exp.id)}
                          className="text-on-surface-variant hover:text-warning-ochre underline"
                        >
                          Dispute split
                        </button>
                      )}
                      {canEditExpense && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExpenseId(exp.id);
                            setEditDescription(exp.description);
                            setEditAmount(String(exp.amount));
                            setDisputingExpenseId(null);
                          }}
                          className="inline-flex items-center gap-1 text-on-surface-variant hover:text-on-surface underline"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                      )}
                      {canDeleteExpense && (
                        <button
                          type="button"
                          onClick={() => {
                            if (deletingExpenseId === exp.id) {
                              onDeleteExpense(exp.id);
                              setDeletingExpenseId(null);
                            } else {
                              setDeletingExpenseId(exp.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1 underline ${
                            deletingExpenseId === exp.id
                              ? "text-error font-semibold"
                              : "text-on-surface-variant hover:text-error"
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                          {deletingExpenseId === exp.id ? "Confirm delete?" : "Delete"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </ModalDialog>
  );
}
