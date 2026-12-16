# Trip Room — Transport Tab (`/dashboard/rooms/[slug]/transport`)

**Route:** `/dashboard/rooms/[slug]/transport` ([transport/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/transport/page.tsx))  
**Primary Modules:** `convex/bookings.ts`, `convex/trips.ts`, `convex/affiliateLinks.ts`, `convex/schema.ts`, `src/lib/transport/`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

End-to-end group transit hub coordinating **how the crew gets to the destination and back** (flights, trains, intercity buses) and **how everyone gets around locally** (car/bike rentals, airport/station transfers, taxis, and destination-specific public transit & ride-hailing apps). Acts as the canonical source of **Arrival & Departure hubs** for **Schedule** and the **Bookings Trip Context Map**.

## Core User Goals

1. **Book & track intercity tickets** — compare live flights, trains, and buses for trip dates, and log confirmed tickets (whole-group or per-traveler arrivals) with carrier, number, terminal, local times, PNR/ref, offline QR/voucher, and optional Shared Expenses split.
2. **Coordinate local mobility** — book or log a group rental car/van, airport/station transfer, or taxi, and manage route legs with distance/duration/toll/parking notes.
3. **Know local city transport immediately on arrival** — see the exact official transit app, ride-hailing/taxi apps, airport-to-center route, and pass tips for the destination city (cached offline).
4. **Stay synced across the room** — logged arrival/departure hubs automatically feed Schedule Day 1 / departure anchors and the Bookings Trip Context Map.

---

## Current Production State

- Read-only display of a single `flight` booking (`FlightLogisticsCard`), a single `vehicle` booking (`VehicleRentalCard`), and `transportLegs` (`RouteLegsMatrix`).
- No UI to add, edit, or cancel transport tickets/rentals/transfers directly from the Transport tab.
- `bookings.category` currently supports `"accommodation" | "flight" | "vehicle" | "activity" | "dining"` (no explicit `"train"`, `"bus"`, or `"transfer"` category yet).
- No partner search deep links for flights/trains/buses/car rentals/transfers on the Transport tab, despite **12+ active Travelpayouts transport partners** already connected (`Kiwi.com`, `Aviasales`, `Localrent`, `Economybookings`, `AutoEurope`, `GetRentacar`, `QEEQ`, `BikesBooking`, `Welcome Pickups`, `Kiwitaxi`, `GetTransfer`, `intui.travel`).
- `transport-sections.tsx` still has untranslated English strings.

---

## Information Architecture & UX Layout

Mirror the clean, low-friction structure that works well in **Bookings**:

1. **Compact Header & KPI Strip**
   - Title + trip dates + travelers count + primary **`+ Add Transport`** CTA (opens modal with mode selector: **Flight · Train · Bus · Car Rental · Transfer**).
   - 3-metric KPI bar: **Confirmed tickets/rentals count** · **Transit spend (`€X / pp`)** · **Arrival sync status** (e.g. `2 of 2 travelers synced`).
2. **Two Clean Sections (or Sub-Tabs: `Getting There` · `Local & Getting Around`)**
   - **Section A — Getting There & Back (Flights, Trains, Buses)**
     - **Booked Tickets List** (supports multiple bookings — e.g. different travelers arriving from different cities, or outbound train + return flight): carrier badge, route (`Origin → Destination`), departure/arrival local times, flight/train/bus number, PNR/ref, traveler tags, cost + **Sync to Shared Expenses** pill, **Offline Voucher & QR**, **Edit / Cancel** (RBAC: organizer, proposer, or payer).
     - **Find & Compare Tickets Strip** (prefilled with trip dates, origin city if known, destination, and passenger count, routed via `/api/go/:dealId`):
       - **Flights:** `Kiwi.com`, `Aviasales` *(active Travelpayouts)*
       - **Trains & Buses:** `FlixBus` / `Omio` / `Trainline` / `Infobus` *(direct search links now; auto-monetized as CJ/Awin approvals activate)*
   - **Section B — Local Transport & Getting Around**
     - **Car Rentals & Transfers**
       - Logged rental car/van or airport transfer cards (pick-up/drop-off location & time, driver(s), luggage/seats, toll/parking notes, cost split, Edit/Cancel).
       - **Book Local Mobility Strip** (routed via `/api/go/:dealId`, prefilled with destination & dates):
         - **Airport / Station Transfers:** `Welcome Pickups`, `Kiwitaxi`, `GetTransfer` *(active Travelpayouts)*
         - **Car & Bike Rentals:** `Localrent`, `Economybookings`, `AutoEurope`, `BikesBooking` *(active Travelpayouts)*
     - **Destination Local Transport Guide (Offline-Ready Card)**
       - Curated city knowledge base (top 30+ European & global cities, e.g. Budapest, Vienna, Prague, London, Paris, Rome, Barcelona, Lisbon, Berlin, Munich, Zurich, Amsterdam, Athens, Tokyo, etc.) + clean generic fallback (or `@facie` AI fill for unlisted cities):
         - **Public Transit App** (e.g. *BudapestGO*, *WienMobil*, *TfL Go*, *BVG Jelbi*) with official web/app link + ticket/pass tip (e.g. *"72h travelcard ~€15 · Airport 100E Express bus direct to Deák Ferenc tér"*).
         - **Taxi & Ride-Hailing Apps** (e.g. *Bolt*, *Uber*, *Főtaxi* — highlighting which ones actually work reliably in that city).
         - **Local Driving / Parking Advisory** (e.g. vignette requirement, ZTL/LEZ zones, airport parking tip).
     - **Multi-Leg Route Matrix** (collapsed or shown when `transportLegs.length > 0` or road-trip mode is active, with ability to add/edit legs).

