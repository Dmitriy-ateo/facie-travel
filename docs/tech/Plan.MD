# Master Implementation Plan: Facie Travel Planner (PWA)

**Product & Architecture Spec:** [vacation_planner_high_level_plan_v2.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/vacation_planner_high_level_plan_v2.md)  
**Workspace Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Code Review Skill:** [SKILL.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/.agents/skills/code-review/SKILL.md)  
**Target Platform:** Next.js 15 PWA (Vercel) + Convex Backend (`aws-eu-west-1`) + Vercel AI Gateway  
**Updated:** 2026-12-02  
**Status:** Local PWA MVP, Unified Conversational Agent Flows & Convex Backend Modules Complete — Ready for Cloud Deployment & Phase 2

---

## 1. Current Delivery Status

```mermaid
flowchart LR
    P01["Phase 0 + Phase 1 Core\n(COMPLETED)\nNext.js 15 PWA, Convex Modules & Auth Guards,\nUnified Agent Dialogs, 5-Tab Room, CI & 15 Tests"] --> P1Prod["Phase 1 Cloud Deploy\n(NEXT)\nConvex EU Deploy, Auth v2,\nClient Store Swap, E2E & Vercel"]
    P1Prod --> P2["Phase 2: Richness & Automation\nReceipt OCR, Live Duffel/Beds24,\nPrice-Drop Push, Live FX"]
    P2 --> P3["Phase 3: Scale & Monetization\nWhite-Label Checkout, Rec Engine,\nRegional Pay Matrix, SEO"]
```

### Shipped Baseline (Completed)
- **Next.js 15 PWA & Brand System:** Warm Mediterranean Tailwind v4 tokens (`src/app/globals.css`), manifest (`src/app/manifest.ts`), Service Worker (`public/sw.js` with `/api/*` bypass & offline fallback), and native `<dialog>` / `<details>` primitives.
- **Convex Schema, Modules & Auth Guards:** `convex/schema.ts` (strict public `trips` vs. private `trip_participants` separation), typed `assertRoomAccess` / `assertOrganizerAccess` / `maskParticipantBudgets` (`convex/auth.ts`), room-scoped file storage guards (`convex/files.ts`), plus `convex/trips.ts`, `convex/expenses.ts`, `convex/messages.ts`, and `convex/http.ts` (`/affiliate-click` webhook).
- **Unified Step-by-Step Conversational Agent Dialogs:** Both `/` (`OrganizerChatDialog` + `src/lib/organizer-agent.ts`) and `/join/[slug]` (`InviteeChatDialog` + `src/lib/invitee-agent.ts`) expand from a compact hero into a single inline conversational dialog where every step (`where → when → who → budget → ready` and `dates → destinations → budget → vibe → complete`), interactive widget, and shareable room link / consensus card appears progressively in the same dialog area, with masked private budget bubbles and `sessionStorage` hydration safety.
- **Vercel AI Gateway Integration:** `/api/agent/setup` streams structured trip blueprints via Vercel AI Gateway when `VERCEL_AI_GATEWAY_KEY` is configured, falling back seamlessly to `src/lib/setup-presets.ts` offline.
- **Dashboard Space & 5-Tab Trip Room:** `/dashboard` (My Trips + archive export), `/dashboard/contacts`, `/dashboard/messages`, `/dashboard/settings`, and `/dashboard/rooms/[slug]` (`Overview`, `Participants`, `Transport`, `Schedule` + RFC 5545 `.ics`, `Bookings`) paired with persistent `RoomRightRail`.
- **Pure Domain Logic, CI & Quality Gates:** `consensus-math.ts`, integer-cent `debt-simplification.ts`, `export-ics.ts`, `trip-reducers.ts` (PAN redaction, explicit `/paid` command, 2-phase settlement state machine + RBAC), Edge shortlinks (`/api/go`, `/api/join`, `/api/pay`), GitHub Actions CI (`.github/workflows/ci.yml`), 15 Vitest unit tests, and **0 ESLint errors / 0 warnings**.

---

## 2. Active & Upcoming Phases

| Stage | Focus & Remaining Deliverables | Detailed Specification |
| :--- | :--- | :--- |
| **Phase 1 (Remaining)** | **Cloud Deployment & Live Client Wiring:** Run `npx convex dev --configure` (`aws-eu-west-1`), swap `src/lib/store.tsx` to live Convex React hooks, wire Convex Auth v2 (Passkeys / Email OTP), add `convex/ai.ts` Co-Organizer streaming, add Playwright E2E + minor mobile UX polish, and deploy `facie.name` / `facie.to` to Vercel. | [Active Step-by-Step Backlog](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) |
| **Phase 2** | **Richness & Automation:** Multimodal Receipt OCR pipeline ($\ge 95\%$ accuracy gate + PAN redaction), live Duffel & Beds24 search, price-drop watcher crons + VAPID Web Push, and live ECB multi-currency FX. | [Phase 2 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md) |
| **Phase 3** | **Scale & Direct Booking:** Duffel white-label in-app checkout, post-trip cohort recommendation engine, regional payment handle matrices (EU/NA/UK), and programmatic SEO landing pages. | [Phase 3 Specification](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md) |

---

## 3. Architectural Rules of Engagement

All engineering invariants (privacy boundaries, Convex RBAC, pure domain layer, native modal/accordion patterns, and quality gates) are now enforced via always-active workspace rule files:
- [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md)
- [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md)
- [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)
