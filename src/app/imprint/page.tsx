import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/legal-page-shell";
import { IMPRINT_SECTIONS } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "Legal Notice (Imprint) — Facie Travel",
  description:
    "Official EU E-Commerce Directive & Slovenian ZEPT operator details, business registration, tax ID, and contact channels for Facie Travel.",
};

export default function LegalNoticePage() {
  return (
    <LegalPageShell
      docKind="imprint"
      title="Legal Notice (Imprint)"
      subtitle="Mandatory EU E-Commerce Directive & Slovenian ZEPT operator identification, business registry details, and regulatory disclosures."
      sections={IMPRINT_SECTIONS}
    />
  );
}
