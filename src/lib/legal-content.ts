export interface LegalCallout {
  tone: "info" | "privacy" | "disclosure";
  title: string;
  body: string;
}

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
  callout?: LegalCallout;
}

export const OPERATOR_IMPRINT = {
  legalName: "Računalniško programiranje in druge računalniške storitve, Dmytro Kabakov, s.p.",
  brandName: "Facie Travel",
  address: "Ulica Vita Kraigherja 12, 101, 2000 Maribor, Slovenia",
  registrationNumber: "9242287000",
  taxId: "31890113",
  vatStatus: "Not registered for VAT (small business / nismo zavezanec za DDV)",
  registry: "Business Register of Slovenia (AJPES)",
  supportEmail: "support@facie.name",
  privacyEmail: "privacy@facie.name",
  domains: "facie.name and facie.to",
} as const;

export const LEGAL_META = {
  brandName: OPERATOR_IMPRINT.brandName,
  legalName: OPERATOR_IMPRINT.legalName,
  domains: OPERATOR_IMPRINT.domains,
  lastUpdated: "December 8, 2026",
  privacyEmail: OPERATOR_IMPRINT.privacyEmail,
  supportEmail: OPERATOR_IMPRINT.supportEmail,
  jurisdiction: "Republic of Slovenia (European Union)",
} as const;

