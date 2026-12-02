# High-Level Architecture & Product Plan: AI-First Group Travel Planner

**Version 2.2 · 2026-11-27** — **BA & PWA-First Revision:**
- **Platform shift to PWA-only:** Retired React Native / Expo. The entire frontend is a responsive Next.js Progressive Web App (PWA) hosted on Vercel. Solves affiliate cookie persistence (native browser context), eliminates app-store review delays/commissions, enables instant frictionless joins from chat links, and leverages Web Push & Service Workers for offline itinerary caching and native camera capture.
- **Convex Data Schema Privacy Fix:** Split the monolithic trip state into `trips` (public reactive state) and `trip_participants` (private user record) to strictly prevent confidential budget data from leaking over reactive subscriptions to other clients.
- **Consensus & Group Size Refinements:** Added the **Floor-Bound Budget Rule** for small groups ($N \le 4$) to avoid pricing out lower-budget travelers, and introduced an **Organizer Succession Policy** for inactive organizers.
- **Ledger Governance & Two-Phase Settlement:** Formalized expense editing rights (payer/organizer only), added in-chat dispute flagging, mid-trip departure date-tagging, and a two-phase settlement confirmation workflow (`marked_paid` $\rightarrow$ `confirmed_received`).
- **Formal RBAC Matrix:** Added a complete permissions specification for Organizers, Members, Invitees, and Departed participants.
- **Calibrated Financial Modeling:** Adjusted baseline affiliate conversion hypothesis from 50% to an industry-aligned 15–25%, backed by a sensitivity model.

---

## 1. Executive Summary & Vision

The application is an **AI-first, chat-native group travel companion** that removes the friction of organizing group vacations. Instead of forcing friends or teams to jump across endless Google Sheets, messy WhatsApp threads, Splitwise, and flight search engines, everything happens inside a unified group chat where an AI agent acts as a knowledgeable co-organizer.

The product's thesis: **the real competitor is the status-quo stack** (Sheets + chat + Splitwise + search engines), not any single app. Our moat is one conversational surface spanning plan → book → settle, plus a group consensus engine no incumbent offers.

By committing to a **PWA-first architecture**, we maximize virality: tapping an invite link in WhatsApp or iMessage opens the app instantly in Safari/Chrome without forcing a 100MB app-store download, and all partner booking links open in the native browser where user sessions and affiliate tracking cookies are 100% preserved.

```mermaid
flowchart LR
    A["Group Chat\n(Web PWA on Vercel)"] --> B["AI Travel Agent\n(Convex Actions + AI Gateway)"]
    B --> C["Dynamic Itinerary &\nConsensus Engine"]
    B --> D["Partner Booking Engine\n(Affiliate Monetization)"]
    B --> E["Expense Tracking &\nSettlement (Non-custodial)"]
    C --> A
    D --> A
    E --> A
```

---

## 2. Competitive Landscape & Moat

| Competitor | What they do | Where we win |
| :--- | :--- | :--- |
| **Status-quo stack** (Sheets + WhatsApp + Splitwise + Skyscanner) | What most groups actually use today | One place, one conversation; zero context-switching across 4 tools |
| **Splitwise** | Social expense splitting | We integrate planning + booking + splitting; Splitwise does no planning |
| **Wanderlog / TripIt / Google Travel** | Personal itineraries & trip management | Individual-first; no group consensus engine, no conversational ledger |
| **Layla / Timepass** | AI travel planning & itineraries | No embedded booking engine, no shared expense settlement, no post-trip retention loop |
| **Duffel / Amadeus (B2B)** | Travel search & booking APIs | Infrastructure layer; we build the end-consumer conversational interface on top |

**Defensible Moat (Three Layers):**
1. **Single Conversational Surface:** Spans planning, booking, and expense sharing. Switching between multiple apps creates coordination fatigue; Facie eliminates the handover cost.
2. **Deterministic Group Consensus Engine:** Synthesizing availability $\times$ budget $\times$ individual preferences into an actionable decision is something no incumbent offers.
3. **Compounding Cohort Data:** Post-trip ratings of stays and activities feed tailored recommendations for subsequent trips across a friend group's social graph.

---

## 3. Target Customer & Scope

