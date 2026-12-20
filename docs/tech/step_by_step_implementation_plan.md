# Facie Travel — Implementation Index & App Page Map

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Product Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Affiliate Tracker:** [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md)  
**Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Updated:** 2026-12-11

> This file is the **high-level implementation index** mirroring Facie Travel's exact Next.js App Router hierarchy. Open each linked page/tab doc for full user goals, current behavior, planned implementation slices, and privacy/security guardrails.

---

## 1. App Structure & Page Documentation Map

### Public & Legal Routes (`src/app/`)

| Route | Core User Goal | Detailed Page Spec |
| :--- | :--- | :--- |
| `/` | Describe trip, lock dates/destinations/floor budget, OTP verify, and copy invite link in 60s. | [home.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/home.md) |
| `/join/[slug]` · `/j/[code]` | Join via short invite, submit private constraints + OTP verify cleanly, enter trip room. | [join.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/join.md) |
| `/privacy` · `/terms` · `/imprint` | Review Slovenian operator details, non-custodial terms, affiliate disclosures, CUG rules & GDPR info. | [legal.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/legal.md) |

### Authenticated Workspace (`src/app/(dashboard)/dashboard/`)

| Route | Core User Goal | Detailed Page Spec |
| :--- | :--- | :--- |
| `/dashboard` | Browse Active/Past/Archived trips across desktop & mobile, share invites, or launch new trip. | [dashboard/trips.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/trips.md) |
| `/dashboard/contacts` | View repeat travel companions and invite trusted crew members to new trips. | [dashboard/contacts.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/contacts.md) |
| `/dashboard/messages` | Scan recent messages across all trip rooms and reply or invoke `@facie`. | [dashboard/messages.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/messages.md) |
| `/dashboard/settings` | Set real display name (synced across all rooms), payout handle, currency, and GDPR Export/Delete. | [dashboard/settings.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/settings.md) |

### Authenticated Trip Room Tabs (`src/app/(dashboard)/dashboard/rooms/[slug]/`)

| Tab / Route | Core User Goal | Detailed Tab Spec |
| :--- | :--- | :--- |
| **Overview** (`/rooms/[slug]`) | Check group readiness, resolve next actions, preview **Shared Expenses**, and chat with `@facie`. | [rooms/overview.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/overview.md) |
| **Participants** (`/participants`) | Track joined crew vs pending slots, view availability/vibes, and vote/lock consensus polls. | [rooms/participants.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/participants.md) |
| **Transport** (`/transport`) | Coordinate arrival/departure hubs, transit legs, and feed anchors to Schedule & Bookings Map. | [rooms/transport.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/transport.md) |
| **Schedule** (`/schedule`) | Plan day-by-day on a vertical Days Spine + Hourly Timeline (`08:00–22:00`), export `.ics`/Maps. | [rooms/schedule.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/schedule.md) |
| **Bookings** (`/bookings`) | Filter fit-scored stays on a trip context map, compare finalists, book **Facie Stays** (SSO + CUG). | [rooms/bookings.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/bookings.md) |
| **Expenses** (`/expenses`) | Full non-custodial ledger, balances by traveler, two-phase settlements, add expense modal, and chronological expense log. | [rooms/expenses.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/expenses.md) |

---

## 2. High-Level Implementation Roadmap

### Completed Baseline (Live on `facie.name` / `facie.to`)
- **Platform, Auth & Cross-Device Sync:** Next.js 15 PWA + Convex `aws-eu-west-1` + Email OTP; canonical `users._id` normalization (`convex/auth.ts`) so desktop and mobile logins share identical trips, plus Settings name propagation across rooms (`convex/users.ts`, `convex/trips.ts`).
- **Stays Whitelabel, CUG & SSO:** Production `LITEAPI_API_KEY` + Nuitée Whitelabel (`https://stays.facie.name/`) with `createWhitelabelSsoUrl` External Auth magic-login handoff, CUG rate isolation (`AGENTS.md`), and `<ExtraServicesStrip />` (**Simbye** eSIM + **Klook**).
- **Schedule Vertical Timeline (Slice 1) & Dedicated Expenses Tab:** Vertical Overview Spine + Hourly Day Detail (`08:00–22:00`) on Schedule; dedicated 6th **Expenses** tab (`/expenses`) + compact Overview summary card, leaving the persistent right rail (`RoomRightRail`) strictly for **Trip Chat & `@facie`**.
- **EU Legal & GDPR:** `/imprint`, `/terms`, `/privacy` (covering affiliate networks, CUG, and SSO), `<CookieConsentManager />`, GDPR JSON Export & Account Deletion, and 119 unit tests (16 test files).