export const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    id: "acceptance",
    title: "1. Acceptance of Terms & Eligibility",
    paragraphs: [
      "Welcome to Facie Travel ('Facie', 'we', 'our', or 'us'), operated across facie.name and facie.to. By creating an account, signing in via email one-time passcode (OTP), joining a trip room via an invite link, or using any feature of our web application or Progressive Web App (PWA), you agree to be bound by these Terms of Use and our Privacy Policy.",
      "You must be at least 16 years old if you reside in the European Economic Area (or at least 13 years old, or the applicable age of digital consent, elsewhere) and legally capable of entering into a binding agreement. Because Facie relies on shareable invite URLs (/join/... and /j/...), you are responsible for sharing room invite links only with people you intend to travel with and for maintaining access to your sign-in email account.",
    ],
  },
  {
    id: "service-overview",
    title: "2. What Facie Travel Provides",
    paragraphs: [
      "Facie is an AI-assisted, collaborative group travel planner designed to take a crew from a raw trip idea to shared consensus, accommodation shortlisting, offline itineraries, and post-trip expense reconciliation without requiring an app store download.",
    ],
    bullets: [
      "Conversational trip setup for organizers and 60-second private onboarding for invited travelers.",
      "Anonymized floor-bound group budget alignment so individual maximum budgets stay hidden from other participants.",
      "Collaborative date window availability, destination candidate voting, polls, and room chat with an optional @facie co-organizer.",
      "Group stay discovery, shortlisting, voting, note-taking, confirmed reservation summaries, and offline-cached voucher views.",
      "Shared expense tracking, dispute flagging, deterministic penny-conserving debt simplification, and external payment app redirects.",
    ],
  },
  {
    id: "ai-disclaimer",
    title: "3. AI Co-Organizer & Automated Suggestions",
    paragraphs: [
      "Facie uses automated artificial intelligence models (routed through Vercel AI Gateway) to suggest trip structures, destinations, itineraries, and search queries in response to organizer setup prompts and explicit @facie mentions in room chat.",
      "AI-generated outputs may occasionally contain inaccurate, incomplete, or outdated details regarding routes, opening hours, local laws, prices, or availability. AI responses are informational planning aids only and do not constitute professional travel, financial, tax, or legal advice. You and your group are solely responsible for verifying entry/visa requirements, safety advisories, health rules, and live supplier terms before booking.",
    ],
  },
  {
    id: "ftc-disclosure",
    title: "4. Not a Travel Agency & FTC Affiliate Disclosure",
    callout: {
      tone: "disclosure",
      title: "FTC Affiliate & Marketplace Disclosure",
      body: "Facie Travel is a planning tool—not a travel agency, online travel agent (OTA), or merchant of record. Outbound stay, transport, car rental, connectivity (eSIM), and activity links routed via facie.to/go/:dealId or enhanced via Travelpayouts and Awin may earn Facie an affiliate commission if you book with a third-party partner, at zero extra cost to you.",
    },
    paragraphs: [
      "All actual travel reservations, payments, modifications, cancellations, and refunds are executed directly on external third-party platforms (such as Booking.com, Vrbo, Expedia, Agoda, Airbnb, Klook, Simbye, GetYourGuide, DiscoverCars, or Skyscanner). Facie does not issue tickets, guarantee room availability, or assume liability for merchant performance, overbookings, force majeure, or service disruptions.",
      "Stay rate cards displayed inside Facie may use third-party inventory APIs (including LiteAPI / Nuitee) for quick group comparison and, where clearly labeled (for example, sandbox preview rates), represent non-binding estimates. Member-only Closed User Group (CUG) hotel rates sourced via LiteAPI / Nuitee are accessible exclusively to signed-in Facie members inside private trip rooms, remain non-public, and may not be republished or redistributed publicly. Always verify final pricing, taxes, occupancy limits, and free-cancellation deadlines on the booking partner's checkout page before paying.",
    ],
  },
  {
    id: "non-custodial",
    title: "5. Non-Custodial Expense Ledger & Settlements",
    callout: {
      tone: "info",
      title: "Strictly Non-Custodial Financial Boundary",
      body: "Facie never holds, escrows, receives, transmits, or processes user money. All ledger balances and simplified settlement suggestions are private bookkeeping helpers for your trip room.",
    },
    paragraphs: [
      "When settling debts, Facie provides deep-link redirects (/api/pay/:settlementId) that open your chosen external payment application (such as Revolut, Wise, Venmo, or PayPal) pre-addressed to your friend's handle. Any transfer takes place exclusively between users through that third-party payment provider.",
      "Settlement states ('pending', 'pending_confirmation', and 'confirmed_received') and expense disputes are self-reported by room participants. Facie cannot verify off-platform transfers, reverse payments, enforce debt collection, or arbitrate financial disagreements between travelers.",
    ],
  },
  {
    id: "user-content",
    title: "6. User Content, Room Roles & Acceptable Use",
    paragraphs: [
      "You retain ownership of all trip prompts, chat messages, stay notes, expense descriptions, booking references, and receipt or voucher files you submit to Facie. You grant us a limited, worldwide, non-exclusive license to store, process, and display that content strictly as needed to operate your trip rooms, generate requested AI replies, and cache offline views for authorized room participants.",
      "Room Organizers hold administrative permissions (such as confirming stays, resolving disputed expenses, confirming settlement receipts, or closing consensus polls). By using Facie, you agree not to:",
    ],
    bullets: [
      "Upload or type full payment card numbers (PANs), CVV codes, bank PINs, or passport scans.",
      "Attempt to access unauthorized trip rooms, infer or extract another participant's private budget ceiling, or bypass role-based checks.",
      "Copy, scrape, index, or publicly redistribute member-only Closed User Group (CUG) hotel rates displayed inside private trip rooms.",
      "Use Facie for unlawful, abusive, fraudulent, or spam activity, or overload the service with automated scraping.",
      "Mislead room members by logging fabricated expenses, tampered vouchers, or malicious external redirect links.",
    ],
  },
  {
    id: "offline-availability",
    title: "7. Offline PWA Caching & Service Changes",
    paragraphs: [
      "Facie provides Progressive Web App service-worker caching so previously visited itineraries, room summaries, and confirmed booking vouchers remain viewable when traveling without mobile reception. Offline views reflect the last synced state and require network connectivity for real-time voting, AI queries, live stay rate checks, and ledger updates.",
      "We may modify, update, suspend, or discontinue features of Facie from time to time without liability, and we may restrict access if an account violates these Terms.",
    ],
  },
  {
    id: "liability",
    title: "8. Disclaimers & Limitation of Liability",
    paragraphs: [
      "To the fullest extent permitted by applicable law, Facie is provided on an 'as is' and 'as available' basis without warranties of any kind, whether express or implied, including fitness for a particular purpose, accuracy of AI outputs or third-party hotel pricing, or uninterrupted uptime.",
      "Nothing in these Terms excludes or limits liability that cannot legally be limited under mandatory EU or national consumer law (such as gross negligence or willful misconduct). Subject thereto, Facie shall not be liable for indirect or consequential damages, missed flights, third-party booking disputes, uncollected peer-to-peer reimbursements, or loss of data.",
    ],
  },
  {
    id: "changes-governing-law",
    title: "9. Changes, Governing Law & Contact",
    paragraphs: [
      `We may update these Terms of Use as Facie evolves; the updated effective date at the top of this page reflects the latest revision. Continued use after an update constitutes acceptance of the revised Terms. These Terms are governed by the laws of the ${LEGAL_META.jurisdiction}, without prejudice to any mandatory consumer protections in your country of residence.`,
      `Operated by ${OPERATOR_IMPRINT.legalName}, ${OPERATOR_IMPRINT.address} (Reg. No.: ${OPERATOR_IMPRINT.registrationNumber}, Tax ID: ${OPERATOR_IMPRINT.taxId}, ${OPERATOR_IMPRINT.vatStatus}). Questions about these Terms or affiliate disclosures? Contact us at ${LEGAL_META.supportEmail}.`,
    ],
  },
] as const;

