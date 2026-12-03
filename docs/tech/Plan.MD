# Master Implementation Plan: Facie Travel Planner (PWA)

**Product & Architecture Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Workspace Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Code Review Skill:** [SKILL.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/.agents/skills/code-review/SKILL.md)  
**Target Platform:** Next.js 15 PWA (Vercel) + Convex Backend (`aws-eu-west-1`) + Vercel AI Gateway  
**Updated:** 2026-12-03  
**Status:** Phase 1 Complete & Live in Production (Vercel + Convex + Email OTP Auth + Co-Organizer AI) — Ready for Phase 2

---

## 1. Current Delivery Status

```mermaid
flowchart LR
    P01["Phase 0 + Phase 1 MVP\n(COMPLETED & LIVE)\nNext.js 15 PWA, Convex Production,\nEmail+OTP Auth, Live Co-Organizer AI,\n19 Unit Tests + Playwright E2E"] --> P2["Phase 2: Richness & Automation\n(NEXT)\nReceipt OCR, Live Duffel/Beds24,\nPrice-Drop Push, Live FX"]
    P2 --> P3["Phase 3: Scale & Monetization\nWhite-Label Checkout, Rec Engine,\nRegional Pay Matrix, SEO"]
```

### Shipped Baseline (Completed)
- **Next.js 15 PWA & Brand System:** Warm Mediterranean Tailwind v4 tokens (`src/app/globals.css`), manifest (`src/app/manifest.ts`), Network-First HTML Service Worker (`public/sw.js` `facie-pwa-v3` with `/api/*` bypass & offline fallback), and native `<dialog>` / `<details>` primitives.
- **Live Convex Production & Auth:** Deployed to `superb-chihuahua-711.convex.cloud` via Vercel `npx convex deploy --cmd 'npm run build'`. Includes `convex/schema.ts` (public `trips` vs. private `trip_participants`), Email + 6-digit OTP auth (`convex/auth.ts` via Resend), `trips.ts` (`listMyTrips`, `createRoom`, `submitOnboarding`, polls), `expenses.ts`, `messages.ts`, `files.ts`, `telemetry.ts`, `http.ts`, and `ai.ts` / `aiHelpers.ts` (anonymized Floor-Bound Co-Organizer AI action).
- **Unified Step-by-Step Conversational Agent Dialogs + Inline Verify-on-Write:** Both `/` (`OrganizerChatDialog`) and `/join/[slug]` (`InviteeChatDialog`) walk users step-by-step inside a single dialog, synchronize calendar selections & window pills, and prompt inline Email + 6-digit OTP verification right before creating a room or committing an invitee response.
- **Protected Dashboard Space & 5-Tab Trip Room:** All `/dashboard/**` routes gated by `RequireAuthGate`; live global search, notifications modal, mobile Co-Organizer sheet (`RoomRightRail` + AI chips), and RFC 5545 `.ics` export.
- **Pure Domain Logic, CI & E2E Gates:** `consensus-math.ts`, integer-cent `debt-simplification.ts`, `export-ics.ts`, `trip-reducers.ts`, `co-organizer.ts`, `convex-mapper.ts`, 19 Vitest unit tests, Playwright E2E suite (`e2e/core-flows.spec.ts`), GitHub Actions CI (`.github/workflows/ci.yml`), and **0 ESLint errors / 0 warnings**.

---

## 2. Active & Upcoming Phases

| Stage | Focus & Remaining Deliverables | Detailed Specification |
| :--- | :--- | :--- |
| **Phase 1 (Ops Cutover)** | **Production Env & Custom Domains:** Set `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL`, `AUTH_RESEND_KEY`, and `VERCEL_AI_GATEWAY_KEY` in Convex Dashboard; attach custom domains (`app.facie.name`, `facie.to`) in Vercel; resolve `/api/pay/[settlementId]` server-side from Convex. | [Active Step-by-Step Backlog](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) |
| **Phase 2** | **Richness & Automation:** Multimodal Receipt OCR pipeline ($\ge 95\%$ accuracy gate + PAN redaction), live Duffel & Beds24 search, price-drop watcher crons + VAPID Web Push, and live ECB multi-currency FX. | [Phase 2 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md) |
| **Phase 3** | **Scale & Direct Booking:** Duffel white-label in-app checkout, post-trip cohort recommendation engine, regional payment handle matrices (EU/NA/UK), and programmatic SEO landing pages. | [Phase 3 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md) |

---

## 3. Architectural Rules of Engagement

All engineering invariants (privacy boundaries, Convex RBAC, pure domain layer, native modal/accordion patterns, and quality gates) are now enforced via always-active workspace rule files:
- [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md)
- [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md)
- [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)
