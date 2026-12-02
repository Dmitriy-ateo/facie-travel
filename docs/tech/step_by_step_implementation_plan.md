# Granular Step-by-Step Implementation Plan

**Parent Document:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Interactive Prototypes:**
- **Main Page (Organizer Expanding Onboarding):** [docs/prototype/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/main/main.html)
- **Invite Page (Participant Expanding Onboarding):** [docs/prototype/invite/invite.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/invite/invite.html)
- **Dashboard Space (My Trips + 5-Tab Trip Room):** [docs/tech/dashboard_workspace_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md) (`docs/prototype/dashboard/`)

**Target Platform:** Next.js 15 PWA + Convex (`aws-eu-west-1`) + Vercel AI Gateway  
**Architecture Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Date:** 2026-12-02  

---

## Overview & Execution Strategy

This document defines the **chronological, task-by-task engineering path** to build the Facie travel planner from zero to production. Both the organizer flow (`/`) and the invitee flow (`/join/[slug]`) implement the **unified expanding conversational shell** demonstrated in the HTML prototypes: a minimal entry hero (title, short text, and prompt/entry area) that smoothly expands into a full-height (`flex-1`) 5-turn AI onboarding stream with embedded Generative UI cards and a persistent bottom refine chat bar.

Each step contains:
- **Files to create/modify**
- **Exact technical commands & packages**
- **Implementation instructions**
- **Verification & Acceptance Criteria**

```mermaid
flowchart TD
    subgraph S_P0 ["Phase 0: Scaffolding & Technical Spikes (Weeks 1–6)"]
        S1["Step 1: Scaffolding, Design Tokens & Convex Setup"]
        S2["Step 2: PWA Service Worker & Offline Cache"]
        S3["Step 3: Edge Redirects & Shortlinks (facie.to)"]
        S4["Step 4: AI Gateway & Convex Action Streaming"]
        S5["Step 5: Mobile Camera & File Storage Pipeline"]
    end

    subgraph S_P1 ["Phase 1: MVP Core Engineering (Weeks 7–16)"]
        S6["Step 6: Convex Schema, Scoped Streams & RBAC Guards"]
        S7["Step 7: Convex Auth v2 (Verify-on-Write)"]
        S8["Step 8: Main Page (/) Expanding 5-Turn Organizer Stream"]
        S9["Step 9: Invite Page (/join/:slug) Expanding 5-Turn Onboarding"]
        S10["Step 10: Dashboard Space & 5-Tab Trip Room (D1–D8)"]
        S11["Step 11: Itinerary Generator & Smart Booking Cards"]
        S12["Step 12: Ledger, Disputes & 2-Phase Settlement"]
        S13["Step 13: CI Golden-Set Evals & Vercel Deploy"]
    end

    subgraph S_P2 ["Phase 2: Automation (Weeks 17–28)"]
        S14["Step 14: Multimodal Vision OCR & PAN Redaction"]
        S15["Step 15: Live Search APIs (Duffel / Beds24)"]
        S16["Step 16: Price-Drop Crons & Web Push"]
        S17["Step 17: Live FX Multi-Currency Engine"]
    end

    subgraph S_P3 ["Phase 3: Scale (Weeks 29+)"]
        S18["Step 18: In-App Checkout & Rec Engine"]
    end

    S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10 --> S11 --> S12 --> S13 --> S14 --> S15 --> S16 --> S17 --> S18
```

---

## Phase 0: Scaffolding & Technical Spikes (Weeks 1–6)

### Step 1: Project Scaffolding, Prototype Design Tokens & Platform Initialization
**Goal:** Initialize the Next.js 15 App Router project with Tailwind CSS, TypeScript, the Warm Mediterranean design system from `docs/prototype/`, shadcn/ui primitives, and the Convex backend in the EU region (`aws-eu-west-1`).

