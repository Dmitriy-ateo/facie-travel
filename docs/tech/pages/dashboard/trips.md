# My Trips Workspace (`/dashboard`)

**Route:** `/dashboard` ([dashboard/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/page.tsx))  
**Primary Modules:** [trip-cards.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/components/dashboard/trip-cards.tsx), [trip-card-parts.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/components/dashboard/trip-card-parts.tsx), `trip-card-display.ts`, `dashboard-shell.tsx`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Authenticated main workspace listing every trip the signed-in user organizes or joined, segmented into **Active**, **Past**, and **Archived** views with live workspace search, quick invite sharing, and lifecycle controls.

## Core User Goals

1. **See all active trips identically across desktop and mobile** immediately after Email OTP login.
2. **Spot the single highest-priority next action** on each trip card (friends waiting to join, open polls, stays to shortlist, or room shortcut).
3. **Copy invite links, archive completed trips, or delete draft rooms** directly from the card menu without entering each room.
4. **Launch a new trip setup** (`+ New trip` / `Plan another trip`) in one click.

---

## Current Production State

- Gated by `RequireAuthGate` with canonical `users._id` synchronization across devices (`convex/auth.ts`, `convex/trips.ts:listMyTrips`).
- `ActiveTripCard`, `PastTripCard`, and `PlanNextTripCard` featuring `TripCardOverflowMenu` (z-index isolated cleanly above room header links), `TripNextStepSection`, and confirmed-delete inline confirmation.
- Deterministic newest-first ordering (`createdAt` descending) and client-side search across trips.

## Planned Improvements

- **Unread Activity & Poll Attention Indicators:** Highlight cards with unread room messages or unvoted polls directly on `/dashboard`.
- **Quick Currency & Date Preview Filtering:** Filter large trip lists cleanly as repeat groups accumulate multiple seasonal trips.

## Guardrails

- **Privacy & Floor Isolation:** Card budget targets show only the anonymized group `floorCapComputed` (`targetRangeMax`), never individual participants' `budgetMaxPrivate`.
- **RBAC Lifecycle Actions:** Only organizers may permanently delete/archive shared rooms in Convex (`assertOrganizerAccess`).
