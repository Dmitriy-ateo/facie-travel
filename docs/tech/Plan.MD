# Master Implementation Plan: Facie Travel Planner (PWA)

**Product & Architecture Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Workspace Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Code Review Skill:** [SKILL.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/.agents/skills/code-review/SKILL.md)  
**Affiliate Programs Tracker:** [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md)  
**Target Platform:** Next.js 15 PWA (Vercel) + Convex Backend (`aws-eu-west-1`) + Vercel AI Gateway  
**Updated:** 2026-12-11  
**Page & Tab Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) · `docs/tech/pages/`  
**Status:** Phase 1, Cross-Device Canonical Auth, Facie Stays Whitelabel + SSO, Schedule Vertical Timeline, EU Legal/GDPR Compliance, and Affiliate Monetization Live in Production (`facie.name` / `facie.to`) · Shipped in repo (deploy gated on `CONVEX_TELEMETRY_SECRET` rollout): Server-Side Settlement Registry, Fail-Closed Telemetry, Funnel KPI Events, Server-Resolved `facie.to/pay`, Booking/Expense Editing (RBAC) & Co-Organizer Item Tools (confirm-to-apply cards) — Active Sprint: Bookings Stay Selection Slices 1–5, Schedule/Transport Sync & Affiliate Wrappers

---

## 1. Current Delivery Status

```mermaid
flowchart LR
    P01["Phase 0 + Phase 1 + Affiliates/Legal\n(COMPLETED & LIVE)\nNext.js 15 PWA, Convex Production,\nStay Search Studio, Travelpayouts API,\nSchedule Slice 1, 119 Unit Tests + E2E"] --> P2["Active Sprint & Phase 2\n(NEXT)\nAwin/CJ Server Wrappers, Receipt OCR,\nDuffel Flights, Price-Drop Push, Live FX"]
    P2 --> P3["Phase 3: Scale & Monetization\nWhite-Label Checkout, Rec Engine,\nRegional Pay Matrix, SEO"]
```