- **Files to create/configure:**
  - `src/app/layout.tsx` (Load Google Fonts `Plus Jakarta Sans` & `Inter`, app header/footer shell, ConvexProvider)
  - `src/app/globals.css` / `tailwind.config.ts` (Prototype color tokens: `surface: #f4fbfa`, `surface-sandstone: #EFE9DD`, `border-stone: #DFD8CA`, `primary: #a13e27`, `primary-container: #e47054`, `primary-fixed: #ffdad2`, `secondary: #006b5d`, `secondary-container: #8ef2dd`, `warning-ochre: #C87D28`, `on-surface: #161d1d`, `on-surface-variant: #57423d`)
  - `src/components/layout/app-header.tsx` (Fixed 64px translucent header with Facie logo from `assets/`, context pill `AI Travel` / `Onboarding`, subtle nav, `PWA Ready` pulse pill, profile button)
  - `src/components/layout/app-footer.tsx` (Minimal footer with non-custodial notice, Privacy, Terms, FTC Disclosure)
- **Actions:**
  1. Initialize Next.js project in the root workspace:
     ```bash
     npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
     ```
  2. Install Convex and initialize EU deployment:
     ```bash
     npm install convex
     npx convex dev --configure # Select or create team, select EU region (aws-eu-west-1)
     ```
  3. Install core UI & animation primitives (for smooth hero-to-full-height stream transitions):
     ```bash
     npx shadcn@latest init -d
     npx shadcn@latest add button card dialog dropdown-menu input slider badge avatar calendar popover checkbox
     npm install lucide-react framer-motion class-variance-authority clsx tailwind-merge date-fns nanoid
     ```
  4. Copy curated brand assets from `assets/` (`facie_logo_hd_transparent.png`, `facie_app_icon_512.png`) into `public/brand/`.
  5. Create environment configuration files (`.env.local`, `.env.example`) with:
     - `NEXT_PUBLIC_CONVEX_URL`
     - `CONVEX_DEPLOYMENT`
     - `VERCEL_AI_GATEWAY_KEY`
- **Verification:** Run `npm run dev` and `npx convex dev` concurrently. Default page loads at `http://localhost:3000` with prototype typography/colors and Convex dashboard confirms connection to `aws-eu-west-1`.

---

### Step 2: PWA Service Worker & Offline Infrastructure (Spike 1)
**Goal:** Configure Next.js PWA capabilities using Serwist / `@serwist/next`, establish offline caching for trip assets, and create `manifest.json`.

- **Files to create:**
  - `src/app/manifest.ts` (App icons using `public/brand/facie_app_icon_512.png`, theme color `#f4fbfa`, background color `#f4fbfa`, display: `standalone`, orientation: `portrait`)
  - `src/sw.ts` (Service Worker entry point with StaleWhileRevalidate cache for trip data)
  - `next.config.ts` (Wrapped with Serwist PWA plugin)
- **Actions:**
  1. Install Serwist:
     ```bash
     npm install @serwist/next
     npm install -D serwist
     ```
  2. Configure service worker caching:
     - Static assets (JS, CSS, fonts) $\rightarrow$ `CacheFirst`
     - Itinerary and POI JSON data $\rightarrow$ `StaleWhileRevalidate` with fallback to offline screen
     - External travel images $\rightarrow$ `CacheFirst` with 72h max age
  3. Wire live `navigator.onLine` / Service Worker registration state into the header's `PWA Ready` / `Offline ready` status pill.
- **Verification:** Build production app (`npm run build && npm start`), open Chrome DevTools $\rightarrow$ Application $\rightarrow$ Service Workers. Enable "Offline" mode. Refresh `/room/test-offline` and verify the trip itinerary renders without network errors.

---

### Step 3: Edge Redirects & Shortlink Subsystem (`facie.to`) (Spike 5)
**Goal:** Implement fast Vercel Edge middleware / route handlers that handle `facie.to/join/:slug` and `facie.to/go/:dealId` with asynchronous click telemetry while preserving partner affiliate cookies.

- **Files to create:**
  - `src/app/api/go/[dealId]/route.ts` (Edge runtime redirect handler)
  - `src/app/api/join/[slug]/route.ts` (Edge room invite resolver)
  - `src/middleware.ts` (Hostname routing for `facie.to` vs `facie.name` / `app.facie.name`)