### Active Sprint (Next)
1. **Bookings — Stay Selection Upgrade (Slices 1–5)** → Full spec in [bookings.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/bookings.md#L33-L73)
   - *Slice 1:* Expand LiteAPI pool (`limit=25`), add Fit/Price/Rating/Center sorting + Free-Cancel/Breakfast/Cap toggles, explicit Rooms selector, Budget Headroom bar.
   - *Slice 2:* Interactive **Minimalist Trip Context Map** showing Hotel price pills alongside Arrival/Departure hubs (from Transport), City Center, and Planned Schedule stops.
   - *Slice 3:* Auto-computed Smart Pick badges, clean primary CTA hierarchy, and instant pre-save 2–3 hotel Quick Compare tray.
   - *Slice 4:* Group Vibe & constraint match badges (including Adults-Only/family alerts) + 1-click Chat Vote share.
   - *Slice 5:* Multi-city destination stay tabs (`Bratislava · Vienna · Budapest`).
   - **Booking/Expense Editing + Co-Organizer Item Tools — DONE (shipped in repo 2026-12-11, [spec](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/booking-expense-editing-and-ai-tools.md)):** check-in/check-out date inputs on the Add/Update Booking form (defaults from the locked candidate window — fixes the no-dates → wrong-date bug), permission-gated Edit/Cancel (soft cancel, two-tap) on confirmed reservations, inline ledger edit/delete, `linkedExpenseId` cost follow-through with settlement recompute, and four `@facie` item tools rendered as confirm-to-apply cards (the AI never mutates without a tap; deploy-gated on the same secret rollout). *Follow-up:* schedule-stop & transport-leg AI tools using the same confirmation-card pattern.
2. **Transport Hubs & Schedule Auto-Sync — DONE (Slices 1–4 shipped in repo 2026-12-16):** multi-mode intercity & local transport CRUD, Travelpayouts partner strips, offline EN/UA local transit guide, Schedule arrival/return transport anchors, Bookings Trip Context Map hub sync, and organizer Route Legs editor (`convex/transportLegs.ts`). See [transport.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/transport.md) & [schedule.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/schedule.md#L30-L35).
   - Interactive arrival/departure hub coordinates feeding both Bookings Map pins and locked Day 1/transit/departure anchors on Schedule.
3. **Ops & Affiliate Network Wrappers** → Tracker in [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md)
   - **DONE (shipped in repo 2026-12-10, [spec](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/settlements-pay-links-and-telemetry.md)):** fail-closed `CONVEX_TELEMETRY_SECRET` auth on all custom Convex HTTP routes (503 without secret, 401 on mismatch); server-side `/api/pay/:slug` resolution from the `settlements` registry (client `handle`/`amount` params no longer read — phishing vector closed); funnel KPI events on all six plan-§11 steps. ⚠️ **Deploy-gated:** set the identical secret in Vercel **and** the Convex Dashboard before or with the deploy + `npx convex deploy` (3 new tables) — until then dynamic deal lookup, click telemetry, and `facie.to/pay` return 503 (static `/api/go` fallbacks still work).
   - Remaining: wire server-side Awin (`3180044`) / CJ Affiliate deep-link wrappers on partner approval, and complete Travelpayouts traffic-growth revalidation.
4. **Localization (`en` + `uk`)** → Full spec in [localization.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/localization.md)
   - Cookie (`NEXT_LOCALE`) + Convex `userProfiles.locale` via `next-intl` (no URL prefix changes), Cyrillic font subsets (`Inter` + `Plus Jakarta Sans`), ICU pluralization, and 4 phased slices covering UI chrome, dates/currency, `@facie` AI, Resend emails, and partner links.

### Phase 2 — Richness & Automation
Detailed spec: [phase_2_richness_automation.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md)
- **Step 5:** Multimodal Receipt OCR + Mobile Camera Upload (`< 95%` review gate + PAN redaction).
- **Step 6:** Live Duffel Flights & Additional Lodging Feed expansion.
- **Step 7:** Price-Drop Watcher Crons (`>= 8%` drops) + VAPID Web Push notifications.
- **Step 8:** Daily ECB Multi-Currency Live FX Engine with immutable per-expense `fxRate`.

### Phase 3 — Scale & Direct Booking
Detailed spec: [phase_3_scale_direct_booking.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md)
- **Step 9:** Duffel in-app checkout, post-trip cohort recommendations ([contacts.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/contacts.md)), regional payment handle matrix ([settings.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/settings.md)), and public SEO guides (strictly excluding CUG hotel rates).
