import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/legal-page-shell";
import { TERMS_SECTIONS } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "Terms of Use — Facie Travel",
  description:
    "Terms governing your use of Facie Travel, including AI planning disclaimers, non-custodial expense tracking, and FTC affiliate partner disclosures.",
};

export default function TermsOfUsePage() {
  return (
    <LegalPageShell
      docKind="terms"
      title="Terms of Use"
      subtitle="Clear rules for collaborative trip planning, AI suggestions, non-custodial expense splits, and third-party booking partner disclosures."
      sections={TERMS_SECTIONS}
    />
  );
}
