# Trip Room — Overview Tab (`/dashboard/rooms/[slug]`)

**Route:** `/dashboard/rooms/[slug]` ([rooms/[slug]/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/page.tsx))  
**Primary Modules:** `room-overview-sections.tsx`, `room-overview-guide.ts`, [room-right-rail.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/components/dashboard/room-right-rail.tsx), `room-chat-panel.tsx`, `settlement-modal.tsx`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Primary command center inside a trip room combining group readiness, consensus snapshot (dates, destination, anonymized group cap), quick action shortcuts to sub-tabs, and the unified **Shared Expenses + `@facie` Room Chat** right rail (shared across all 5 room tabs).

## Core User Goals

1. **Understand trip readiness at a glance** (how many friends joined, locked/leading dates, destination focus, and group floor-bound budget cap).
2. **Jump straight to the active bottleneck** (invite missing friends, resolve open destination/date polls, pick stays, or plan daily schedule).
3. **Track group spending and open `Settle & splits ->`** or ask **`@facie` AI Co-Organizer** directly from the unified right rail without leaving the room.

---

## Current Production State

- `RoomRightRail` renders the exact unified **Shared Expenses** card across **all 5 tabs** (`overview`, `participants`, `transport`, `schedule`, `bookings`), displaying traveler balances, `"You"` badge, clean `"Settled"` state, and `<SettlementModal />` (`pending -> pending_confirmation -> confirmed_received`).
- Organizer/self display names auto-heal from `users.name` via `listMyTrips` and `getRoomSnapshot` (`convex/trips.ts`).
- `budgetMaxPrivate` masked server-side (`maskParticipantBudgets`) so Overview never reveals who set the floor cap.

## Planned Improvements

- **Readiness Checklist Progress Bar:** Interactive completion milestones (`Crew Aligned` → `Transport Set` → `Stay Booked` → `Day Plan Ready`) deep-linking each tab.
- **Server-Side Settlement Deep-Link Resolution (Active Ops):** Resolve `/api/pay/[settlementId]` recipients/amounts dynamically from persisted Convex settlement rows.
- **Live Multi-Currency FX Summary (Phase 2 Linkage):** Convert mixed-currency expenses transparently at locked `fxRate` inside the Shared Expenses summary.

## Guardrails

- **Non-Custodial Boundary:** Facie tracks self-reported settlement states only and redirects peer payments externally via `/api/pay/:settlementId`.
- **Floor-Bound & Penny Conservation:** All debt simplifications use integer cents (`sum(netBalance) === 0`), exclude disputed/departed splits correctly, and never leak individual `budgetMaxPrivate`.
