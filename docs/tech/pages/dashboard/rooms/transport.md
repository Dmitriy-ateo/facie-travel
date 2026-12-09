# Trip Room — Transport Tab (`/dashboard/rooms/[slug]/transport`)

**Route:** `/dashboard/rooms/[slug]/transport` ([transport/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/transport/page.tsx))  
**Primary Modules:** `convex/trips.ts`, `convex/schema.ts` (`transport_legs`), `convex/bookings.ts` (`flight` / `vehicle`)  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Group transit planner coordinating how everyone gets to the destination and moves between cities (flights, trains, cars/minivans, transfers, tolls, and parking), acting as the canonical source of **Arrival & Departure hubs** for Schedule and the Bookings Stay Map.

## Core User Goals

1. **Coordinate arrival & departure logistics cleanly** across travelers arriving from different cities/airports.
2. **Plan multi-leg ground routes or rentals** (`fromLabel` → `toLabel`, distance, duration, parking/toll notes).
3. **Compare or book trusted transit & extras** (flights, car rentals, airport transfers) without losing track of timing.

---

## Current Production State

- Displays `transport_legs` (`fromLabel`, `toLabel`, `distanceKm`, `durationLabel`, `routeNotes`, `tollOrParkingNote`), flight/driver readiness summaries, and the unified **Shared Expenses** right rail (`RoomRightRail`).
- Schedule anchor extraction (`extractTripAnchorsForDay`) reads `flight` / `vehicle` bookings and `transportLegs`.

## Planned Improvements & Slices

1. **Interactive Arrival / Departure Hub Editor:** Let travelers record exact arrival/departure terminals, flight/train numbers, and local arrival/departure timestamps (`airport/station + coordinates`).
2. **Auto-Sync Feed to Schedule & Bookings Map (Feeds Schedule Next + Bookings Slice 2):**
   - Feed structured **Arrival & Departure hub pins** directly onto the **Bookings Trip Context Map** so members immediately see transfer times from airport/station to each hotel.
   - Auto-sync arrival/departure anchors as locked milestones on Day 1 / transit days / departure day inside **Schedule**.
3. **Live Duffel Flights & Travelpayouts Transfer Cards (Phase 2 Linkage):** Server-side flight & transfer search matched to group dates + departure cities via `/api/go/:dealId`.

## Guardrails

- **No Individual Budget Leaks:** Group transport recommendations remain anchored to group constraints, never per-person private ceilings.
- **Safe Deep Links:** All external flight/transfer/car-rental outlinks must pass `isAllowedAffiliateRedirectUrl` and route through `/api/go/:dealId`.
