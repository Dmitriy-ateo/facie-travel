"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AlertTriangle, Download, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useFacieAuth } from "@/lib/auth-state";
import { openCookieSettings } from "@/lib/cookie-consent";
import { formatActionError } from "@/lib/convex-sync";
import { useFacieStore } from "@/lib/store";

function triggerJsonDownload(payload: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function clearLocalFacieKeys(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("facie_")) keysToRemove.push(k);
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore restricted/private storage failures
  }
}

export function GdprAccountControls() {
  const router = useRouter();
  const t = useTranslations("settings");
  const tCommon = useTranslations("common");
  const tAuth = useTranslations("auth");
  const tLegal = useTranslations("legal");
  const { exportMyData, deleteMyAccount } = useFacieStore();
  const { signOut } = useFacieAuth();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const data = await exportMyData();
      const dateTag = new Date().toISOString().slice(0, 10);
      triggerJsonDownload(data, `facie-data-export-${dateTag}.json`);
    } catch (err) {
      setExportError(formatActionError(err, t("gdprExportError")));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (e: FormEvent) => {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== "DELETE") return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteMyAccount(confirmText);
      clearLocalFacieKeys();
      try {
        await signOut();
      } catch {
        // Session rows are already deleted server-side
      }
      setDeleteOpen(false);
      router.push("/");
    } catch (err) {
      setDeleteError(formatActionError(err, t("gdprDeleteError")));
      setDeleting(false);
    }
  };

  return (
    <section
      aria-label="Data and privacy controls"
      className="bg-surface-container-lowest rounded-2xl p-5 sm:p-6 shadow-xs ring-1 ring-border-stone/70 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-secondary-container/60 text-secondary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-on-surface">
              {t("gdprTitle")}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {t("gdprBody")}
            </p>
          </div>
        </div>
      </div>

      {exportError && (
        <p role="alert" className="text-xs font-semibold text-error">
          {exportError}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExport()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl ring-1 ring-border-stone bg-surface-container-low/65 text-xs font-semibold text-on-surface hover:bg-surface-sandstone/80 transition-colors disabled:opacity-50"
        >
          {exporting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5 text-primary" />
          )}
          <span>{exporting ? t("gdprPreparingExport") : t("gdprDownloadData")}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setConfirmText("");
            setDeleteError(null);
            setDeleteOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl ring-1 ring-error/35 bg-error/5 text-xs font-semibold text-error hover:bg-error/10 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{t("gdprDeleteAccount")}</span>
        </button>
      </div>

      <div className="flex items-center gap-4 flex-wrap pt-2 border-t border-border-stone/40 text-xs text-on-surface-variant">
        <Link href="/privacy" className="hover:text-on-surface hover:underline">
          {tAuth("privacyPolicy")}
        </Link>
        <Link href="/terms" className="hover:text-on-surface hover:underline">
          {tAuth("termsOfUse")}
        </Link>
        <Link href="/imprint" className="hover:text-on-surface hover:underline">
          {tLegal("legalNotice")}
        </Link>
        <button
          type="button"
          onClick={openCookieSettings}
          className="hover:text-on-surface hover:underline cursor-pointer"
        >
          {t("cookieSettings")}
        </button>
      </div>

      <ModalDialog
        open={deleteOpen}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        title={t("gdprModalTitle")}
        subtitle={t("gdprModalSubtitle")}
      >
        <form onSubmit={(e) => void handleDelete(e)} className="space-y-4">
          <div className="rounded-xl bg-error/8 ring-1 ring-error/25 p-3.5 flex items-start gap-2.5 text-xs text-on-surface-variant leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-error shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-on-surface">{t("gdprModalListHeader")}</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>{t("gdprModalBullet1")}</li>
                <li>{t("gdprModalBullet2")}</li>
                <li>{t("gdprModalBullet3")}</li>
              </ul>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-delete-account"
              className="text-xs font-semibold text-on-surface block mb-1.5"
            >
              {t("gdprTypeDeletePrefix")}{" "}
              <span className="font-mono font-bold text-error">DELETE</span>{" "}
              {t("gdprTypeDeleteSuffix")}
            </label>
            <input
              id="confirm-delete-account"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              className="w-full px-3.5 py-2.5 rounded-xl ring-1 ring-border-stone bg-surface-container-low/50 text-sm font-mono text-on-surface focus:outline-none focus:ring-2 focus:ring-error/50"
            />
          </div>

          {deleteError && (
            <p role="alert" className="text-xs font-semibold text-error">
              {deleteError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
              className="px-4 py-2 rounded-xl ring-1 ring-border-stone text-xs font-semibold text-on-surface hover:bg-surface-sandstone disabled:opacity-50"
            >
              {tCommon("cancel")}
            </button>
            <button
              type="submit"
              disabled={deleting || confirmText.trim().toUpperCase() !== "DELETE"}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-error text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40"
            >
              {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              <span>{deleting ? t("gdprDeleting") : t("gdprDeletePermanently")}</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </section>
  );
}
