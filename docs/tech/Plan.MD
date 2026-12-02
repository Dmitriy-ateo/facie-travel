# Master Implementation Plan: Facie Travel Planner (PWA)

**Reference Architecture & Specs:** [docs/vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Interactive UI Prototypes:**
- **Main Page (Organizer Expanding Onboarding):** [docs/prototype/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/main/main.html)
- **Invite Page (Participant Expanding Onboarding):** [docs/prototype/invite/invite.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/invite/invite.html)
- **Dashboard Space (My Trips + 5-Tab Trip Room Workspace):** [docs/prototype/dashboard/](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard) — see dedicated [Dashboard Space Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md)

**Target Platform:** Next.js PWA (Vercel) + Convex Backend (`aws-eu-west-1`) + Vercel AI Gateway  
**Date:** 2026-12-02  
**Status:** Updated with Conversational Expanding Onboarding Prototypes

---

## 1. Executive Implementation Roadmap

The implementation is structured into **four sequential phases**, moving from risk retirement (spikes) to core consensus mechanics, automation, and scale. Every phase is governed by strict exit criteria rather than arbitrary calendar dates.

```mermaid
flowchart LR
    P0["Phase 0: Spikes & Foundations\n(Weeks 1–6)\nDe-risk PWA, Convex & Affiliate"] --> P1["Phase 1: MVP Core\n(Weeks 7–16)\nConsensus, Itinerary, Manual Splits"]
    P1 --> P2["Phase 2: Richness & Automation\n(Weeks 17–28)\nReceipt OCR, Live Search, Push"]
    P2 --> P3["Phase 3: Scale & Monetization\n(Weeks 29+)\nWhite-label Checkout, Rec Engine"]
```

---

## 2. Phase Breakdown & Specification Links

Each phase has a dedicated engineering specification detailing its scope, architectural components, database migrations, API contracts, test plans, and exit gates:

| Phase | Title | Focus & Deliverables | Detailed Specification |
| :--- | :--- | :--- | :--- |
| **Phase 0** | **Validation & Foundations** | 5 technical spikes (Service Worker, Web Camera, Web Push, Convex AI streaming, Edge affiliate redirect), 20-group beta discovery, and CI eval harness v1. | [Phase 0 Detailed Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_0_foundations_spike.md) |
| **Phase 1** | **MVP: Consensus & Core Utility** | End-to-end PWA with unified expanding conversational onboarding on `/` and `/join/[slug]`, full **Dashboard Space** (`/dashboard` My Trips + 5-tab Trip Room workspace with persistent Co-Organizer chat & ledger rail), offline day view, manual ledger, 2-phase debt settlement, and `facie.to/go` affiliate routing. | [Phase 1 Detailed Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_1_mvp_consensus_core.md) · [Dashboard Space Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md) |
| **Phase 2** | **Richness & Automation** | Multimodal Receipt OCR pipeline ($\ge 95\%$ accuracy gate), PAN redaction, live travel search (Duffel/Beds24), price-drop watcher crons, and Web Push alerts. | [Phase 2 Detailed Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md) |
| **Phase 3** | **Scale & Direct Booking** | Duffel white-label checkout, personalized recommendation engine, localized multi-currency/payment matrices (EU/NA), and programmatic SEO landing pages. | [Phase 3 Detailed Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md) |

---

## 3. High-Level Technical Dependency Graph

```mermaid
flowchart TD
    subgraph Phase0 ["Phase 0: Technical De-risking"]
        S1["Spike 1: PWA Service Worker (Offline Cache)"]
        S2["Spike 2: PWA Camera & Direct Storage Upload"]
        S3["Spike 3: Web Push Protocol (VAPID)"]
        S4["Spike 4: Convex Node Actions + AI Gateway Streaming"]
        S5["Spike 5: Edge Affiliate Redirect (facie.to/go)"]
    end

    subgraph Phase1 ["Phase 1: MVP Core"]
        DB["Convex Schema Split (trips vs trip_participants + scoped streams)"]
        Auth["Convex Auth v2 (Passkeys / Email on 1st write)"]
        MainFlow["Main Page (/): Hero Input -> Expanding 5-Turn Organizer Stream"]
        InviteFlow["Invite Page (/join/:slug): Host Card -> Expanding 5-Turn Member Stream"]
        Itin["Consensus Heatmap & Itinerary Generator (Freshness TTL ≤72h)"]
        Ledger["Manual Ledger & 2-Phase Debt Settlement"]
    end

    subgraph Phase2 ["Phase 2: Automation"]
        OCR["Multimodal Receipt OCR + PAN Redaction"]
        LiveAPI["Live Travel Search (Duffel / Beds24)"]
        Crons["Price-Drop Watcher & Reminder Crons"]
    end

    subgraph Phase3 ["Phase 3: Scale"]
        Checkout["White-Label In-App Checkout"]
        RecEngine["Post-Trip Loop & Recommendation Engine"]
        SEO["Programmatic SEO Landing Pages"]
    end

    S1 & S2 & S3 & S4 & S5 --> DB
    DB --> Auth
    Auth --> MainFlow
    MainFlow --> InviteFlow
    InviteFlow --> Itin
    Itin --> Ledger
    Ledger --> OCR
    Itin --> LiveAPI
    S3 --> Crons
    LiveAPI --> Checkout
    Ledger --> RecEngine
```

---

## 4. Architectural Rules of Engagement

1. **Strict Convex Schema Separation:** Never put private participant budget ceilings in the `trips` table. `trips` is public to room subscribers; `trip_participants` is private per user.
2. **Deterministic Queries, Action-Bound AI:** Never run external APIs or LLM calls inside Convex queries or mutations (1s deterministic timeout). All AI and external HTTP requests run in Convex Node.js actions.
3. **PWA Cookie Integrity:** Never wrap affiliate links in sandboxed webviews. All affiliate exits navigate through `facie.to/go/:dealId` directly in the native browser.
4. **Resumable Step Pipelines:** Long-running AI itineraries or batch OCR jobs must be broken into resumable Convex action steps with status updates written to the database for realtime client feedback.
5. **No Blind Auto-Commit:** AI receipt parsing and debt calculations below $90\%$ confidence must render interactive validation cards before mutating the financial ledger.
6. **Unified Expanding Conversational UX:** Both the organizer entry (`/`) and invitee entry (`/join/[slug]`) follow the exact same interaction shell: a minimal hero (title, short text, and prompt/entry area) that smoothly expands to a full-height conversational setup stream (`flex-1`) with inline Generative UI turn widgets and a persistent bottom refine chat bar. No separate multi-page form wizards.

---

## 5. Granular Step-by-Step Implementation Roadmap

For the complete task-by-task engineering backlog with code commands, file targets, and validation criteria, see:

👉 **[Detailed Step-by-Step Implementation Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)**

### Engineering Step Overview

| Stage | Step | Task | Key Deliverables & Tech |
| :--- | :---: | :--- | :--- |
| **Phase 0** | **1** | Project Scaffolding & Setup | Next.js 15, Tailwind CSS, shadcn/ui, Convex (`aws-eu-west-1`) init. |
| | **2** | PWA Service Worker & Offline Cache | Serwist / `@serwist/next`, `manifest.ts`, IndexedDB trip caching. |
| | **3** | Edge Redirects & Shortlinks | `facie.to/go` and `facie.to/join` Vercel Edge handlers + telemetry. |
| | **4** | AI Gateway & Streaming Actions | Vercel AI SDK, virtual models (Gemini Flash/Pro), streaming UI. |
| | **5** | Mobile Camera & Storage Pipeline | HTML5 camera capture `<input capture="environment">`, presigned uploads. |
| **Phase 1** | **6** | Convex Schema & RBAC Guards | Tables: `trips` (multi-window, write-ins, budgetRule), `trip_participants`, scoped `messages`, `expenses`; `assertRoomAccess`. |
| | **7** | Convex Auth v2 (Verify-on-Write) | Passkeys, email magic codes, anonymous stream state persistence in `sessionStorage`. |
| | **8** | Main Page (`/`) Expanding Setup Flow | Hero prompt + starter chips $\rightarrow$ full-height 5-turn AI setup stream (calendar windows, destination cards, floor-bound rules, share card) + refine bar. |
| | **9** | Invite Page (`/join/[slug]`) Expanding Onboarding | Host note card + entry $\rightarrow$ full-height 5-turn AI onboarding stream (dates overlap, live destination voting, encrypted budget vault, vibe chips, group intro preview) + refine bar. |
| | **10** | Dashboard Space & 5-Tab Trip Room | `/dashboard` (My Trips) + `/dashboard/rooms/[slug]` (`Overview`, `Participants`, `Transport`, `Schedule`, `Bookings`) + persistent Co-Organizer chat/polls & ledger rail ([Dashboard Plan](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md)). |
| | **11** | Curated Itineraries & Booking Cards | 3-tier options, 72h POI freshness markers, FTC disclosure cards. |
| | **12** | Ledger, Disputes & Settlement | Expense logging, dispute flags, mid-trip departure, 2-phase debt clearing. |
| | **13** | CI Golden-Set Evals & Vercel Deploy | 30-scenario eval harness, Playwright e2e tests, production domain setup. |
| **Phase 2** | **14–17** | Richness & Automation | Multimodal Receipt OCR, Duffel/Beds24 search, price-drop Web Push, live FX. |
| **Phase 3** | **18** | Scale & Monetization | In-app white-label checkout, cohort recommendation engine, programmatic SEO. |