export const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    id: "controller",
    title: "1. Who We Are & Data Controller",
    paragraphs: [
      `This Privacy Policy explains how ${OPERATOR_IMPRINT.brandName} ('Facie', 'we', 'our') collects, uses, isolates, and protects personal data across ${LEGAL_META.domains}. For purposes of the EU General Data Protection Regulation (GDPR), the data controller is ${OPERATOR_IMPRINT.legalName}, ${OPERATOR_IMPRINT.address} (Registration No.: ${OPERATOR_IMPRINT.registrationNumber}, Tax ID: ${OPERATOR_IMPRINT.taxId}).`,
      `You can reach our privacy team at ${LEGAL_META.privacyEmail} for any data access, correction, export, or deletion request, or use the self-service Data & Privacy controls in Dashboard Settings.`,
    ],
  },
  {
    id: "data-we-collect",
    title: "2. Information We Collect",
    paragraphs: [
      "We collect only the information needed to authenticate you without passwords, sync your trip rooms in real time, simplify group expenses, and keep offline vouchers working:",
    ],
    bullets: [
      "Account & Profile Data: Your email address (for passwordless 6-digit OTP login), display name, preferred currency, optional external payment app handle (e.g., Revolut/Wise/Venmo/PayPal username), departure city, and timezone.",
      "Trip Planning & Room Data: Trip titles, date-window availability selections, destination votes, travel vibe and dietary preference tags, group chat messages, consensus polls, and @facie AI prompts.",
      "Stays, Vouchers & Expense Ledger Data: Shortlisted stay links, upvotes/downvotes, stay notes, booking confirmation references (PNRs), uploaded voucher or receipt files, expense amounts, split tags, and settlement status history.",
      "Technical & Affiliate Click Telemetry: Standard server request metadata and non-sensitive redirect telemetry when you click an outbound partner deal via /api/go/:dealId (deal ID, partner name, target URL, timestamp, and originating trip/surface).",
    ],
  },
  {
    id: "private-budgets",
    title: "3. Private Budget Isolation & Card PAN Redaction",
    callout: {
      tone: "privacy",
      title: "Self + AI Only — Strictly Isolated Private Budgets",
      body: "Your maximum personal budget ceiling (budgetMaxPrivate) and private notes are isolated to your account and our anonymized consensus calculator. Other room members—including the trip organizer—never receive your individual figure.",
    },
    paragraphs: [
      "Before participant rosters or trip summaries leave our backend, our servers strip every other participant's private budget ceiling. Group planning screens, stay cards, and @facie AI room contexts see only the anonymized aggregate group ceiling (derived via our floor-bound rule so lower-budget travelers are never priced out), never who set the floor or what any individual entered.",
      "We also run automated client- and server-side Payment Card PAN redaction (scrubbing 13–19 digit card-like sequences) across chat messages, expense descriptions, dispute notes, and pasted text so accidental card numbers are never stored in plain text.",
    ],
  },
  {
    id: "how-we-use",
    title: "4. How We Use Your Data & Legal Bases (GDPR)",
    paragraphs: [
      "Under GDPR Article 6, we process your personal data strictly under defined legal grounds:",
    ],
    bullets: [
      "Performance of a Contract (Art. 6(1)(b)): Authenticating OTP sessions, syncing trip rooms, running floor-bound budget consensus and ledger splits, storing uploaded vouchers/receipts, and generating requested @facie AI responses.",
      "Legitimate Interests (Art. 6(1)(f)): Enforcing room authorization, preventing abuse, scrubbing accidental payment card PANs, and measuring aggregate outbound booking link clicks.",
      "Legal Obligation & Consent (Art. 6(1)(c) & (a)): Responding to lawful requests and honoring optional browser notification or partner tracking preferences where applicable.",
    ],
  },
  {
    id: "processors",
    title: "5. Infrastructure Processors & Third-Party Partners",
    paragraphs: [
      "Facie does not sell your personal data. We share limited data only with trusted infrastructure processors required to deliver core functionality, or with booking/payment destinations you explicitly choose to open:",
    ],
    bullets: [
      "Convex (AWS eu-west-1, Ireland, EU): Primary real-time database, authentication sessions, and receipt/voucher file storage hosted in the European Union.",
      "Vercel & Vercel AI Gateway: Application hosting, Edge routing, and AI inference for trip setup and @facie room assistance (prompt context includes anonymized room metadata and excludes other travelers' private budgets).",
      "Resend: Transactional email delivery solely for sending 6-digit OTP verification codes and trip notifications.",
      "LiteAPI / Nuitee: Real-time stay directory and member-only (Closed User Group) rate previews shown strictly inside authenticated trip rooms using only destination, travel dates, guest count, and currency (never individual private budgets). When you sign in to stays.facie.name via Single Sign-On (SSO), Facie shares your first name, email address, and opaque account ID with Nuitee solely to authenticate your member session and unlock CUG rates.",
      "Travelpayouts, Awin & Booking/Service Partners (Booking.com, Vrbo, Expedia, Agoda, Airbnb, Klook, Simbye, GetYourGuide, DiscoverCars, Skyscanner): When you open a partner link, affiliate platforms (Travelpayouts via its Partner Links API and consented client script, and Awin via server-side redirect links) and the destination booking or service provider process your visit under their own privacy policies and set affiliate attribution cookies.",
      "External Payment Services (Revolut, Wise, Venmo, PayPal): Invoked only when you tap a settlement deep link; any transaction occurs directly between you and that provider.",
    ],
  },
  {
    id: "cookies-local-storage",
    title: "6. Cookies, Local Storage & Offline PWA Cache",
    paragraphs: [
      "Facie uses minimal browser storage to keep your workspace fast, secure, and usable offline:",
    ],
    bullets: [
      "Essential Session Storage: Convex Auth tokens to keep you signed in across reloads.",
      "Preferences & Drafts (localStorage): UI preferences and unsent draft state stored locally on your device.",
      "Offline PWA Service Worker Cache: Caches static assets and visited pages for offline access, while explicitly bypassing /api/* endpoints so redirects and partner cookies stay untouched.",
      "Third-Party Affiliate Scripts & Cookies: Subject to your cookie preferences (manageable anytime via Cookie Settings), Facie may load the Travelpayouts script (tpembars.com) to support partner link attribution on outbound travel referrals.",
    ],
  },
  {
    id: "retention-security",
    title: "7. Data Retention & Security",
    paragraphs: [
      "All trip-scoped backend queries and mutations verify authenticated room membership before reading or modifying data, and HTTPS/TLS protects all data in transit. Our primary Convex database and object storage are provisioned in the EU (aws-eu-west-1).",
      "Generated dynamic affiliate deal pointers expire automatically after 90 days. Trip rooms and account profiles remain active while your room is open or until you request account or trip deletion (or use the self-service delete tool in Dashboard Settings), after which personal data is deleted or irreversibly anonymized unless retention is required by law.",
    ],
  },
  {
    id: "your-rights",
    title: "8. Your Privacy Rights",
    paragraphs: [
      "Depending on where you live (including all EEA/UK residents under GDPR), you have the right to request:",
    ],
    bullets: [
      "Access to a copy of the personal data we hold about you (or download it instantly as JSON from Dashboard Settings).",
      "Rectification of inaccurate profile details (which you can also update anytime in Dashboard Settings).",
      "Erasure ('right to be forgotten') of your account and personal contributions—available directly via Dashboard Settings (which deletes solo trips and anonymizes shared-trip participation so group expense splits remain accurate) or by emailing us.",
      "Restriction of processing, objection to legitimate-interest processing, or data portability in a machine-readable format.",
      "Lodging a complaint with your local data protection authority—including the Information Commissioner of the Republic of Slovenia (Informacijski pooblaščenec, ip-rs.si).",
    ],
  },
  {
    id: "children-updates",
    title: "9. Children's Privacy & Updates",
    paragraphs: [
      "Facie is not directed at children under 16 in the EU (or under 13 elsewhere), and we do not knowingly collect personal data from them. If you believe a child has submitted personal information, contact us for prompt deletion.",
      `We may revise this Privacy Policy as new capabilities launch and will update the date at the top of the page. For any privacy inquiry, write to ${LEGAL_META.privacyEmail}.`,
    ],
  },
] as const;

