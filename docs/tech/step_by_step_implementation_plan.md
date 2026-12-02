# Active Step-by-Step Implementation Backlog

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Updated:** 2026-12-02

> Completed Phase 0 scaffolding, Phase 1 local PWA MVP, unified step-by-step conversational agent dialogs (`/` and `/join/[slug]`), Convex backend modules (`trips.ts`, `expenses.ts`, `messages.ts`, `http.ts`), `/api/agent/setup` Vercel AI Gateway fallback, and GitHub Actions CI have been shipped. This backlog tracks **only remaining cloud wiring, Phase 2, and Phase 3 work**.

---

## Phase 1 (Remaining): Cloud Deployment & Live Client Wiring

### Step 1: Provision Convex EU Deployment & Swap Client Store Adapter
**Goal:** Deploy the implemented Convex modules (`convex/trips.ts`, `convex/expenses.ts`, `convex/messages.ts`, `convex/files.ts`, `convex/http.ts`) to `aws-eu-west-1` and swap `src/lib/store.tsx` from `localStorage` demo persistence to live Convex React hooks.

- **Files to update:**
  - `src/lib/store.tsx` (Connect `useQuery` / `useMutation` adapters while preserving the exact `FacieStoreValue` contract)
  - `convex/auth.ts` (Switch `DataModelFromSchemaDefinition` aliases to generated `convex/_generated/server` types after `npx convex dev`)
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
- **Verification:** Anonymous user completes `/join/[slug]` (draft hydrated safely from `sessionStorage`), authenticates via magic code/passkey on final submit, and lands in `/dashboard/rooms/[slug]` with zero lost inputs.

---

### Step 3: Live Co-Organizer AI Streaming (`convex/ai.ts`)
**Goal:** Extend the live Vercel AI Gateway integration (already wired in `/api/agent/setup`) to room Co-Organizer chat replies and itinerary synthesis.

- **Files to create:**
  - `convex/ai.ts` (`"use node";` Convex action using Vercel AI SDK virtual model IDs for itinerary synthesis and Co-Organizer replies, writing results via internal mutations)
- **Verification:** First token renders in `< 800ms`; itinerary generation respects the anonymized floor-bound cap without ever injecting individual `budgetMaxPrivate` values into group-visible prompts.

---

### Step 4: Minor UX Polish, Playwright E2E & Vercel Production Deploy
**Goal:** Polish remaining mobile/header UX items, add Playwright E2E coverage to `.github/workflows/ci.yml`, and deploy `facie.name` and `facie.to`.

- **Tasks:**
  1. Wire global header search/notifications (`dashboard-shell.tsx`, `rooms/[slug]/layout.tsx`) and mobile `"Cast Vote"` trigger to open the Co-Organizer sheet on `< xl` viewports.
  2. Add Playwright E2E specs (organizer dialog → room link → invitee alignment → dashboard consensus) to `.github/workflows/ci.yml`.
  3. Configure custom domains (`app.facie.name` + `facie.to`) in Vercel and verify real-device iOS/Android PWA install & offline mode.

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