### Shipped Baseline (Completed)
- **Next.js 15 PWA & Brand System:** Warm Mediterranean Tailwind v4 tokens (`src/app/globals.css`), manifest (`src/app/manifest.ts`), Network-First HTML Service Worker (`public/sw.js` `facie-pwa-v3` with `/api/*` bypass & offline fallback), and native `<dialog>` / `<details>` primitives.
- **Live Convex Production & Cross-Device Auth:** Deployed to `superb-chihuahua-711.convex.cloud` (`npx convex deploy --yes`). Includes `convex/schema.ts` (public `trips` vs. private `trip_participants`), Email + 6-digit OTP auth (`convex/auth.ts` via Resend) with canonical `users._id` normalization across devices, profile name propagation (`convex/users.ts`), `trips.ts` (`listMyTrips`, `createRoom`, `submitOnboarding`, polls), `expenses.ts`, `messages.ts`, `files.ts`, `telemetry.ts`, `http.ts`, and `ai.ts` / `aiHelpers.ts` (anonymized Floor-Bound Co-Organizer AI action).
- **Unified Step-by-Step Conversational Agent Dialogs + Inline Verify-on-Write:** Both `/` (`OrganizerChatDialog`) and `/join/[slug]` (`InviteeChatDialog`) walk users step-by-step inside a single dialog, synchronize calendar selections & window pills, and prompt inline Email + 6-digit OTP verification right before creating a room or committing an invitee response.
- **Protected Dashboard Space & 6-Tab Trip Room:** All `/dashboard/**` routes gated by `RequireAuthGate`; live global search, notifications modal, chat-only persistent right rail (`RoomRightRail` + `@facie` AI chips), dedicated **Expenses** tab (`/dashboard/rooms/[slug]/expenses`) + compact Overview summary card, vertical-timeline Schedule (`Overview Spine + 08:00–22:00 Hourly View`), and RFC 5545 `.ics` export.
- **Stay Search Studio, Facie Stays Whitelabel & SSO:** Live LiteAPI v3.0 production hotel search (`convex/staysSearch.ts`, `LITEAPI_API_KEY`), `https://stays.facie.name/` Whitelabel deep links with `HMAC-SHA256` Single Sign-On (`createWhitelabelSsoUrl`) for member-only CUG rates, branded multi-OTA compare pills, `<ExtraServicesStrip />` (Simbye + Klook), inline URL paste, shortlist voting, and side-by-side comparison table.
- **Hybrid Affiliate Monetization (Server-Side + Consent-Gated Client):** Travelpayouts Partner Links API (`convex/travelpayouts.ts`, marker `818222`, TRS `613072`) live in Convex production **plus** consent-gated Travelpayouts Drive client script (`tpembars.com/NjEzMDcy.js?t=613072` via `NEXT_PUBLIC_TP_VERIFIED` + `<CookieConsentManager />`), direct OTA override hooks (`BOOKING_AFFILIATE_AID`, `VRBO_CAMREF`, `EXPEDIA_AFFCID`, `AGODA_CID`), and Awin (`3180044`) + CJ Affiliate applications tracked in `docs/tech/affiliate-programs-tracker.md` (Stay22 evaluated and removed in `67b67c3`).
- **EU Legal Compliance & GDPR:** Dedicated `/imprint` (Slovenian `s.p.` operator disclosure), `/terms` (FTC affiliate & non-custodial disclosures), `/privacy`, docked EU ePrivacy `<CookieConsentManager />`, and self-service GDPR data export & account deletion (with shared-trip anonymization and storage cleanup).
- **Pure Domain Logic, CI & E2E Gates:** `consensus-math.ts`, integer-cent `debt-simplification.ts`, `export-ics.ts`, `schedule-planner.ts`, `trip-reducers.ts`, `co-organizer.ts`, `convex-mapper.ts`, `staysSsoHelpers.ts`, **119 Vitest unit tests (16 test files)**, Playwright E2E suite (`e2e/core-flows.spec.ts`), GitHub Actions CI (`.github/workflows/ci.yml`), and **0 ESLint errors** (non-failing complexity/size warnings tracked in the gate log).
- **Security & Stability Hardening (shipped in repo 2026-12-10 — deploy gated):** Server-side settlement registry (`convex/settlements.ts` + `settlements`/`user_profiles` tables) with server-enforced two-phase RBAC, fail-closed telemetry HTTP routes (503 without secret, 401 on mismatch), funnel KPI events (`convex/funnel.ts`, all six plan-§11 steps with server-side dedup), server-resolved `facie.to/pay` (`/api/pay/:slug` — client `handle`/`amount` params removed, closing the phishing vector), and shared pure penny math (`convex/settlementMath.ts`, canonical PAN redaction) — 109 unit tests across 15 files incl. the cross-runtime PAN-parity gate. **HARD deploy prerequisite:** set `CONVEX_TELEMETRY_SECRET` to the identical value in Vercel **and** the Convex Dashboard before or with the deploy, then `npx convex deploy` (3 new tables); until then `/affiliate-deal`, `/affiliate-click`, `/settlement`, and all `facie.to/pay` resolutions return 503 (fail-closed) while static `/api/go` fallbacks keep working. Spec: [settlements-pay-links-and-telemetry.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/settlements-pay-links-and-telemetry.md).
- **Booking/Expense Editing & Co-Organizer Item Tools (shipped in repo 2026-12-11 — deploy gated):** Explicit check-in/check-out date inputs on the Add/Update Booking form (defaults from the trip's locked candidate window — closing the no-dates → server +14d fallback bug), permission-gated **Edit**/**Cancel** (soft cancel, two-tap confirm) on every confirmed reservation, inline edit/delete on Shared Ledger rows, `linkedExpenseId` cost follow-through with settlement recompute, and four new `@facie` item tools (`update_booking` / `cancel_booking` / `update_expense` / `delete_expense`) that render **confirm-to-apply cards** in room chat — the AI never mutates without a tap. RBAC in client UI/reducers *and* Convex mutations (`bookings:updateBooking`/`cancelBooking`, `expenses:updateExpense`/`deleteExpense`). Rides the same `npx convex deploy` + `CONVEX_TELEMETRY_SECRET` rollout as above. Spec: [booking-expense-editing-and-ai-tools.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/booking-expense-editing-and-ai-tools.md).

---

## 2. Active & Upcoming Phases

| Stage | Focus & Remaining Deliverables | Detailed Specification |
| :--- | :--- | :--- |
| **Active Sprint (Bookings UX, Schedule/Transport Sync & Affiliates)** | **Bookings Stay Selection (Slices 1–5), Transport/Schedule Auto-Sync & Ops:** Expand Stay Search Studio with Fit/Price filters, Trip Context Map, Quick Compare, Vibe Match, and Multi-City Tabs; sync Transport hubs into Schedule & Map; configure `CONVEX_TELEMETRY_SECRET` & wire Awin (`3180044`) / CJ wrappers. | [Page Index & Backlog](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) · [Bookings Spec](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/pages/dashboard/rooms/bookings.md) · [Affiliate Tracker](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md) |
| **Phase 2** | **Richness & Automation:** Multimodal Receipt OCR pipeline ($\ge 95\%$ accuracy gate + PAN redaction), live Duffel & Beds24 search, price-drop watcher crons + VAPID Web Push, and live ECB multi-currency FX. | [Phase 2 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md) |
| **Phase 3** | **Scale & Direct Booking:** Duffel white-label in-app checkout, post-trip cohort recommendation engine, regional payment handle matrices (EU/NA/UK), and programmatic SEO landing pages. | [Phase 3 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md) |

---

## 3. Architectural Rules of Engagement

All engineering invariants (privacy boundaries, Convex RBAC, pure domain layer, native modal/accordion patterns, and quality gates) are now enforced via always-active workspace rule files:
- [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md)
- [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md)
- [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)
