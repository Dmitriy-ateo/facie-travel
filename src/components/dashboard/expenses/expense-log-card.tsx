"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Pencil, Trash2 } from "lucide-react";
import { formatExpenseDate, type ParticipantDisplayInfo } from "@/lib/expenses-summary";
import { formatCurrencyExact } from "@/lib/trip-card-display";
import type { ExpenseEditPatch, TripExpense } from "@/lib/types";

type ExpenseLogFilter = "all" | "disputed" | "mine";

function ExpenseRowFooter({
  exp,
  canDispute,
  canResolve,
  canEdit,
  canDelete,
  editing,
  disputing,
  editDescription,
  editAmount,
  disputeNote,
  confirmDelete,
  setEditDescription,
  setEditAmount,
  setDisputeNote,
  setEditing,
  setDisputing,
  setConfirmDelete,
  onSaveEdit,
  onFlagDispute,
  onResolveDispute,
  onDeleteExpense,
}: {
  exp: TripExpense;
  canDispute: boolean;
  canResolve: boolean;
  canEdit: boolean;
  canDelete: boolean;
  editing: boolean;
  disputing: boolean;
  editDescription: string;
  editAmount: string;
  disputeNote: string;
  confirmDelete: boolean;
  setEditDescription: (v: string) => void;
  setEditAmount: (v: string) => void;
  setDisputeNote: (v: string) => void;
  setEditing: (v: boolean) => void;
  setDisputing: (v: boolean) => void;
  setConfirmDelete: (v: boolean) => void;
  onSaveEdit: () => void;
  onFlagDispute: (expenseId: string, note: string) => void;
  onResolveDispute: (expenseId: string) => void;
  onDeleteExpense: (expenseId: string) => void;
}) {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");

  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveEdit();
        }}
        className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-outline-variant/60"
      >
        <input
          type="text"
          required
          value={editDescription}
          onChange={(e) => setEditDescription(e.target.value)}
          aria-label={t("descriptionLabel")}
          className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs"
        />
        <input
          type="number"
          required
          min={0.01}
          max={100000}
          step="0.01"
          value={editAmount}
          onChange={(e) => setEditAmount(e.target.value)}
          aria-label={t("amountLabel")}
          className="w-24 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs tabular-nums"
        />
        <button
          type="submit"
          className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-bold cursor-pointer"
        >
          {t("saveAction")}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="px-2 py-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer"
        >
          {tCommon("cancel")}
        </button>
      </form>
    );
  }

  if (exp.status === "disputed") {
    return (
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
        <span className="text-[11px] font-semibold text-warning flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{exp.disputeNote}</span>
        </span>
        {canResolve && (
          <button
            type="button"
            onClick={() => onResolveDispute(exp.id)}
            className="text-[11px] font-bold text-secondary hover:underline shrink-0 cursor-pointer"
          >
            {t("resolveAction")}
          </button>
        )}
      </div>
    );
  }

  if (disputing) {
    return (
      <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-outline-variant/60">
        <input
          type="text"
          value={disputeNote}
          onChange={(e) => setDisputeNote(e.target.value)}
          placeholder={t("disputePlaceholder")}
          className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (disputeNote.trim()) onFlagDispute(exp.id, disputeNote.trim());
            setDisputing(false);
            setDisputeNote("");
          }}
          className="px-3 py-1.5 rounded-lg bg-warning text-white font-bold cursor-pointer"
        >
          {t("flagAction")}
        </button>
        <button
          type="button"
          onClick={() => setDisputing(false)}
          className="px-2 py-1.5 text-on-surface-variant cursor-pointer"
        >
          {tCommon("cancel")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant/60 text-[11px]">
      {canDispute && (
        <button
          type="button"
          onClick={() => setDisputing(true)}
          className="text-on-surface-variant hover:text-warning font-semibold cursor-pointer"
        >
          {t("disputeAction")}
        </button>
      )}
      {canEdit && (
        <button
          type="button"
          onClick={() => {
            setEditing(true);
            setEditDescription(exp.description);
            setEditAmount(String(exp.amount));
            setDisputing(false);
          }}
          className="inline-flex items-center gap-1 text-on-surface-variant hover:text-on-surface font-semibold cursor-pointer"
        >
          <Pencil className="w-3 h-3" aria-hidden="true" />
          {tCommon("edit")}
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          onClick={() => {
            if (confirmDelete) {
              onDeleteExpense(exp.id);
              setConfirmDelete(false);
            } else {
              setConfirmDelete(true);
            }
          }}
          onBlur={() => setConfirmDelete(false)}
          className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
            confirmDelete ? "text-error font-bold" : "text-on-surface-variant hover:text-error"
          }`}
        >
          <Trash2 className="w-3 h-3" aria-hidden="true" />
          {confirmDelete ? t("confirmDeleteAction") : tCommon("remove")}
        </button>
      )}
    </div>
  );
}

function ExpenseLogRow({
  exp,
  currency,
  currentUserId,
  isOrganizer,
  participantMap,
  onFlagDispute,
  onResolveDispute,
  onUpdateExpense,
  onDeleteExpense,
}: {
  exp: TripExpense;
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  participantMap: Map<string, ParticipantDisplayInfo>;
  onFlagDispute: (expenseId: string, note: string) => void;
  onResolveDispute: (expenseId: string) => void;
  onUpdateExpense: (expenseId: string, patch: ExpenseEditPatch) => void;
  onDeleteExpense: (expenseId: string) => void;
}) {
  const t = useTranslations("expenses");
  const locale = useLocale();
  const [disputing, setDisputing] = useState(false);
  const [disputeNote, setDisputeNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [editDescription, setEditDescription] = useState(exp.description);
  const [editAmount, setEditAmount] = useState(String(exp.amount));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canDispute =
    exp.taggedParticipantIds.includes(currentUserId) ||
    exp.payerId === currentUserId ||
    isOrganizer;
  const canResolve = exp.payerId === currentUserId || isOrganizer;
  const canDelete = exp.payerId === currentUserId || isOrganizer;
  const canEdit = canDelete || exp.taggedParticipantIds.includes(currentUserId);

  const uniqueTaggedIds = Array.from(new Set(exp.taggedParticipantIds));
  const taggedInfos = uniqueTaggedIds.map((id) => ({
    id,
    name: participantMap.get(id)?.name ?? id,
    initials: participantMap.get(id)?.initials ?? id.slice(0, 2).toUpperCase(),
  }));
  const perMember = uniqueTaggedIds.length > 0 ? exp.amount / uniqueTaggedIds.length : exp.amount;
  const payerDisplay = participantMap.get(exp.payerId)?.name ?? exp.payerName;
  const dateLabel = formatExpenseDate(exp.incurredAt, locale);
  const rowCurrency = exp.currency || currency;

  const handleSaveEdit = () => {
    const patch: ExpenseEditPatch = {};
    const cleanDesc = editDescription.trim();
    if (cleanDesc && cleanDesc !== exp.description) patch.description = cleanDesc;
    const amt = Number(editAmount);
    if (editAmount !== "" && Number.isFinite(amt) && amt > 0 && amt !== exp.amount) {
      patch.amount = Math.round(amt * 100) / 100;
    }
    if (Object.keys(patch).length > 0) onUpdateExpense(exp.id, patch);
    setEditing(false);
  };

  return (
    <article className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/60 flex flex-col gap-2.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-display text-sm font-bold text-on-surface leading-snug">
              {exp.description}
            </h3>
            {exp.status === "disputed" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container text-[10px] font-bold">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                {t("disputedBadge")}
              </span>
            )}
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {t("paidByLabel", { name: payerDisplay })}
            {dateLabel ? ` · ${dateLabel}` : ""}
          </p>
        </div>

        <div className="text-right shrink-0 tabular-nums">
          <div className="font-display text-base font-bold text-on-surface">
            {formatCurrencyExact(exp.amount, rowCurrency)}
          </div>
          <div className="text-[11px] text-on-surface-variant">
            {t("perPersonSplit", { amount: formatCurrencyExact(perMember, rowCurrency) })}
          </div>
        </div>
      </div>

      {/* Who the expense is split with */}
      <div className="flex items-center gap-2 flex-wrap pt-1">
        <div className="flex -space-x-1.5 shrink-0">
          {taggedInfos.slice(0, 5).map((member) => (
            <span
              key={member.id}
              title={member.name}
              className="w-5 h-5 rounded-full bg-primary text-on-primary text-[9px] font-bold flex items-center justify-center ring-2 ring-surface-container-low"
            >
              {member.initials}
            </span>
          ))}
        </div>
        <span className="text-[11px] text-on-surface-variant">
          {t("splitWithLabel", {
            names: taggedInfos.map((m) => m.name).join(", ") || payerDisplay,
          })}
        </span>
      </div>

      <ExpenseRowFooter
        exp={exp}
        canDispute={canDispute}
        canResolve={canResolve}
        canEdit={canEdit}
        canDelete={canDelete}
        editing={editing}
        disputing={disputing}
        editDescription={editDescription}
        editAmount={editAmount}
        disputeNote={disputeNote}
        confirmDelete={confirmDelete}
        setEditDescription={setEditDescription}
        setEditAmount={setEditAmount}
        setDisputeNote={setDisputeNote}
        setEditing={setEditing}
        setDisputing={setDisputing}
        setConfirmDelete={setConfirmDelete}
        onSaveEdit={handleSaveEdit}
        onFlagDispute={onFlagDispute}
        onResolveDispute={onResolveDispute}
        onDeleteExpense={onDeleteExpense}
      />
    </article>
  );
}

export function ExpenseLogCard({
  expenses,
  currency,
  currentUserId,
  isOrganizer,
  participantMap,
  onFlagDispute,
  onResolveDispute,
  onUpdateExpense,
  onDeleteExpense,
  onOpenAdd,
}: {
  expenses: TripExpense[];
  currency: string;
  currentUserId: string;
  isOrganizer: boolean;
  participantMap: Map<string, ParticipantDisplayInfo>;
  onFlagDispute: (expenseId: string, note: string) => void;
  onResolveDispute: (expenseId: string) => void;
  onUpdateExpense: (expenseId: string, patch: ExpenseEditPatch) => void;
  onDeleteExpense: (expenseId: string) => void;
  onOpenAdd: () => void;
}) {
  const t = useTranslations("expenses");
  const [filter, setFilter] = useState<ExpenseLogFilter>("all");

  const sorted = useMemo(() => {
    const ordered = [...expenses].sort((a, b) => b.incurredAt - a.incurredAt);
    if (filter === "disputed") return ordered.filter((e) => e.status === "disputed");
    if (filter === "mine") return ordered.filter((e) => e.payerId === currentUserId);
    return ordered;
  }, [expenses, filter, currentUserId]);

  const disputedCount = expenses.filter((e) => e.status === "disputed").length;

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="font-display text-base font-bold text-on-surface">
          {t("expenseLogTitle", { count: expenses.length })}
        </h2>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "all", label: t("filterAll") },
              { id: "mine", label: t("filterMine") },
              { id: "disputed", label: `${t("filterDisputed")}${disputedCount > 0 ? ` (${disputedCount})` : ""}` },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              aria-pressed={filter === chip.id}
              onClick={() => setFilter(chip.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                filter === chip.id
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container-low text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant p-8 text-center flex flex-col items-center gap-2">
          <p className="text-sm font-bold text-on-surface">
            {expenses.length === 0 ? t("emptyLogTitle") : t("emptyFilterTitle")}
          </p>
          <p className="text-xs text-on-surface-variant max-w-sm">
            {expenses.length === 0 ? t("emptyLogBody") : t("emptyFilterBody")}
          </p>
          {expenses.length === 0 && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="mt-1 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-container cursor-pointer"
            >
              {t("addExpense")}
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sorted.map((exp) => (
            <ExpenseLogRow
              key={exp.id}
              exp={exp}
              currency={currency}
              currentUserId={currentUserId}
              isOrganizer={isOrganizer}
              participantMap={participantMap}
              onFlagDispute={onFlagDispute}
              onResolveDispute={onResolveDispute}
              onUpdateExpense={onUpdateExpense}
              onDeleteExpense={onDeleteExpense}
            />
          ))}
        </div>
      )}
    </section>
  );
}