- **Actions:**
  1. In `src/app/api/go/[dealId]/route.ts`:
     - Set `export const runtime = 'edge'`.
     - Read incoming deal configuration and partner affiliate URL.
     - Asynchronously fire telemetry event to Convex HTTP webhook.
     - Return `NextResponse.redirect(partnerUrl, { status: 302 })`.
  2. In `src/middleware.ts`:
     - If request host is `facie.to`, rewrite paths: `/join/:slug` $\rightarrow$ `/api/join/:slug`, `/go/:dealId` $\rightarrow$ `/api/go/:dealId`.
- **Verification:** Run `curl -I "http://localhost:3000/api/go/test-deal"`. Response is HTTP 302 with the target URL, tracking query parameters attached, and standard Set-Cookie preservation.

---

### Step 4: AI Gateway & Convex Actions Streaming Integration (Spike 4)
**Goal:** Validate streaming responses and structured Generative UI tool payloads from Vercel AI Gateway virtual models through a Convex Node.js action into the client UI.

- **Files to create:**
  - `convex/actions/agent.ts` (Convex action executing LLM prompts + structured JSON outputs for turn cards)
  - `src/components/chat/streaming-test.tsx` (Test UI subscribing to token stream)
- **Actions:**
  1. Install Vercel AI SDK + Zod:
     ```bash
     npm install ai @ai-sdk/openai @ai-sdk/react zod
     ```
  2. Implement `convex/actions/agent.ts`:
     - Use `"use node"` Convex `action({ ... })` runtime.
     - Call Vercel AI Gateway using standard OpenAI-compatible baseURL with virtual model IDs (`gemini-2.0-flash`, `gemini-2.0-pro`).
     - Test both text streaming (`streamText`) and structured card generation (`generateObject` with Zod schemas for travel windows, destination cards, and refine commands).
- **Verification:** Execute test prompt in client UI. First token appears in $<800$ms; structured destination card array validates against Zod with zero schema errors.

---

### Step 5: Mobile Camera Capture & Convex File Storage Pipeline (Spike 2)
**Goal:** Build client-side camera capture with image downsampling and direct presigned upload to Convex private storage.

- **Files to create:**
  - `convex/files.ts` (`generateUploadUrl` mutation & `getFileUrl` query)
  - `src/components/camera/receipt-capture.tsx` (Camera input + canvas downsampling)
  - `src/lib/image-compressor.ts` (Max 2048px width, JPEG 85% quality)
- **Actions:**
  1. Create `convex/files.ts`:
     ```typescript
     import { mutation, query } from "./_generated/server";
     import { v } from "convex/values";

     export const generateUploadUrl = mutation(async (ctx) => {
       return await ctx.storage.generateUploadUrl();
     });

     export const getFileUrl = query({
       args: { storageId: v.id("_storage") },
       handler: async (ctx, args) => {
         return await ctx.storage.getUrl(args.storageId);
       },
     });
     ```
  2. In `receipt-capture.tsx`:
     - Render `<input type="file" accept="image/*" capture="environment" />`.
     - Read file, scale down using HTML5 `<canvas>`, output `Blob`.
     - `POST` blob directly to the presigned URL returned by `generateUploadUrl`.
- **Verification:** Test on mobile browser (iPhone / Android). Tap camera button, snap a photo. Upload completes in $<3$s, returning a valid `storageId`.

---

## Phase 1: MVP Core Engineering (Weeks 7–16)

### Step 6: Convex Database Schema, Scoped Streams & Access Control (`assertRoomAccess`)
**Goal:** Define the complete TypeScript schema enforcing data isolation between public room state, confidential participant profiles, and scoped onboarding/chat message streams.

- **Files to create:**
  - `convex/schema.ts` (Tables: `trips`, `trip_participants`, `messages`, `expenses` — including `candidateWindows`, `allowDestinationWriteIns`, `hostNote`, `expectedGroupSize`, `budgetRule`, `departureCity`, `onboardingStep`, and `messages.scope`)
  - `convex/auth.ts` (`assertRoomAccess` and `assertOrganizerAccess` authorization helpers)