- **Ideal Customer Profile (ICP):** Adults 25–45, organizing trips for **2–12 people** (hard MVP bound), trips lasting **3–14 days**, 1–3 trips/year, initial rollout in EU + North America.
- **Primary Persona ("The Reluctant Organizer"):** The friend who always ends up coordinating the vacation, carrying anxiety about dates, budget fairness, and itinerary quality. Every feature is designed to reduce *their* cognitive load first.
- **PWA-First Delivery:** Responsive Web App (desktop/tablet/mobile), installable to the home screen, utilizing Service Workers for offline itinerary caching, HTML5 camera capture for receipt images, and the Web Push API for alerts.
- **Explicit MVP Non-Goals:** Native App Store apps (iOS/Android), solo travelers, 14+ day multi-city round-the-world trips, corporate/B2B travel, in-app custodial checkout, and third-party chat bridges (Telegram/WhatsApp bots are deferred to post-v1).

---

## 4. Core User Journey & Lifecycle Phases

```mermaid
stateDiagram-v2
    [*] --> RoomCreation: Organizer creates room & trip brief
    RoomCreation --> InviteShared: Shareable link generated (facie.to/join/...)
    InviteShared --> OnboardingQuiz: Participant joins via browser & completes 60s quiz
    OnboardingQuiz --> ConsensusSynthesis: AI aggregates date/budget/preference overlaps
    ConsensusSynthesis --> ConsensusStall: No agreement within 72h window
    ConsensusStall --> ConsensusSynthesis: Organizer tie-break / Succession / Floor-bound rule
    ConsensusSynthesis --> Planning: Destination & dates locked
    Planning --> Booking: Itinerary approved & partner links shown
    Booking --> OnTrip: Bookings confirmed
    OnTrip --> Settlement: Trip completed / receipts logged & verified
    Settlement --> Recap: All debts confirmed settled
    Recap --> RoomCreation: One-tap rebook / new trip
    Recap --> [*]
```

### Phase 1: Room Creation, AI Onboarding & Consensus
1. **Room Creation by Organizer ("Trip Brief"):**
   - **Manual Brief:** Organizer enters concrete candidates (e.g., *"Mallorca or Crete, Oct 10–17, ~$1,200/person"*).
   - **Fuzzy Brief:** Organizer enters open-ended goals (e.g., *"warm beach in October, under $1,000, good seafood"*). The AI generates 3–4 starter candidates with seasonal weather data and estimated cost indices.
   - **Instant Share Link:** Generates an ultra-short link (`facie.to/join/:slug`) that opens instantly in any browser.
2. **Personalized 60-Second Onboarding Micro-Quiz:**
   - **Availability Picker:** Interactive calendar normalized to **trip-local time**.
   - **Destination Voting:** Upvote/downvote proposed destinations + optional write-in candidate.
   - **Confidential Budget Range:** Slider or tiered selector — stored strictly in private profile (`Self + AI only`), never shown raw to the group.
   - **Vibe & Constraints:** Travel pace (relax vs adventure), dietary needs, travel constraints.
   - **Instant Intro Card:** When submitted, the AI introduces the member in chat with *group-visible* fields only: *"Alex joined! Available Oct 10–18, voted for Sicily, prefers beach & foodie spots."*
3. **Consensus Engine Business Rules & Edge Cases:**
   - **Floor-Bound Budget Rule (Small Groups $N \le 4$):** Instead of using a simple median that risks pricing out lower-budget travelers, the AI computes a feasible budget envelope where the target price per person stays at or below the lowest member's cap, or explicitly alerts: *"2 members have a \$600 cap. Proposing self-catering villas in Sicily to fit all budgets."*
   - **No-Response Nudges:** Automated push/in-chat notifications at 48h and 72h. If an invitee remains silent past 72h, the AI excludes them from calculations with a clear notice: *"Sofia hasn't responded yet; continuing planning with the 4 confirmed members."*
   - **Consensus Stall & Organizer Tie-Break:** If no consensus is reached after 72h, the AI presents the top 2 conflicting options and prompts the organizer for a tie-break.
   - **Organizer Succession Policy:** If the organizer is inactive for >48h during a deadlock, tie-break authority automatically falls back to an in-chat group majority poll.
   - **"Close Enough" Auto-Advance:** If $\ge 80\%$ of active respondents agree on destination and dates within the budget feasibility band, the trip auto-advances to Planning.