---

## Implementation Slices

### Slice 1 — Core Transport CRUD + Getting There & Back (Flights, Trains, Buses) — ✅ Shipped
- **Schema & Backend (`convex/schema.ts`, `convex/bookings.ts`):**
  - Extended `bookings.category` union with `"train"`, `"bus"`, and `"transfer"` alongside `"flight"` and `"vehicle"`, plus PAN-redacted `metadata` (`originLabel`, `destinationLabel`, `carrierNumber`, `departureTimeLocal`, `arrivalTimeLocal`, `notes`) and `pnr`.
  - Reuses `bookings:saveStayOption`, `bookings:updateBooking`, and `bookings:cancelBooking` (preserving RBAC + Shared Expenses sync).
- **UI (`src/app/(dashboard)/dashboard/rooms/[slug]/transport/page.tsx`, `src/components/dashboard/transport/`):**
  - Redesigned Transport page with compact KPI strip, **`+ Add Transport`** modal (Flight / Train / Bus / Car Rental / Transfer), multi-ticket **Getting There & Back** and **Local Mobility** sections, Edit/Cancel actions, Offline QR/Voucher modal, 1-click **Log to Shared Expenses**, and 100% EN + UA localization.

### Slice 2 — Partner Deep-Link Search Strips (Flights, Trains/Buses, Car Rentals, Transfers)
- **Backend & Helpers (`convex/affiliateLinks.ts`, `src/lib/affiliate/transport-partners.ts`):**
  - Add pure deep-link builders for:
    - **Flights:** `Kiwi.com`, `Aviasales` (prefilled destination, dates, adults, currency)
    - **Car Rentals:** `Localrent`, `Economybookings`, `AutoEurope`, `BikesBooking`
    - **Airport / Station Transfers:** `Welcome Pickups`, `Kiwitaxi`, `GetTransfer`
    - **Trains & Buses:** `FlixBus` / `Omio` / `Trainline` (ready for Awin/CJ wrapping once approved)
  - Route all outbound partner clicks through `/api/go/:dealId` with Travelpayouts Links API monetization and strict `isAllowedPartnerRedirect` validation.
- **UI:** Compact, non-intrusive **"Compare & Book"** partner strips inside *Getting There* and *Local Mobility* (matching the Bookings `ExtraServicesStrip` aesthetic).

### Slice 3 — Destination Local Transport & Apps Guide (Offline-Ready)
- **Data Module (`src/lib/transport/city-transit-guide.ts`):**
  - Curated, bilingual (EN + UA) local transport guide for ~30+ popular cities (public transit app, ride-hailing/taxi apps, airport-to-center transit tip, pass/contactless tip, driving/toll note) matched automatically from `trip.locationSummary`.
  - Clean fallback card for unlisted destinations with a one-click **`Ask @facie for local transit tips`** action that posts a concise structured guide in Trip Chat.
- **UI (`CityTransitGuideCard`):** Scannable card with official app links, taxi/ride-hailing chips, airport transfer tip, and offline availability.

### Slice 4 — Cross-Tab Sync (Schedule Anchors + Bookings Map + Route Legs)
- **Schedule Sync (`src/lib/schedule-planner.ts`):**
  - Extend `extractTripAnchorsForDay` to include `train`, `bus`, and `transfer` bookings with local arrival/departure times as locked anchors on arrival/departure days.
- **Bookings Map Sync (`src/lib/stay-decision.ts` / `StayContextMap`):**
  - Feed logged arrival/departure hub names & coordinates from Transport bookings into the Bookings Trip Context Map so airport/station pins match the crew's actual tickets.
- **Route Legs Editor:**
  - Allow organizers to add/edit/remove custom ground legs (`fromLabel → toLabel`, distance, duration, toll/parking note) for road trips.

---

## Guardrails

- **No Individual Budget Leaks:** Transport search & recommendations remain anchored to group constraints (`floorCapPerPerson`), never individual `budgetMaxPrivate` values.
- **Safe Deep Links & Affiliate Integrity:** All partner search/booking outlinks must pass `isAllowedAffiliateRedirectUrl` and route through Edge `/api/go/:dealId`. Never cache `/api/*` in `public/sw.js`.
- **RBAC:** Only organizers, proposers, or payers may edit/cancel a transport booking (enforced server-side in `convex/bookings.ts`).
- **100% EN/UA Parity:** Every new UI string must be added to both `messages/en.json` and `messages/uk.json` (`tests/i18n-parity.test.ts`).