- **Implementation:**
  - Follow the exact schema defined in [docs/tech/phase_1_mvp_consensus_core.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_1_mvp_consensus_core.md#2-database-schema-specification-convex).
  - Write `assertRoomAccess(ctx, tripId)` and `assertPrivateStreamAccess(ctx, tripId, ownerUserId)`:
    - Verify user identity via `ctx.auth.getUserIdentity()`.
    - Ensure `trip_participants.budgetMaxPrivate` and `scope: "member_onboarding"` messages are only queryable when `ownerUserId === identity.subject`.
- **Verification:** Run `npx convex dev`. Schema compiles with zero TypeScript errors. Unit tests verify unauthorized access throws 403 and public `trips` queries never expose `budgetMaxPrivate`.

---

### Step 7: Convex Auth v2 (Verify-on-First-Write & Guest Draft Recovery)
**Goal:** Implement passwordless email and WebAuthn/Passkey authentication, allowing both organizers (on `/`) and invitees (on `/join/[slug]`) to start typing/interacting immediately without upfront login walls, gating auth on first persistent write.

- **Files to create:**
  - `convex/auth.config.ts` (Convex Auth v2 provider configuration)
  - `src/components/auth/auth-modal.tsx` (Passkey + Email magic code popup styled with prototype tokens)
  - `src/lib/session-store.ts` (Browser `sessionStorage` draft persistence for both organizer setup state and invitee onboarding answers)
- **Actions:**
  1. Install Convex Auth:
     ```bash
     npm install @convex-dev/auth
     ```
  2. Implement guest-to-member transition:
     - Guest interacts with the expanding conversational flow $\rightarrow$ draft state (dates, votes, private budget, vibes) is mirrored to `sessionStorage`.
     - On finalizing ("Copy Invite Link / Open Workspace" or "Submit & Join Trip Room"), check auth state.
     - If unauthenticated, open `AuthModal`; upon auth callback, flush `sessionStorage` draft into Convex mutations without losing user selections.
- **Verification:** Open `/` and `/join/[slug]` in incognito windows. Interact with turns, trigger auth modal on save/submit $\rightarrow$ authenticate $\rightarrow$ state commits cleanly with zero data loss.

---

### Step 8: Main Page (`/`) — Expanding 5-Turn Organizer Onboarding Flow
**Goal:** Replace the legacy `/create` wizard with the prototype's main page (`/`): a centered minimal hero prompt that expands into a full-height interactive 5-turn AI setup stream with inline Generative UI widgets and a persistent bottom refine bar.  
**Prototype Reference:** [docs/prototype/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/main/main.html)

- **Files to create:**
  - `src/app/page.tsx` (Main landing + expanding organizer setup state machine: `idle` $\rightarrow$ `expanding` $\rightarrow$ `active_session`)
  - `src/components/onboarding/expanding-chat-shell.tsx` (Reusable two-state container shared by `/` and `/join/[slug]`: collapses hero padding & expands stream card to `flex-1` full height with session header bar + persistent bottom `RefineChatBar`)
  - `src/components/onboarding/hero-prompt-box.tsx` (Title *"Where are we heading?"*, short subtitle, prominent textarea, *"Start Plan →"* CTA, quick starter prompt chips)
  - `src/components/onboarding/turn-bubble.tsx` (Shared Organizer/Friend right-aligned sandstone bubble + Facie Copilot left-aligned verified card with turn label)
  - `src/components/onboarding/widgets/calendar-window-picker.tsx` (Interactive monthly calendar grid in trip-local timezone, multi-window selection pills, lock-in toggle)
  - `src/components/onboarding/widgets/destination-card-grid.tsx` (3-column card grid: organizer mode supports remove `×`, "+ Add another candidate", and "Allow friends to write in destinations" checkbox)
  - `src/components/onboarding/widgets/budget-rule-card.tsx` (Turn 4: Floor-Bound Budget Rule + 72-Hour Decision Window explainer & editable parameters)
  - `src/components/onboarding/widgets/room-ready-share-card.tsx` (Turn 5: `facie.to/join/:slug`, Copy Invite Link with confirmation state, WhatsApp/iMessage/Email instant share links, 4-stat summary grid, *"Preview 60s Member Quiz"*, *"Open Trip Workspace / Dashboard →"*)
  - `src/components/onboarding/refine-chat-bar.tsx` (Persistent bottom input bar `"Refine setup... e.g. 'Add Porto as 4th option'"` with `"Auto-syncs to room link"` indicator)
  - `convex/trips.ts` (`createDraftRoom`, `updateCandidateWindows`, `updateDestinations`, `toggleWriteIns`, `updateBudgetRule`, `publishRoom`)
  - `convex/actions/organizerAgent.ts` (Parses initial prompt into Turn 2–5 structured cards; handles bottom refine bar natural-language mutations)
- **Interaction Flow:**
  1. **Initial Load (`idle`):** Page renders only Header, Hero (eyebrow, title, subtitle, textarea, starter prompt chips), and Footer.
  2. **Submit Initial Request:** Clicking *"Start Plan →"* transitions state to `active_session`. The hero compacts smoothly and `ExpandingChatShell` unfolds to full viewport height (`flex-1`).
  3. **Progressive 5-Turn Stream:** `organizerAgent` parses the prompt and populates:
     - Turn 1: Organizer's prompt bubble.
     - Turn 2: `CalendarWindowPicker` with AI-suggested candidate travel windows (e.g., Window 1: Oct 10–19, Window 2: Oct 17–26) editable inline.
     - Turn 3: `DestinationCardGrid` with 3 curated destination cards (weather, sub-region, cost/pp, fit score), inline remove/add, and write-in toggle.
     - Turn 4: `BudgetRuleCard` configuring Floor-Bound Budget Rule & 72h window.
     - Turn 5: `RoomReadyShareCard` with live `facie.to/join/:slug` link and instant share buttons.
  4. **Inline Refinement:** Typing in the bottom `RefineChatBar` (e.g., *"Add Porto as 4th option"* or *"Set budget to €1,200 max"*) appends a user bubble, triggers `organizerAgent.refineSetup`, mutates the live Convex `trips` record, and updates the active cards + share link automatically.
- **Verification:** Load `/` $\rightarrow$ confirm clean hero with only title, subtitle, input, and chips $\rightarrow$ submit prompt $\rightarrow$ confirm full-height expansion with all 5 interactive turns $\rightarrow$ send a refinement via bottom bar $\rightarrow$ verify destination card list updates live and `facie.to/join/:slug` copies cleanly.

---

### Step 9: Invite Page (`/join/[slug]`) — Expanding 5-Turn Participant Onboarding Flow
**Goal:** Build the invitee onboarding experience using the **exact same `ExpandingChatShell` and shared Generative UI widgets** as the main page, tailored for rapid 60-second alignment and private budget collection.  
**Prototype Reference:** [docs/prototype/invite/invite.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/invite/invite.html)

- **Files to create:**
  - `src/app/join/[slug]/page.tsx` (Public invite entry resolving `inviteSlug` via public metadata query + expanding 60s onboarding state machine)
  - `src/components/onboarding/invite-host-card.tsx` (Personalized hero: `"{Organizer} invited you to join the trip"`, trip meta subtitle, Host Note card with organizer avatar, quote, live `"4/5 friends already onboarded"` member list, status badge `"You are the final piece"`, and quick start input for name/city/greeting)
  - `src/components/onboarding/widgets/budget-vault-card.tsx` (Turn 4: Explicit `"100% Private (Self + AI only)"` banner, range slider writing strictly to `budgetMaxPrivate`, non-revealing group target range band)
  - `src/components/onboarding/widgets/vibe-chip-selector.tsx` (Turn 5: Multi-select vibe & dietary chips + `"+ Add restriction"` inline input)
  - `src/components/onboarding/widgets/member-complete-card.tsx` (Final card: `"Consensus Updated · 5/5 Onboarded!"` badge, 4-stat summary grid, **Group-Visible Intro Card Preview** showing budget is hidden, `"Copy My Invite Summary"`, `"Go to Trip Workspace & Live Dashboard →"`)
  - `convex/participants.ts` (`getInvitePreview` public query, `upsertOnboardingStep`, `submitOnboarding`, `getMyParticipantProfile`)
  - `convex/actions/onboardingAgent.ts` (Handles invitee bottom refine chat bar tweaks, recomputes live overlap feedback, and posts the sanitized group-visible intro message into `room_chat`)
- **Interaction Flow (Mirrors Main Page):**
  1. **Initial Load (`idle`):** Displays Header (`Onboarding` badge), Personalized Hero + `InviteHostCard` + compact intro input (*"Hi Dmitri! Joining from Milan..."* / Name & Start button).
  2. **Submit / Start:** Submitting expands `ExpandingChatShell` to full height (`flex-1`, `"60-Second Onboarding Session"` header with `"End-to-end encrypted private voter"` badge).
  3. **5-Turn Inline Stream:**
     - Turn 1: Friend introduction bubble (name, email, departure city/timezone).
     - Turn 2: `CalendarWindowPicker` (invitee mode) showing organizer's candidate windows overlaid; friend taps dates and sees live overlap (`"Perfect match with 4 friends!"`).
     - Turn 3: `DestinationCardGrid` (voting mode) showing live vote counts, one-tap Upvote toggles, live leader status, and conditional `"+ Suggest alternative"` write-in if `trip.allowDestinationWriteIns === true`.
     - Turn 4: `BudgetVaultCard` storing `budgetMaxPrivate` exclusively in `trip_participants`.
     - Turn 5: `VibeChipSelector` for pace, activities, and dietary needs.
     - Final Card: `MemberCompleteCard` previewing the exact sanitized intro card posted to the group chat (never quoting the private budget).
  4. **Inline Refinement:** Bottom `RefineChatBar` (`"Need to tweak your answers? Ask Facie to update availability or budget..."`) updates `trip_participants` and immediately recalculates group consensus.
- **Verification:** Open `facie.to/join/:slug` in an incognito browser $\rightarrow$ confirm Host Note hero renders with live member count $\rightarrow$ start onboarding $\rightarrow$ confirm full-height expansion $\rightarrow$ complete all 5 turns $\rightarrow$ inspect network payload and verify `budgetMaxPrivate` never appears in public `trips` queries or in the shared group intro preview.

---

### Step 10: Dashboard Space, 5-Tab Trip Room, Consensus & Live Co-Organizer Rail
**Goal:** Build the full authenticated Dashboard Space (`/dashboard` My Trips Home + `/dashboard/rooms/[slug]/*` 5-tab Trip Room workspace), paired with the persistent right-hand Facie AI Co-Organizer chat, inline Consensus Polls, Shared Ledger widget, and 72h deadlock engine.  
**Detailed Specification & Tasks D1–D8:** [docs/tech/dashboard_workspace_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md)  
**Prototype Sources:** `docs/prototype/dashboard/{main/main.html, room/overview.html, room/participants/participants.html, room/transport/transport.html, room/schedule/schedule.html, room/bookings/bookings.html}`

- **Convex Schema Additions:** Add `bookings`, `transport_legs`, `polls`, and `trip_milestones` tables (defined in [dashboard_workspace_plan.md §4](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md#4-convex-schema-extensions-for-dashboard-space)).
- **Files to create (Tasks D1–D8):**
  - **Shell (D1):** `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/dashboard/rooms/[slug]/layout.tsx`, `src/components/dashboard/sidebar.tsx`, `src/components/dashboard/room-header-tabs.tsx`, `src/components/dashboard/mobile-bottom-nav.tsx`
  - **Persistent Right Rail (D2):** `src/components/dashboard/room-right-rail.tsx`, `src/components/dashboard/co-organizer-chat.tsx`, `src/components/dashboard/poll-card.tsx`, `src/components/dashboard/mini-ledger-card.tsx`, `convex/polls.ts`
  - **My Trips Home (D3):** `src/app/(dashboard)/dashboard/page.tsx`, `src/components/dashboard/trip-card-active.tsx`, `src/components/dashboard/trip-card-past.tsx`
  - **Overview Tab (D4):** `src/app/(dashboard)/dashboard/rooms/[slug]/page.tsx` (Executive strip, synopsis, 4 bento status tiles, milestones, mini corridor route map)
  - **Participants Tab (D5):** `src/app/(dashboard)/dashboard/rooms/[slug]/participants/page.tsx` (Readiness score ribbon, roster cards with **strict server-side masking of other members' `budgetMaxPrivate`**, synthesized pace/dietary/arrival constraint matrix)
  - **Transport Tab (D6):** `src/app/(dashboard)/dashboard/rooms/[slug]/transport/page.tsx` (Outbound/inbound flight visualizer, rental vehicle card, drive times matrix, ZTL notes, consensus archive)
  - **Schedule Tab (D7):** `src/app/(dashboard)/dashboard/rooms/[slug]/schedule/page.tsx` (7-day expandable cards with voting day state & POI freshness tags, `.ics` calendar sync, PDF export, offline corridor route map)
  - **Bookings Tab (D8):** `src/app/(dashboard)/dashboard/rooms/[slug]/bookings/page.tsx` (KPI strip with cancellation deadline, Primary Stay/Flights/Vehicle/Activity cards, `+ Add Custom Reservation` modal, offline QR stack modal)
  - **Consensus & Crons:** `src/lib/consensus-math.ts`, `convex/consensus.ts`, `convex/crons.ts` (48h/72h nudge & deadlock stall monitor)
- **Privacy & Business Guardrails:**
  - **Budget Masking:** Never display other participants' numeric `budgetMaxPrivate` on roster cards or identify who set the floor in AI poll headroom text (`"group floor cap"`, never `"Sofia's cap"`).
  - **Floor-Bound Budget Rule:** For $N \le 4$, set feasible budget ceiling to `min(budgetMaxPrivate)` across active members.
  - **Organizer Tie-Break & Succession:** At 72h stall, surface organizer tie-break controls; auto-promote majority poll after 48h organizer inactivity.
- **Verification:**
  1. Switching across all 5 room tabs keeps sidebar and right-hand Co-Organizer chat mounted without losing scroll/draft state.
  2. Voting on a Day 4 poll in the right rail updates vote bars live across clients; locking the winner transitions the Day 4 Schedule card from amber pending to `Locked`.
  3. Inspecting `getRosterWithMaskedBudgets` confirms `budgetMaxPrivate` is only returned for the caller's own record.
  4. Loading `/dashboard/rooms/[slug]/schedule` and `/bookings` in Airplane Mode renders cached itineraries and voucher QR codes cleanly.

---

### Step 11: Itinerary Generator & Smart Booking Cards
**Goal:** Implement automated day-by-day itinerary planning with POI freshness markers and tiered affiliate booking cards inside the Trip Workspace.

- **Files to create:**
  - `src/components/itinerary/day-view.tsx` (Offline-renderable schedule)
  - `src/components/cards/booking-card.tsx` (Flights, stay, activity cards with FTC disclosure)
  - `convex/actions/itineraryPlanner.ts` (AI itinerary generation action)
  - `src/lib/affiliate-links.ts` (Partner tracking link builder pointing to `facie.to/go/:dealId`)
- **Actions:**
  1. Once destination and dates lock, trigger `itineraryPlanner` action.
  2. Output daily activities with time, title, description, location, and `verifiedAt` timestamp (TTL $\le 72$h; stale items render *"unverified"* badge).
  3. Inject 3-tier booking cards (*Budget / Balanced / Premium*) with clear FTC disclosure.
- **Verification:** Generate 4-day itinerary for Sicily. Verify all cards link through `facie.to/go/:dealId` and itinerary caches cleanly into IndexedDB for offline airplane-mode viewing.

---

### Step 12: Manual Expense Ledger, Disputes & Two-Phase Settlement
**Goal:** Build the shared expense ledger, dispute workflow, mid-trip departure handling, and two-phase non-custodial debt settlement.

- **Files to create:**
  - `src/components/ledger/expense-form.tsx` (Manual entry + mobile camera receipt attachment)
  - `src/components/ledger/ledger-view.tsx` (Transaction stream & dispute flags)
  - `src/components/ledger/settlement-card.tsx` (Who owes whom + `facie.to/pay/:id` links)
  - `convex/expenses.ts` (`logExpense`, `flagDispute`, `markPaid`, `confirmReceived` mutations)
  - `src/lib/debt-simplification.ts` (Greedy bipartite debt cancellation algorithm)
- **Actions:**
  1. Calculate net balance $B_i = \text{Total Paid}_i - \text{Total Owed}_i$ and greedily pair largest debtor with largest creditor.
  2. Enforce RBAC: only payer/organizer can edit/delete; tagged members can flag disputes.
  3. Enforce Two-Phase Settlement: `marked_paid` (`pending_confirmation`) $\rightarrow$ creditor taps *"Confirm Received"* $\rightarrow$ `confirmed_received`.
  4. Handle mid-trip departures via `trip_participants.leftAt` date filtering.
- **Verification:** Unit tests verify minimum transaction count and exact rounding; two-phase confirmation clears balances cleanly.

---

### Step 13: CI Golden-Set Evals & Vercel Production Deployment
**Goal:** Setup automated CI regression testing in GitHub Actions and deploy to production Vercel with custom domains (`facie.name`, `app.facie.name`, `facie.to`).

- **Files to create:**
  - `.github/workflows/ci.yml` (Linting, TypeScript check, unit tests, eval runner)
  - `tests/evals/golden-set.test.ts` (30 recorded group scenarios covering organizer setup parsing, refine commands, floor-bound budget privacy, prompt injection quarantine, and debt math)
  - `tests/e2e/trip-lifecycle.spec.ts` (Playwright end-to-end test: `/` hero $\rightarrow$ 5-turn expand $\rightarrow$ copy link $\rightarrow$ `/join/[slug]` expand $\rightarrow$ 5-turn onboard $\rightarrow$ `/dashboard/rooms/[slug]` 5-tab workspace & poll lock)
- **Actions:**
  1. Setup Playwright:
     ```bash
     npm install -D @playwright/test
     npx playwright install --with-deps
     ```
  2. Configure Vercel domains (`facie.name`, `app.facie.name`, `facie.to`) and link Convex production deployment (`aws-eu-west-1`).
- **Verification:** CI workflow passes green in GitHub Actions; full Playwright lifecycle passes on both desktop and mobile viewports.

---

## Phase 2 & Phase 3 Milestones (Weeks 17–29+)

### Step 14: Multimodal Vision OCR & PAN Redaction Pipeline (Phase 2)
- Configure Vision virtual model in Convex Node action.
- Extract structured line items, taxes, and totals from uploaded receipt photos.
- Implement regex filter scrubbing card PAN numbers before persistence.
- Render interactive validation card if confidence $<95\%$.

### Step 15: Live Travel Search API Integration (Phase 2)
- Connect Duffel Flights API and Beds24 / Booking API.
- Render live pricing and availability directly inside chat cards.
- Add group size price comparison (*"Villa vs 3 hotel rooms"*).

### Step 16: Price-Drop Crons & Web Push Notification System (Phase 2)
- Implement Convex cron checking live flight/hotel prices every 12 hours.
- Trigger Web Push notification if price drops $\ge 8\%$.
- Add departure day flight gate and delay alert crons.

### Step 17: Live FX Multi-Currency Engine (Phase 2)
- Connect ECB reference exchange rate API.
- Snapshot immutable FX rates upon expense creation.
- Resolve multi-currency balances in trip base currency with zero floating-point error.

### Step 18: White-Label In-App Checkout & Recommendation Engine (Phase 3)
- Integrate Duffel in-app booking checkout for higher take-rate margins.
- Implement post-trip 1-tap rating collection.
- Feed ratings into Convex vector store for cohort recommendation engine.
- Launch programmatic SEO destination guides on `facie.name/plan/...`.
