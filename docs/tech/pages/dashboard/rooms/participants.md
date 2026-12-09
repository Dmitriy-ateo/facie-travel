# Trip Room — Participants & Consensus Tab (`/dashboard/rooms/[slug]/participants`)

**Route:** `/dashboard/rooms/[slug]/participants` ([participants/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/participants/page.tsx))  
**Primary Modules:** `participants-summary.ts`, `consensus-math.ts`, `convex/trips.ts`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Crew roster, date/destination availability heatmap, and group consensus polling hub where members see group alignment without exposing any individual member's private budget ceiling.

## Core User Goals

1. **See who has joined vs pending invite slots** and copy the invite link cleanly for missing friends.
2. **Inspect group overlap** on dates, departure hubs, travel vibes, and dietary constraints.
3. **Vote on or lock consensus polls** (dates, destinations, key group choices) so Transport, Schedule, and Bookings stay aligned automatically.

---

## Current Production State

- Anonymized roster summary via `maskParticipantBudgets` (only `budgetVisibility === "self"` exposes the viewer's own `budgetMaxPrivate`).
- Canonical `users._id` matching ensures upvotes (`voteOnPoll`), poll locking (`lockPollWinner`), and profile names work consistently across Desktop & Mobile.

## Planned Improvements

- **Cohort & Vibe Summary Strip:** Aggregate anonymous group vibes (`Spa & Relax`, `Family-friendly`, `Nightlife`, `Outdoor`) into crisp group constraint tags consumed by **Bookings Stay Selection (Slice 4)**.
- **Graceful Departure / Mid-Trip Dates UX:** Allow organizers to record a member's exact departure timestamp (`leftAt`) so subsequent expenses exclude them cleanly.

## Guardrails

- **Private Budget Isolation (CRITICAL):** `budgetMaxPrivate` MUST NEVER appear on another traveler's roster row, card badge, or consensus rationale.
- **Organizer Governance:** Only organizers may lock consensus poll winners (`assertOrganizerAccess`).
