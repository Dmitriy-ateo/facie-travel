# Travel Crew & Contacts (`/dashboard/contacts`)

**Route:** `/dashboard/contacts` ([contacts/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/contacts/page.tsx))  
**Primary Modules:** `store.tsx`, `participants-summary.ts`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Dedicated authenticated directory aggregating people the user has traveled or planned trips with across all shared rooms.

## Core User Goals

1. **Browse frequent travel companions** aggregated cleanly from active and past trip rooms.
2. **Quickly see shared trip history, departure cities, and confirmed preferences** (e.g., driver status or dietary notes shared in-room).
3. **Re-invite trusted repeat crew members** to new trips without chasing links manually.

---

## Current Production State

- Authenticated workspace route under `DashboardShell` deduplicating co-travelers across loaded `trips`.
- Strictly respects masked budgets — co-travelers' private caps never appear anywhere in Contacts.

## Planned Improvements

- **1-Click "Invite to Active Trip" Action:** Select an active trip and generate/copy or send a tailored invite link for any past co-traveler.
- **Repeat Crew Cohorts (Phase 3 Linkage):** Surface saved crew groups (`Ski Crew`, `Family`) to pre-populate new trip setups on `/`.

## Guardrails

- **Zero Cross-Room Privacy Leaks:** Only show co-travelers from trips where the signed-in user holds a valid `trip_participants` record, never exposing `budgetMaxPrivate` or non-consented personal fields.
