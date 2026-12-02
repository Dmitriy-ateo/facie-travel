# Master Implementation Plan: Facie Travel Planner (PWA)

**Product & Architecture Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Workspace Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Code Review Skill:** [SKILL.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/.agents/skills/code-review/SKILL.md)  
**Target Platform:** Next.js 15 PWA (Vercel) + Convex Backend (`aws-eu-west-1`) + Vercel AI Gateway  
**Updated:** 2026-12-02  
**Status:** Local PWA MVP & SOLID/Security Hardening Complete — Ready for Production Wiring & Phase 2

---

## 1. Current Delivery Status

```mermaid
flowchart LR
    P01["Phase 0 + Phase 1 Local PWA MVP\n(COMPLETED)\nNext.js 15 PWA, Schema, Auth Guards,\nOnboarding Flows, 5-Tab Room, Math & Tests"] --> P1Prod["Phase 1 Production Wiring\n(NEXT)\nLive Convex EU, Auth v2, AI Gateway,\nE2E & Vercel Deploy"]
    P1Prod --> P2["Phase 2: Richness & Automation\nReceipt OCR, Live Duffel/Beds24,\nPrice-Drop Push, Live FX"]
    P2 --> P3["Phase 3: Scale & Monetization\nWhite-Label Checkout, Rec Engine,\nRegional Pay Matrix, SEO"]
```

### Shipped Baseline (Completed)
- **Next.js 15 PWA & Brand System:** Warm Mediterranean Tailwind v4 tokens (`src/app/globals.css`), manifest (`src/app/manifest.ts`), Service Worker (`public/sw.js` with `/api/*` bypass & offline fallback), and native `<dialog>` / `<details>` primitives.
- **Convex Schema & Auth Guards:** `convex/schema.ts` (strict public `trips` vs. private `trip_participants` separation), typed `assertRoomAccess` / `assertOrganizerAccess` / `maskParticipantBudgets` (`convex/auth.ts`), and room-scoped file storage guards (`convex/files.ts`).
- **Expanding Conversational Onboarding:** Unified hero-to-full-height 5-turn streams on `/` and `/join/[slug]` with dynamic `CalendarWindowPicker`, `DestinationCardGrid`, private budget vault, and live refine bar.
- **Dashboard Space & 5-Tab Trip Room:** `/dashboard` (My Trips + archive export), `/dashboard/contacts`, `/dashboard/messages`, `/dashboard/settings`, and `/dashboard/rooms/[slug]` (`Overview`, `Participants`, `Transport`, `Schedule` + RFC 5545 `.ics`, `Bookings`) paired with persistent `RoomRightRail`.
- **Pure Domain Logic & Quality Gates:** `consensus-math.ts`, integer-cent `debt-simplification.ts`, `export-ics.ts`, `trip-reducers.ts` (PAN redaction, explicit `/paid` command, 2-phase settlement state machine + RBAC), Edge shortlinks (`/api/go`, `/api/join`, `/api/pay`), 12 Vitest tests, and **0 ESLint errors / 0 warnings**.

---

## 2. Active & Upcoming Phases

| Stage | Focus & Remaining Deliverables | Detailed Specification |
| :--- | :--- | :--- |
| **Phase 1 (Remaining)** | **Production Wiring & Launch:** Run `npx convex dev` (`aws-eu-west-1`), implement live Convex queries/mutations replacing localStorage seed mode, wire Convex Auth v2 (Passkeys / Email magic codes), connect live Vercel AI Gateway streaming, add Playwright E2E + CI evals, and deploy `facie.name` / `facie.to` to Vercel. | [Active Step-by-Step Backlog](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) |
| **Phase 2** | **Richness & Automation:** Multimodal Receipt OCR pipeline ($\ge 95\%$ accuracy gate + PAN redaction), live Duffel & Beds24 search, price-drop watcher crons + VAPID Web Push, and live ECB multi-currency FX. | [Phase 2 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md) |
| **Phase 3** | **Scale & Direct Booking:** Duffel white-label in-app checkout, post-trip cohort recommendation engine, regional payment handle matrices (EU/NA/UK), and programmatic SEO landing pages. | [Phase 3 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md) |

---

## 3. Architectural Rules of Engagement

All engineering invariants (privacy boundaries, Convex RBAC, pure domain layer, native modal/accordion patterns, and quality gates) are now enforced via always-active workspace rule files:
- [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md)
- [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md)
- [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)