export const IMPRINT_SECTIONS: readonly LegalSection[] = [
  {
    id: "operator",
    title: "1. Service Provider & Legal Entity (ZEPT / EU E-Commerce Directive Art. 5)",
    callout: {
      tone: "info",
      title: "Official Operator Information",
      body: `${OPERATOR_IMPRINT.legalName} — ${OPERATOR_IMPRINT.address}`,
    },
    paragraphs: [
      `The website and Progressive Web App ${OPERATOR_IMPRINT.brandName} (${OPERATOR_IMPRINT.domains}) is operated by the following sole proprietor registered in the Republic of Slovenia:`,
    ],
    bullets: [
      `Legal Name: ${OPERATOR_IMPRINT.legalName}`,
      `Registered Address: ${OPERATOR_IMPRINT.address}`,
      `Registration Number (Matična številka): ${OPERATOR_IMPRINT.registrationNumber}`,
      `Tax ID (Davčna številka): ${OPERATOR_IMPRINT.taxId}`,
      `VAT Status: ${OPERATOR_IMPRINT.vatStatus}`,
      `Commercial Register: ${OPERATOR_IMPRINT.registry}`,
    ],
  },
  {
    id: "contact",
    title: "2. Contact & Rapid Electronic Communication",
    paragraphs: [
      "For support, partnership inquiries, notice-and-takedown requests, or legal correspondence, please write to us electronically:",
    ],
    bullets: [
      `General Support & Terms Inquiries: ${OPERATOR_IMPRINT.supportEmail}`,
      `GDPR & Privacy Requests: ${OPERATOR_IMPRINT.privacyEmail}`,
    ],
  },
  {
    id: "affiliate-non-custodial",
    title: "3. Commercial & Regulatory Disclosures",
    paragraphs: [
      "Facie Travel is an AI-assisted group trip planning workspace and affiliate discovery tool. We do not act as a tour operator, travel agency, online travel agent (OTA), payment institution, or escrow provider.",
      "Outbound travel and add-on links via facie.to/go/:dealId, Travelpayouts, and Awin (including partners such as Booking.com, Expedia, Klook, and Simbye) may generate an affiliate commission when you book or purchase with third-party suppliers at zero extra cost to you. Peer-to-peer expense settlements redirect to external payment applications you already use. See our Terms of Use (Sections 4 and 5) for complete FTC Affiliate and Non-Custodial Disclosures.",
    ],
  },
  {
    id: "dispute-resolution",
    title: "4. Consumer Dispute Resolution (Republic of Slovenia / EU)",
    paragraphs: [
      "In accordance with Article 32 of the Slovenian Out-of-Court Resolution of Consumer Disputes Act (ZIsRPS), we inform consumers that we do not recognize any specific out-of-court consumer dispute resolution provider as competent for resolving consumer disputes that could be initiated under ZIsRPS.",
      `Consumers retain all mandatory rights under Slovenian and EU consumer protection law and may contact us first at ${OPERATOR_IMPRINT.supportEmail} for swift amicable resolution.`,
    ],
  },
] as const;
