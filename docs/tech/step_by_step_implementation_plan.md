# Active Step-by-Step Implementation Backlog

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Updated:** 2026-12-02

> Completed Phase 0 scaffolding and Phase 1 local PWA implementation steps have been removed. This backlog tracks **only remaining production wiring, Phase 2, and Phase 3 work**.

---

## Phase 1 (Remaining): Live Production Wiring & Launch

### Step 1: Live Convex EU Deployment & Query/Mutation Wiring
**Goal:** Replace the `localStorage` demo provider in `src/lib/store.tsx` with live Convex queries, mutations, and realtime subscriptions deployed to `aws-eu-west-1`.

- **Files to create/update:**
  - `convex/trips.ts` (Queries & mutations for room creation, participant onboarding, destination voting, poll voting/locking — every function starting with `assertRoomAccess` / `assertOrganizerAccess` and `maskParticipantBudgets`)
  - `convex/expenses.ts` (Expense logging, dispute flagging/resolution, two-phase settlement transitions)
  - `convex/messages.ts` (Scoped message streams with `redactCardPanStrings`)
  - `convex/http.ts` (HTTP webhook `/affiliate-click` receiving telemetry from `/api/go/[dealId]`)
  - `src/lib/store.tsx` (Swap local persistence adapter to Convex React hooks while preserving the exact `FacieStoreValue` contract)
- **Commands:**
  ```bash
  npx convex dev --configure   # Select EU region (aws-eu-west-1)
  ```
- **Verification:** Open two browser windows on `/dashboard/rooms/[slug]`; poll votes, chat messages, and settlement transitions sync in real time, and network inspection confirms `budgetMaxPrivate` is stripped for non-self participants.

---

### Step 2: Convex Auth v2 (Verify-on-Write)
**Goal:** Enable frictionless guest browsing on `/join/[slug]` with Passkeys or Email Magic Code authentication triggered on first write.

- **Files to create/update:**
  - `convex/auth.config.ts` (Configure Passkeys + Email OTP provider)
  - `src/app/layout.tsx` (Wrap app in `ConvexAuthProvider`)
  - `src/app/api/pay/[settlementId]/route.ts` (Resolve recipient payment handle and amount server-side from Convex `settlementId` instead of trusting query params)
- **Verification:** Anonymous user fills out `/join/[slug]` (persisted in `sessionStorage`), authenticates via magic code/passkey on final submit, and lands in `/dashboard/rooms/[slug]` with zero lost inputs.

---

### Step 3: Live Vercel AI Gateway Streaming
**Goal:** Connect `/api/agent/setup` and room Co-Organizer actions to live LLM streaming via `VERCEL_AI_GATEWAY_URL` / `VERCEL_AI_GATEWAY_KEY`.

- **Files to create/update:**
  - `convex/ai.ts` (`"use node";` Convex action using Vercel AI SDK virtual model IDs for itinerary synthesis, setup prompt parsing, and Co-Organizer replies)
  - `src/app/api/agent/setup/route.ts` (Call Vercel AI Gateway when `VERCEL_AI_GATEWAY_KEY` is configured, keeping the deterministic preset registry as offline/local fallback)
- **Verification:** First token renders in `< 800ms`; itinerary generation respects the anonymized floor-bound cap without ever injecting individual `budgetMaxPrivate` values into group-visible prompts.

---

### Step 4: Minor UX Polish, E2E Suite & Vercel Production Deploy
**Goal:** Polish remaining minor review items, add Playwright E2E + CI evals, and deploy `facie.name` and `facie.to`.

- **Tasks:**
  1. Add leading weekday offset & cross-month intersection guard in `src/components/onboarding/widgets/calendar-window-picker.tsx`.
  2. Wire global header search/notifications (`dashboard-shell.tsx`, `rooms/[slug]/layout.tsx`) and mobile `"Cast Vote"` trigger to open the Co-Organizer sheet on `< xl` viewports.
  3. Add GitHub Actions CI workflow running `bash .agents/skills/code-review/scripts/run-checks.sh` + Playwright E2E tests.
  4. Configure custom domains (`app.facie.name` + `facie.to`) in Vercel and verify real-device iOS/Android PWA install & offline mode.

---

## Phase 2: Richness & Automation

Detailed spec: [phase_2_richness_automation.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md)

### Step 5: Multimodal Receipt OCR & Mobile Camera Upload
- HTML5 `<input type="file" accept="image/*" capture="environment">` with client-side canvas downsampling (`<= 2048px`) uploading via `convex/files.ts` `generateUploadUrl`.
- Convex Node.js action running PAN redaction + vision extraction; hold items `< 95%` confidence in an interactive validation card before committing to `expenses`.

### Step 6: Live Travel Search APIs (Duffel & Beds24)
- Convex actions querying Duffel flights and Beds24/Booking lodging matched to locked dates, group size `N`, and floor-bound cap, linking out via `facie.to/go/:dealId`.

### Step 7: Price-Drop Watchers & VAPID Web Push
- Scheduled Convex cron (every 12h) detecting `>= 8%` price drops and dispatching Web Push payloads to `public/sw.js` via `web-push`.

### Step 8: Multi-Currency Live FX Engine
- Daily ECB reference rate sync; lock `fxRate` immutably on each expense at entry time and settle in the trip's base currency.

---

## Phase 3: Scale & Monetization

Detailed spec: [phase_3_scale_direct_booking.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md)

### Step 9: White-Label Checkout, Recommendation Engine & Programmatic SEO
- Duffel in-app passenger checkout for high-intent flight bookings.
- Post-trip 1-tap review capture feeding cohort recommendations for repeat groups.
- Regional payment handle matrices (EU/NA/UK) in `/api/pay/[settlementId]` and static Next.js SEO itinerary landing pages.
