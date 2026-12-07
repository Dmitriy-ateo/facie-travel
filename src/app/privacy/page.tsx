import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/legal-page-shell";
import { PRIVACY_SECTIONS } from "@/lib/legal-content";

export const metadata: Metadata = {
  title: "Privacy Policy — Facie Travel",
  description:
    "How Facie Travel isolates private budgets (Self + AI Only), redacts payment card numbers, processes trip data under GDPR, and works with EU hosting & travel partners.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      docKind="privacy"
      title="Privacy Policy"
      subtitle="How we isolate your personal budget ceiling from your group, scrub card numbers, and process data under GDPR across EU hosting."
      sections={PRIVACY_SECTIONS}
    />
  );
}