### Phase 2: Itinerary & Booking Optimization
- **Curated Day-by-Day Itineraries:** Balanced pacing, transit routes, and verified attractions.
- **Freshness Discipline:** Every POI and attraction open-hours record carries a verification timestamp (cache TTL $\le 72$h). Stale items render as *"unverified — confirming closer to trip"* rather than presenting stale data.
- **Offline-Ready Day View:** Implemented via Next.js Service Worker and browser `CacheStorage` / IndexedDB. Trips abroad with flaky data roaming render full daily itineraries offline.
- **Contextual Booking Cards:** Curated cards for flights, accommodations, and tours with transparent pricing tiers: *Budget / Balanced / Premium*.
- **Group Aggregates:** Smart group recommendations (e.g., *"5-bedroom villa vs 3 hotel rooms saves \$240 total"*).

### Phase 3: Active Trip & Concierge Assistance
- **On-the-Fly Schedule Adjustments:** Spontaneous weather or delay rerouting (e.g., *"Rain forecast today — here are 2 top indoor museums nearby"*).
- **Reservation Forwarding:** Users forward confirmation emails or paste reservation snippets into chat. Content is parsed as untrusted text blocks.
- **Web Push Alerts:** Proactive push notifications for flight check-ins, departure alerts, and daily schedule briefings.

### Phase 4: Expense Tracking & Governance
- **MVP: Manual Entry + Photo Evidence:** Users type *"I paid €140 for dinner"* and optionally snap a receipt photo via mobile browser camera `<input type="file" capture="environment">`. Equal or custom member tagging.
- **Phase 2: Multimodal Receipt OCR:** High-accuracy line-item parsing, confidence threshold gating, and interactive validation cards.
- **Ledger Governance & Dispute Workflow:**
  - **Edit/Delete Rights:** Only the original payer and the organizer can edit or delete an expense item.
  - **In-Chat Dispute Flag:** Any member tagged in an expense can tap *"Dispute Split"*, flagging the item and prompting the payer to clarify or re-tag.
  - **Mid-Trip Departures:** When a participant leaves early, their profile receives a `left_at` timestamp; all subsequently dated expenses automatically exclude them.
- **Two-Phase Settlement Workflow:**
  1. Debt graph computes minimum transactions: $B_i = \text{Total Paid}_i - \text{Total Owed}_i$.
  2. Debtor taps `facie.to/pay/:id` (redirecting to Revolut/Venmo/Wise), then taps *"Mark as Paid"*.
  3. Status changes to `pending_confirmation`.
  4. Creditor receives a push notification and taps *"Confirm Received"*, officially clearing the balance.
- **Strictly Non-Custodial:** Facie never touches or holds funds; it only calculates balances and routes to native payment deep links.

### Phase 5: Post-Trip Retention Loop
- **Trip Recap & Archival:** Complete summary of highlights, final expense tally, and savings achieved.
- **Stay & Activity Ratings:** Quick star ratings for villas, tours, and restaurants feed the recommendation engine for future trips.
- **One-Tap Rebook:** *"Same crew next summer?"* creates a new room pre-populated with participant profiles and shared preferences.

---

## 5. System Architecture (Vercel + Convex + PWA)

