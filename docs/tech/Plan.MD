# Master Implementation Plan: Facie Travel Planner (PWA)

**Product & Architecture Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Workspace Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Code Review Skill:** [SKILL.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/.agents/skills/code-review/SKILL.md)  
**Affiliate Programs Tracker:** [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md)  
**Target Platform:** Next.js 15 PWA (Vercel) + Convex Backend (`aws-eu-west-1`) + Vercel AI Gateway  
**Updated:** 2026-12-07  
**Status:** Phase 1, Stay Search Studio, EU Legal/GDPR Compliance, and Server-Side Affiliate Monetization Live in Production (`facie.name` / `facie.to`) — Active Sprint: Affiliate Network Wrappers & Phase 2

---

## 1. Current Delivery Status

```mermaid
flowchart LR
    P01["Phase 0 + Phase 1 + Affiliates/Legal\n(COMPLETED & LIVE)\nNext.js 15 PWA, Convex Production,\nStay Search Studio, Travelpayouts API,\nSchedule Slice 1, 86 Unit Tests + E2E"] --> P2["Active Sprint & Phase 2\n(NEXT)\nAwin/CJ Server Wrappers, Receipt OCR,\nDuffel Flights, Price-Drop Push, Live FX"]
    P2 --> P3["Phase 3: Scale & Monetization\nWhite-Label Checkout, Rec Engine,\nRegional Pay Matrix, SEO"]
```

### Shipped Baseline (Completed)
- **Next.js 15 PWA & Brand System:** Warm Mediterranean Tailwind v4 tokens (`src/app/globals.css`), manifest (`src/app/manifest.ts`), Network-First HTML Service Worker (`public/sw.js` `facie-pwa-v3` with `/api/*` bypass & offline fallback), and native `<dialog>` / `<details>` primitives.
- **Live Convex Production & Auth:** Deployed to `superb-chihuahua-711.convex.cloud` via Vercel `npx convex deploy --cmd 'npm run build'`. Includes `convex/schema.ts` (public `trips` vs. private `trip_participants`), Email + 6-digit OTP auth (`convex/auth.ts` via Resend), `trips.ts` (`listMyTrips`, `createRoom`, `submitOnboarding`, polls), `expenses.ts`, `messages.ts`, `files.ts`, `telemetry.ts`, `http.ts`, and `ai.ts` / `aiHelpers.ts` (anonymized Floor-Bound Co-Organizer AI action).
- **Unified Step-by-Step Conversational Agent Dialogs + Inline Verify-on-Write:** Both `/` (`OrganizerChatDialog`) and `/join/[slug]` (`InviteeChatDialog`) walk users step-by-step inside a single dialog, synchronize calendar selections & window pills, and prompt inline Email + 6-digit OTP verification right before creating a room or committing an invitee response.
- **Protected Dashboard Space & 5-Tab Trip Room:** All `/dashboard/**` routes gated by `RequireAuthGate`; live global search, notifications modal, mobile Co-Organizer sheet (`RoomRightRail` + AI chips), and RFC 5545 `.ics` export.
- **Stay Search Studio & Collaborative Shortlist:** Live LiteAPI v3.0 hotel search (`convex/staysSearch.ts`, `LITEAPI_API_KEY`), AI stay search tool, branded multi-OTA compare pills, inline URL paste, shortlist voting, and side-by-side comparison table.
- **Hybrid Affiliate Monetization (Server-Side + Consent-Gated Client):** Travelpayouts Partner Links API (`convex/travelpayouts.ts`, marker `818222`, TRS `613072`) live in Convex production **plus** consent-gated Travelpayouts Drive client script (`tpembars.com/NjEzMDcy.js?t=613072` via `NEXT_PUBLIC_TP_VERIFIED` + `<CookieConsentManager />`), direct OTA override hooks (`BOOKING_AFFILIATE_AID`, `VRBO_CAMREF`, `EXPEDIA_AFFCID`, `AGODA_CID`), and Awin (`3180044`) + CJ Affiliate applications tracked in `docs/tech/affiliate-programs-tracker.md` (Stay22 evaluated and removed in `67b67c3`).
- **EU Legal Compliance & GDPR:** Dedicated `/imprint` (Slovenian `s.p.` operator disclosure), `/terms` (FTC affiliate & non-custodial disclosures), `/privacy`, docked EU ePrivacy `<CookieConsentManager />`, and self-service GDPR data export & account deletion (with shared-trip anonymization and storage cleanup).
- **Pure Domain Logic, CI & E2E Gates:** `consensus-math.ts`, integer-cent `debt-simplification.ts`, `export-ics.ts`, `schedule-planner.ts`, `trip-reducers.ts`, `co-organizer.ts`, `convex-mapper.ts`, 86 Vitest unit tests (11 test files), Playwright E2E suite (`e2e/core-flows.spec.ts`), GitHub Actions CI (`.github/workflows/ci.yml`), and **0 ESLint errors / 0 warnings**.

---

## 2. Active & Upcoming Phases

| Stage | Focus & Remaining Deliverables | Detailed Specification |
| :--- | :--- | :--- |
| **Active Sprint (Affiliate Wrappers, Schedule & Ops)** | **Affiliate Wrappers & Telemetry (Schedule Slice 1 Shipped):** Schedule Slice 1 interactive day-by-day collaborative planner is live; configure `CONVEX_TELEMETRY_SECRET`, wire server-side Awin (`3180044`) and CJ Affiliate wrappers as approvals land, and resolve `/api/pay/[settlementId]` server-side from Convex. | [Active Step-by-Step Backlog](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) · [Affiliate Tracker](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md) |
| **Phase 2** | **Richness & Automation:** Multimodal Receipt OCR pipeline ($\ge 95\%$ accuracy gate + PAN redaction), live Duffel & Beds24 search, price-drop watcher crons + VAPID Web Push, and live ECB multi-currency FX. | [Phase 2 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md) |
| **Phase 3** | **Scale & Direct Booking:** Duffel white-label in-app checkout, post-trip cohort recommendation engine, regional payment handle matrices (EU/NA/UK), and programmatic SEO landing pages. | [Phase 3 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md) |

---

## 3. Architectural Rules of Engagement

All engineering invariants (privacy boundaries, Convex RBAC, pure domain layer, native modal/accordion patterns, and quality gates) are now enforced via always-active workspace rule files:
- [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md)
- [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md)
- [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)