The stack is **100% TypeScript** end-to-end, pairing **Vercel** (hosting the Next.js PWA, Service Worker, and Edge redirect layer) with **Convex** (reactive database, queries, mutations, actions, file storage, and crons) hosted in the **EU Region (`aws-eu-west-1`)** for GDPR compliance.

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Layer (Next.js PWA)"]
        PWA["Responsive Web App\n(Mobile Safari/Chrome, Desktop)"]
        SW["Service Worker\n(Offline Itinerary Cache & Web Push)"]
        PWA --- SW
    end

    subgraph EdgeLayer ["Vercel Edge Platform"]
        WebHosting["Next.js SSR & Static Hosting"]
        RedirectEdge["facie.to/go & facie.to/join Edge Worker\n(Instant Redirects & Click Analytics)"]
    end

    subgraph ConvexBackend ["Convex Backend — Region: aws-eu-west-1"]
        Subscriptions["Reactive Subscriptions\n(useQuery — Realtime Chat & State)"]
        MutationGuards["Mutations & Queries\n(assertRoomAccess Security Guard)"]
        
        subgraph ActionLayer ["Node.js Actions (External & AI)"]
            ChatOrchestrator["Chat Orchestrator & Router"]
            ConsensusAgent["Consensus & Preference Agent"]
            TravelAgent["Itinerary & Routing Agent"]
            ExpenseAgent["Expense & Debt Minimization Agent"]
        end

        Crons["Convex Crons\n(Stall Monitors, Quiz Nudges, POI Re-verification)"]
        Webhooks["HTTP Actions\n(Partner Webhooks, OAuth Callbacks)"]

        subgraph StorageLayer ["Persistence"]
            TripsTable[("trips\n(Public reactive state)")]
            ParticipantsTable[("trip_participants\n(Private user profiles & budgets)")]
            MessagesTable[("messages\n(Chat history)")]
            ExpensesTable[("expenses\n(Ledger & disputes)")]
            FileStorage[("Convex File Storage\n(Receipt photos, presigned URLs)")]
            VectorIndex[("Convex Vector Search\n(Guides & POI cache)")]
        end
    end

    subgraph ExternalServices ["External APIs & Integrations"]
        AIGateway["Vercel AI Gateway\n(Virtual Models: Flash, Pro, Vision)"]
        TravelAPIs["Travel Partner APIs\n(Duffel, Booking.com, GetYourGuide)"]
        MapsAPI["Google Maps / Mapbox\n(Geocoding & Transit Times)"]
        WebPush["Web Push Service\n(VAPID / Web Push Protocol)"]
        FXService["ECB / FX Exchange Rate API"]
    end

    ClientLayer --> EdgeLayer
    EdgeLayer --> ConvexBackend
    PWA --> Subscriptions
    PWA --> MutationGuards
    MutationGuards --> StorageLayer
    MutationGuards --> ActionLayer
    ActionLayer --> AIGateway
    ActionLayer --> TravelAPIs
    ActionLayer --> MapsAPI
    ActionLayer --> WebPush
    ActionLayer --> FXService
    ActionLayer --> StorageLayer
    Crons --> ActionLayer
```

---

## 6. Data Schema & Privacy Architecture (Convex)

To prevent confidential budget ceilings and private preferences from leaking over reactive WebSocket subscriptions, the data model is strictly split:

```mermaid
erDiagram
    trips ||--o{ trip_participants : has
    trips ||--o{ messages : contains
    trips ||--o{ expenses : tracks

    trips {
        id string PK
        invite_slug string UK
        organizer_id string
        trip_brief json
        status string
        destination_candidates json
        confirmed_destination json
        target_dates json
        consensus_summary json
        itinerary json
        created_at int
    }

    trip_participants {
        id string PK
        trip_id string FK
        user_id string FK
        name string
        avatar_url string
        role string
        availability json
        preferred_destinations json
        budget_max_private number
        private_notes string
        dietary_restrictions string
        left_at int
    }

    expenses {
        id string PK
        trip_id string FK
        payer_id string FK
        amount number
        currency string
        fx_rate number
        description string
        receipt_file_id string
        split_type string
        tagged_participant_ids json
        status string
        dispute_note string
        created_at int
    }
```

### Security & Access Control (`assertRoomAccess`)
1. **Public State Subscription (`api.trips.getPublicTrip`):** Any participant in `trip_participants` can subscribe. Returns itinerary, destinations, message log, and aggregate budget feasibility ranges. Never returns individual participant budget caps.
2. **Private Profile Subscription (`api.participants.getMyProfile`):** Strictly scoped by `(tripId, auth.userId)`. Only the authenticated user can read or modify their own `budget_max_private`.
3. **Agent Access:** The AI orchestrator runs in a trusted Convex Node.js action, fetching both the public trip and all private participant profiles to compute consensus math, but is strictly instruction-tuned and eval-tested never to emit individual budget numbers into chat messages.

---

## 7. Role-Based Access Control (RBAC) Matrix

| Action / Capability | Organizer | Room Member | Invitee (Unauthenticated) | Departed Member |
| :--- | :---: | :---: | :---: | :---: |
| **Edit Trip Brief & Candidate Windows** | ✅ Yes | ❌ Read-only | ❌ No | ❌ No |
| **Generate / Revoke Invite Links** | ✅ Yes | ❌ Read-only | ❌ No | ❌ No |
| **Complete Onboarding Micro-Quiz** | ✅ Yes | ✅ Yes | ✅ Yes (Prompts Auth) | ❌ No |
| **Vote on Destinations / Dates** | ✅ Yes | ✅ Yes | ❌ No | ❌ No |
| **Override Deadlock / Break Tie** | ✅ Yes | ❌ (Unless promoted) | ❌ No | ❌ No |
| **Trigger Itinerary Regeneration** | ✅ Yes | ⚠️ Requires Confirm | ❌ No | ❌ No |
| **Log Expense & Upload Receipt** | ✅ Yes | ✅ Yes | ❌ No | ❌ No |
| **Edit / Delete an Expense** | ✅ Any | ✅ Own expenses only | ❌ No | ❌ No |
| **Flag Expense Dispute** | ✅ Yes | ✅ If tagged | ❌ No | ❌ No |
| **Mark Debt as Paid** | ✅ Yes | ✅ Yes (If debtor) | ❌ No | ✅ Yes (Prior debts) |
| **Confirm Debt Received** | ✅ Yes | ✅ Yes (If creditor) | ❌ No | ✅ Yes (Prior debts) |
| **Close Trip & Trigger Final Recap** | ✅ Yes | ❌ No | ❌ No | ❌ No |

---

## 8. Expense OCR & Debt Settlement Engine

### Receipt Processing Pipeline (Phase 2 Delivery)
1. **Camera Ingestion:** User snaps photo via browser `<input type="file" accept="image/*" capture="environment">` $\rightarrow$ uploaded directly to Convex private storage with presigned URLs.
2. **Multimodal OCR:** Vision model extracts merchant, date, currency, line items, tax, and total.
3. **Card Redaction:** Regular expressions detect and redact credit card PAN patterns before storage.
4. **Interactive Validation Card:** If confidence on any line is $<90\%$, an editable card renders in chat. The agent never auto-commits uncertain expenses.

### Two-Phase Debt Settlement
1. **Debt Minimization:** Net balances $B_i = \text{Total Paid}_i - \text{Total Owed}_i$ are simplified using greedy creditor-debtor pairing to minimize the transaction count.
2. **Settlement Link:** Debtor taps `facie.to/pay/:id`, redirecting to the recipient’s configured Revolut, Venmo, Wise, or PayPal deep link.
3. **Two-Phase Confirmation:** Debtor clicks *"Mark as Paid"*, transitioning state to `pending_confirmation`. Creditor receives an in-app and Web Push alert to click *"Confirm Received"*, permanently clearing the balance.

---

## 9. Monetization & Affiliate Engine (PWA Advantage)

The application is 100% free with **zero banner ads**. Monetization relies exclusively on contextual, high-intent travel recommendations.

```mermaid
flowchart LR
    A["AI Recommends Itinerary"] --> B["Actionable Booking Cards"]
    B --> C1["Flights: Duffel / Skyscanner / WayAway"]
    B --> C2["Lodging: Booking.com / Beds24 / Expedia"]
    B --> C3["Tours: GetYourGuide / Viator / Klook"]
    B --> C4["Car Rental: DiscoverCars / Rentalcars"]
    B --> C5["Insurance: SafetyWing / World Nomads"]
    C1 & C2 & C3 & C4 & C5 --> D["facie.to/go/:dealId\n(Edge Redirect Engine)"]
    D --> E["Commissions: 3% - 15%"]
```

### Why PWA Gives an Unfair Affiliate Advantage
In native iOS/Android apps, opening partner links in embedded webviews often breaks partner affiliate attribution, drops login sessions, and violates Google/Apple fraud policies. In our **PWA architecture**:
- Every click on `facie.to/go/:dealId` navigates in the user's primary mobile browser (Safari/Chrome).
- Third-party affiliate cookies, referral tags, and existing partner sessions (e.g., existing Booking.com logins) remain completely intact.
- Conversion tracking reliability is substantially higher than in hybrid native wrapper apps.

---

## 10. Business Case & Unit Economics

All figures are assumptions to be empirically validated during the Phase 0 beta.

**Per-Trip Economics (4-person trip, ~$1,200/person spend, 1 converting booking):**

| Revenue Stream | Baseline Take Rate | Realized Revenue |
| :--- | :---: | :---: |
| Flights (~$1,800 group total) | 2% – 4% | $36 – $72 |
| Lodging (~$2,000 group total) | 8% – 12% | $160 – $240 |
| Activities / Tours (~$500 group total) | 8% – 14% | $40 – $70 |
| Car Rental / Insurance (~$400 total) | 5% – 15% | $20 – $60 |
| **Total Potential Revenue per Converting Trip** | | **$256 – $442 (Mid ~$350)** |

| Variable Cost per Trip (Full Lifecycle) | Cost Range |
| :--- | :---: |
| LLM Token Usage (Vercel AI Gateway: virtual models, Flash + Pro) | $6 – $16 |
| Travel Search APIs (Duffel / Google Places / Beds24) | $3 – $7 |
| Hosting & Infrastructure (Vercel + Convex EU + Web Push) | $2 – $4 |
| **Total Variable Cost per Trip** | **$11 – $27 (Mid ~$18)** |

### Financial Sensitivity to Conversion Rates
The viability of the free-to-use business model hinges on the percentage of completed trips that make $\ge 1$ affiliate booking:

| Scenario | Affiliate Booking Rate per Trip | Avg Revenue / Completed Trip | Variable Cost / Trip | Net Contribution / Trip |
| :--- | :---: | :---: | :---: | :---: |
| **Bear Case** | 10% | $35.00 | $18.00 | **+$17.00** |
| **Base Case** | **20%** | **$70.00** | **$18.00** | **+$52.00** |
| **Bull Case** | 35% | $122.50 | $18.00 | **+$104.50** |

*Strategic Implication:* Even under a conservative 10% booking conversion rate, the model generates positive gross margin. If the conversion rate falls below 8%, Facie will activate Phase 3 monetization levers: Duffel white-label checkout (taking booking commission directly) or an optional premium concierge tier.

---

## 11. Success Metrics & Instrumentation

**North-Star Metric:** **Completed Trips per Month** (passes room creation $\rightarrow$ consensus $\rightarrow$ itinerary approval $\rightarrow$ trip execution $\rightarrow$ settlement).

```mermaid
flowchart LR
    A["Invite Sent"] --> B["Joined Room\n(Target: ≥60%)"]
    B --> C["Quiz Done ≤48h\n(Target: ≥80%)"]
    C --> D["Consensus Reached\n(Target: ≥70%)"]
    D --> E["Itinerary Approved\n(Target: ≥60%)"]
    E --> F["≥1 Affiliate Booking\n(Target: ≥20%)"]
    F --> G["Trip Settled\n(Target: ≥75%)"]
    G --> H["12-Month Rebook\n(Target: ≥25%)"]
```

| Funnel Stage | Key Metric | Target (Beta Hypothesis) |
| :--- | :--- | :---: |
| **Acquisition** | Invite link join rate | $\ge 60\%$ |
| **Onboarding** | Quiz completion within 48h | $\ge 80\%$ |
| **Consensus** | Trips reaching consensus | $\ge 70\%$ |
| **Planning** | Itinerary approval rate | $\ge 60\%$ |
| **Monetization** | Trips with $\ge 1$ affiliate booking | $\ge 20\%$ |
| **Conversion** | Click-to-booking conversion on `facie.to/go` | $\ge 8\%$ |
| **Efficiency** | Median LLM + API cost per completed trip | $\le \$20.00$ |
| **Retention** | 12-month rebook / reuse rate | $\ge 25\%$ |

---

## 12. Privacy, Compliance & Security

### Compliance Controls
- **GDPR & EU Data Residency:** Backend deployed strictly to `aws-eu-west-1`. Lawful basis established for AI processing of user chat text. Right-to-be-forgotten deletion mutations implemented from Day 1. Receipt images purged after 24 months.
- **FTC Affiliate Disclosures:** Clear, conspicuous disclosure text rendered on the marketing site (`facie.name`) and directly adjacent to every recommendation card in chat.
- **Strictly Non-Custodial:** Facie never stores bank accounts or credit card credentials. All payment actions are external redirects to native payment apps.
- **Data Minimization:** PAN card numbers detected via regex and scrubbed prior to storage.

---

## 13. Domain & URL Routing Architecture

```mermaid
flowchart TD
    subgraph FacieName ["facie.name (Brand & Web App)"]
        Landing["facie.name\n(Marketing, Demo, FTC Disclosures)"]
        WebAppRoute["app.facie.name\n(Next.js PWA: Chat, Itinerary, Ledger)"]
        APIRoute["api.facie.name\n(Convex HTTP Actions & Webhooks)"]
    end

    subgraph FacieTo ["facie.to (Action & Edge Redirects)"]
        InviteRoute["facie.to/join/:slug\n(Instant PWA Room Entry & Micro-Quiz)"]
        AffiliateRoute["facie.to/go/:dealId\n(Edge Affiliate Redirect & Attribution Logger)"]
        PayRoute["facie.to/pay/:id\n(Non-Custodial Payment App Router)"]
    end
```

| URL Route | Function | Technical Implementation |
| :--- | :--- | :--- |
| **`facie.to/join/:slug`** | Room Invite & Quiz | Edge redirect routing into `app.facie.name/room/:id?quiz=true`. Zero app store barrier. |
| **`facie.to/go/:dealId`** | Affiliate Redirect | Vercel Edge Function: logs click event to Convex, attaches affiliate tracking tag, issues 302 redirect in native browser. |
| **`facie.to/pay/:id`** | Payment Deep-Link | Resolves recipient’s payment handle and redirects to native Revolut/Venmo/Wise protocol. |
| **`facie.name`** | Marketing & Brand | Fast Next.js static landing page with SEO, interactive product walkthrough, and legal disclosures. |
| **`app.facie.name`** | Main PWA App | Responsive PWA with offline Service Worker, reactive Convex subscriptions, and mobile camera access. |
| **`api.facie.name`** | Backend Endpoints | Convex HTTP actions for incoming partner webhooks and OAuth redirects. |

---

## 14. Technology Stack Summary (Committed)

| Layer | Technology | Justification |
| :--- | :--- | :--- |
| **Frontend** | Next.js PWA (TypeScript + Tailwind CSS) | Single codebase for desktop & mobile; instant load from chat links; native camera; offline caching via Service Worker. |
| **Backend & Database** | Convex (`aws-eu-west-1`) | Fully reactive TypeScript backend: real-time subscriptions, transactional mutations, built-in file storage, crons, and vector search. |
| **Hosting & Edge** | Vercel | Global edge network for Next.js SSR, PWA assets, and `facie.to` redirect workers. |
| **Auth** | Convex Auth v2 | Passwordless email, Passkeys, Google/Apple OAuth. Verification gated on first write. |
| **Agent Layer** | TypeScript (Vercel AI SDK in Convex Actions) | Type-safe orchestration running directly inside Convex Node.js actions. Long pipelines structured as resumable step functions. |
| **Model Routing** | Vercel AI Gateway Virtual Models | Dynamic model swapping and failover (Flash-class for conversation, Pro-class for planning, Vision for OCR) without code deployments. |
| **AI Evaluation** | Golden-Set CI Regression Harness | Automated CI test suite running on every commit against recorded ground-truth group scenarios. |
| **Receipt Storage** | Convex Private File Storage | 100 GB included; secure, expiring presigned URLs for client viewing. |
| **Push Notifications** | Web Push API (VAPID) | Cross-platform web notifications for flight updates, consensus nudges, and settlement confirmations. |
| **Maps & Routing** | Google Maps / Mapbox APIs | Geocoding and transit estimations; POI cache with 72h TTL. |

---

## 15. Risk Register

| # | Risk | Severity | Mitigation |
| :--- | :--- | :---: | :--- |
| **R1** | OCR extraction errors damage product credibility | High | Manual-first MVP; confidence-gated editable cards; $\ge 95\%$ accuracy CI gate before automated OCR goes live. |
| **R2** | Stale POI and venue hours produce flawed itineraries | High | Strict 72h cache TTL; visual *"unverified"* indicators for stale entries; cron-based verification. |
| **R3** | LLM cost runaway in highly active chat rooms | High | Per-room daily token budget; automatic degradation to Flash models; deterministic math for splits. |
| **R4** | Affiliate booking conversion underperforms ($<10\%$) | **Critical** | Tracked from Day 1 via `facie.to/go`; pre-engineered pivot to Duffel white-label checkout or concierge tier. |
| **R5** | Affiliate partner changes terms or terminates account | Medium | Minimum 2 partners per vertical; edge redirect engine allows instant partner swaps without client updates. |
| **R6** | Prompt injection attacks via forwarded booking emails | Medium | Untrusted text-block quarantine; agent prohibited from invoking mutations based solely on pasted instructions. |
| **R7** | Malicious spam rooms via public invite links | Medium | High-entropy random invite slugs; verify-on-first-write auth wall; organizer room kill switch. |
| **R8** | Small-group consensus deadlocks ($N \le 4$) | Medium | Floor-Bound Budget Rule + 72h stall countdown + organizer tie-break authority. |
| **R9** | Early participant departure breaks expense split | Medium | Date-tagged expense ledger; departures record `left_at` timestamp and are excluded from subsequent items. |
| **R10** | iOS PWA Web Push adoption constraints | Medium | Prompt to "Add to Home Screen" on iOS with clear user benefit; fallback to email notifications for critical updates. |
| **R11** | Vendor lock-in with Vercel & Convex | Medium | Convex is open-source and self-hostable; agent core is written in portable TypeScript; AI Gateway uses standard OpenAI-compatible APIs. |

---

## 16. Implementation Roadmap

### Phase 0 — Validation & Foundations (Weeks 1–6)
- **20-Group Beta Discovery:** Lo-fi interactive prototypes testing consensus polls, booking links, and manual expense splitting with 20 real travel groups.
- **PWA Technical Spike (Weeks 1–2):** Validate:
  1. Service Worker caching of full itinerary data for offline access.
  2. Native camera capture via web `<input type="file" capture="environment">`.
  3. Web Push delivery via VAPID in Safari (iOS 16.4+) and Chrome.
  4. Convex Node action calling Vercel AI Gateway with token streaming to PWA client.
- **Affiliate Partner Agreements:** Finalize affiliate accounts with Duffel, Booking.com, GetYourGuide, and Viator.
- **Legal & Compliance:** Complete ToS, GDPR privacy policy, and FTC disclosure statements.
- **Exit Gate:** Go/No-Go on core hypotheses: $\ge 50\%$ stated willingness to book via chat cards; PWA technical spike passes all 4 criteria.

### Phase 1 — MVP: Consensus & Core Utility (Weeks 7–16)
- [ ] Room creation, high-entropy invite links, and instant PWA web onboarding.
- [ ] Convex Auth v2 (passkeys + email) gated on first write.
- [ ] Trip Brief interface (manual + AI fuzzy prompt) and 60-second onboarding micro-quiz.
- [ ] Consensus Dashboard: date overlap heatmap (trip-local time), destination matrix, floor-bound budget calculator, and 72h stall tie-breaker.
- [ ] Itinerary generator: day view with offline Service Worker caching, 72h POI freshness markers, and static affiliate booking cards with FTC disclosures.
- [ ] Manual expense entry + equal/custom splitting + debt minimization + `facie.to/pay` redirects with two-phase settlement confirmation.
- [ ] Convex schema split (`trips` vs `trip_participants`) preventing private budget data leaks.
- [ ] Funnel analytics instrumentation on `facie.to/go` and CI golden-set eval harness.
- **Exit Criteria (10 Real Beta Trips):** Join rate $\ge 60\%$, quiz completion $\ge 80\%$, consensus $\ge 70\%$, itinerary approval $\ge 60\%$, affiliate booking rate $\ge 15\%$, median cost $\le \$20$/trip.

### Phase 2 — Richness & Automation (Weeks 17–28)
- [ ] Multimodal Receipt OCR with interactive confidence validation cards and PAN redaction ($\ge 95\%$ accuracy gate).
- [ ] Line-item avatar expense tagging and live FX multi-currency support.
- [ ] Live travel search integration (Duffel flights + Beds24 stays directly rendered in cards).
- [ ] Price-drop watcher crons with proactive Web Push alerts.
- [ ] Full dispute management and expense edit history in chat.
- **Exit Criteria:** $\ge 30\%$ of trips utilize live search; OCR validation rate $>90\%$ without human intervention.

### Phase 3 — Scale & Direct Booking (Weeks 29+)
- [ ] White-label booking checkout (Duffel) where take-rate economics exceed affiliate links.
- [ ] Post-trip loop automation: recap cards, vendor ratings, and one-tap rebooking.
- [ ] Regional expansion with localized currency and payment matrices (EU: Revolut/Wise; NA: Venmo/PayPal/CashApp).
- [ ] Programmatic SEO engine generating destination landing pages.
