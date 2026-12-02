# Dashboard Space Technical & Implementation Plan

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Step-by-Step Backlog:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)  
**Dashboard Prototype Sources:**
- **Dashboard Home (My Trips):** [docs/prototype/dashboard/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/main/main.html)
- **Room — Overview:** [docs/prototype/dashboard/room/overview.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/overview.html)
- **Room — Participants:** [docs/prototype/dashboard/room/participants/participants.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/participants/participants.html)
- **Room — Transport:** [docs/prototype/dashboard/room/transport/transport.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/transport/transport.html)
- **Room — Schedule:** [docs/prototype/dashboard/room/schedule/schedule.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/schedule/schedule.html)
- **Room — Bookings:** [docs/prototype/dashboard/room/bookings/bookings.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/bookings/bookings.html)

**Date:** 2026-12-02  
**Status:** Ready for Engineering Implementation

---

## 1. Dashboard Space Architecture & Route Map

The Dashboard Space is the authenticated operational hub reached after an organizer publishes a room from `/` or an invitee finishes onboarding on `/join/[slug]`. It splits cleanly into a **Global Workspace Level** (managing all active and past trips) and a **Trip Room Level** (a 5-tab collaborative workspace paired with a persistent right-hand **Facie AI Co-Organizer & Shared Ledger Rail**).

```mermaid
flowchart TD
    Root["/dashboard\n(My Trips Home — Active, Upcoming & Past)"] --> Room["/dashboard/rooms/[slug]\n(Trip Room Layout Shell)"]

    subgraph GlobalNav ["Left Persistent Sidebar (w-64 Desktop / Drawer Mobile)"]
        N1["/dashboard — Trips"]
        N2["/dashboard/contacts — Travel Crew & Contacts"]
        N3["/dashboard/messages — Unified Group Inbox"]
        N4["/dashboard/settings — Profile, Payment Handles & Push"]
    end

    subgraph RoomTabs ["Trip Room Sub-Navigation (Sticky Header Row 2)"]
        T1["/dashboard/rooms/[slug]\nOverview"]
        T2["/dashboard/rooms/[slug]/participants\nParticipants & Consensus"]
        T3["/dashboard/rooms/[slug]/transport\nTransport & Drive Matrix"]
        T4["/dashboard/rooms/[slug]/schedule\n7-Day Schedule & Route Map"]
        T5["/dashboard/rooms/[slug]/bookings\nBookings, Vouchers & Ledger"]
    end

    subgraph RightRail ["Persistent Right Rail (Desktop 4–5 Cols / Mobile Floating Sheet)"]
        R1["Shared Group Ledger Summary / Balances"]
        R2["Facie AI Co-Organizer & Live Group Chat Stream"]
        R3["Inline Polls, Price-Drop Alerts & Offline Sync Status"]
    end

    Room --> RoomTabs
    RoomTabs -. "always paired with" .-> RightRail
```

### App Router File Hierarchy (Next.js 15)
```text
src/app/(dashboard)/
├── layout.tsx                              # DashboardShell: Left Sidebar + Top Search/Action Bar + Mobile Bottom Nav
├── dashboard/
│   ├── page.tsx                            # My Trips Home (Active/Upcoming + Past Journeys + Filter/Segment Bar)
│   ├── contacts/page.tsx                   # Frequent travel crew & saved payment handles (Phase 2)
│   ├── messages/page.tsx                   # Cross-trip unread feed (Phase 2)
│   ├── settings/page.tsx                   # Profile, currency, Revolut/Venmo/Wise handles, Web Push toggle
│   └── rooms/[slug]/
│       ├── layout.tsx                      # RoomShell: Dual-Row Sticky Header (5 Room Tabs + AI Active Pill) + Persistent Right Co-Organizer Rail
│       ├── page.tsx                        # Tab 1: Overview (Executive Strip, Synopsis, 4 Bento Tiles, Milestones, Mini Route Map)
│       ├── participants/page.tsx           # Tab 2: Participants (Readiness Ribbon, Roster Cards, Preferences & Constraint Matrix)
│       ├── transport/page.tsx              # Tab 3: Transport (Flights, Rental Vehicle, Route & Drive Times Matrix, ZTL Field Note)
│       ├── schedule/page.tsx               # Tab 4: Schedule (Day-by-Day Expandable Flow, Voting Day Card, Offline Vector Route Map)
│       └── bookings/page.tsx               # Tab 5: Bookings (KPI Strip, Primary Stay, Flights Batch, Vehicle, Activity Vouchers & QR Stack)
```

---

## 2. Responsive Layout Shell (`DashboardShell` & `RoomShell`)

The prototypes define a desktop-first `web_dashboard` layout (`pl-64` sidebar + sticky header). Since Facie is a **mobile-first PWA**, the shell adapts cleanly across breakpoints:

| Breakpoint | Left Sidebar | Top Header | Trip Room Right Rail (Chat + Ledger) |
| :--- | :--- | :--- | :--- |
| **Desktop ($\ge 1280$px)** | Fixed `w-64` (`bg-surface-container-low`) with nav, `PWA Ready · Offline Sync` pill, and user host card. | Sticky `h-16` on `/dashboard`; expands to `h-28` inside `/rooms/[slug]` with 5 underline tabs + `Facie AI Co-organizer Active` pulse. | Visible side-by-side (`lg:col-span-5` on Overview, `xl:col-span-4` on sub-tabs), sticky `top-32`, fixed-height scrollable chat stream (`h-[650px]`–`h-[740px]`). |
| **Tablet (768–1279px)** | Collapsible icon rail / slide-over drawer triggered by menu button. | Full width; horizontal scrollable room tabs. | Stacks below main column or toggles via sticky "Co-Organizer Chat" drawer button. |
| **Mobile ($< 768$px)** | Bottom navigation bar (`Trips`, `Active Room`, `Ledger`, `Profile`) + slide-over drawer. | Compact top bar (`Search`, `+ New trip`, `Notifications`) + horizontally scrollable 5-tab strip. | Floating Action Button (`Facie AI · 1 open poll`) opening a full-height bottom sheet containing the live group chat & quick ledger card. |

---

## 3. Screen-by-Screen Blueprint & Feature Breakdown

### Screen 1: Dashboard Home — My Trips (`/dashboard`)
*Prototype:* [docs/prototype/dashboard/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/main/main.html)

- **Header & Controls:**
  - Editorial title block (`Workspace // Facie Group AI · Live Synchronized`, `My Trips`), `Filter` popover (by status, role, date), and `Create new trip` button (routes to `/` expanding prompt flow).
  - Segment filter bar (`All Trips`, `Active & Upcoming`, `Past Trips` with live counts) + inline destination/friend search input.
- **Section 1 — Active & Upcoming Cards (2-column grid):**
  - Cover photography header with status pill (`In Planning · 4/5 Onboarded` vs `Booked & Confirmed`), duration pill (`7 Days`), location, title, and confirmed date range.
  - Traveler avatar stack (pending invitees render hourglass icon) + Consensus Target / Final Total per person.
  - **Planning Mode Body:** Next Milestone alert box (`2 POIs Unverified`, voting countdown, itinerary lock progress bar, `Floor-Bound Rule: Active`) + `Open Trip Workspace →`.
  - **Booked Mode Body:** Compact booking highlight strips (Flights + Primary Stay status pills), `"All reservations synced to Facie calendar"`, countdown (`Starts in 32 days`), and `View Details & Vouchers →`.
- **Section 2 — Past Journeys (2-column horizontal split cards):**
  - `Download Tax & Split Archives` CSV/PDF export button.
  - Date tag, `Settled & Archived` badge, post-trip star rating (`4.9 / 5`), spent total/pp, traveler count, settlement confirmation (`All 14 expenses settled via Revolut split`), and `View Trip Recap & Expenses`.

---

### Screen 2: Trip Room — Overview Tab (`/dashboard/rooms/[slug]`)
*Prototype:* [docs/prototype/dashboard/room/overview.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/overview.html)

- **Executive Header Strip (`bg-surface-sandstone`):**
  - Status pills (`Confirmed & Booked`, `All Main Reservations Locked`), dates, traveler count, trip title, and 3 KPI highlight tiles: `Target Budget (≤ €1,180/pp)`, `Committed/Paid (€565/pp)`, and `Consensus (100%)`.
- **Center Column (7 cols):**
  1. **Executive Synopsis Card:** Hero destination image with location badge, synopsis summary, and synced co-host avatar row.
  2. **4-Card Vital Status Bento Grid:** Interactive summary cards linking directly to the other 4 room tabs:
     - `Participants` (`100% Synced` · 5 of 5 confirmed) $\rightarrow$ `/participants`
     - `Accommodation` (`Locked` · Villa check-in ready) $\rightarrow$ `/bookings`
     - `Transport` (`5/5 Allocated` · Flights + Minivan) $\rightarrow$ `/transport`
     - `Schedule` (`PWA Cached` · 7 of 7 days curated offline) $\rightarrow$ `/schedule`
  3. **Upcoming Milestones & Action Items:** Departure countdown, open consensus votes (`Cast Vote` button scrolling/focusing the poll in the right chat rail), and scheduled automations (`Auto-Checkin Scheduled`).
  4. **Mini Corridor Route Map Preview:** Scrollable waypoint tag strip (`Palermo → Scopello (Base) → Zingaro → ...`) + offline-synced map preview card + `Expand full map` link to `/schedule`.
- **Right Column (5 cols):**
  - **Shared Group Ledger Summary Card:** `Total Committed`, `Your Net Balance` (`€42.10 Owed to Dmitri`), and one-tap `Settle →` trigger opening the two-phase settlement flow.
  - **Facie Co-Organizer Chat Stream:** Real-time Convex `messages` subscription rendering resolved consensus cards, team messages, interactive in-chat **Active Group Decision Polls** (with vote tallies & `"Ping [Member]"` nudge), and message composer.

---

### Screen 3: Trip Room — Participants Tab (`/dashboard/rooms/[slug]/participants`)
*Prototype:* [docs/prototype/dashboard/room/participants/participants.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/participants/participants.html)

- **Header:** Breadcrumb (`Trips > Region > Trip Title`), `Expedition Roster & Consensus`, `5 / 5 Locked` pill, `Invite Guest` (copies `facie.to/join/:slug`), and `Export Roster Manifest` (PDF/CSV).
- **Center Column (8 cols):**
  1. **Group Readiness Score Ribbon (`100% Fully Aligned`):** 3-segment visual progress breakdown:
     - `Date Overlap (100%)`
     - `Destination Agreement (100%)`
     - `Floor-Bound Budget Cap (Compliant — Target €1,180 / Floor Cap €1,180)`
  2. **Confirmed Roster Cards:** Per-member card displaying avatar, role badges (`HOST`, `Primary Organizer`, `Co-Driver`, `Early Arrival Lead`), flight arrival sync (`BA 2590 LHR ➔ PMO arr 12:45`), opt-in dietary tags, deposit status (`Deposit €565 Paid`), and encrypted budget indicator *(see Privacy Guardrail in §5 below)*.
  3. **Preferences & Constraint Matrix Bento:** 3 synthesized AI insight cards:
     - `Consensus Pace` (5-segment gauge + pace rules)
     - `Dietary Aggregation` (safe tags & restaurant auto-filtering summary)
     - `Arrival Sync Window` (airport rendezvous timeline)
     - Plus the `Budget Discretion & Encryption Standard` (`Convex Secure`) callout.
- **Right Column (4 cols):** `Trip Ledger Status` card (`Collected Deposit`, `Allocated Pool`, `Remaining Buffer`, `View Shared Ledger`) + live `Facie Co-Organizer` stream with attachment upload button.

---

### Screen 4: Trip Room — Transport Tab (`/dashboard/rooms/[slug]/transport`)
*Prototype:* [docs/prototype/dashboard/room/transport/transport.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/transport/transport.html)

- **Header:** Trip title, dispatch summary, and 3 quick metric pills (`Transit Spend / pp`, `Total Distance`, `Status: 100% Ready`).
- **Center Column (8 cols):**
  1. **Flight Logistics Card:** Airline, flight ref, PNR, Outbound & Inbound path visualizers (times, airport codes, terminals, duration, non-stop line), allocated group seat chips (`12A`–`12E`), baggage allowance, total/pp financial box, and actions (`Group Voucher PDF`, `All 5 Boarding Passes`, `Add to Apple Wallet`).
  2. **Ground Vehicle & Car Rental Card:** Vehicle photo, provider/booking ref (`DiscoverCars`), Pick-up & Drop-off airport desk cards, Verified Lead Drivers & license status, insurance waiver badge, financial summary bar (`Daily Rate`, `Total`, `Per Person Share`, `Telepass Transponder`).
  3. **Transit Routes & Drive Times Matrix:** Base hub map overlay + numbered leg cards (origin $\rightarrow$ destination, highway route, drive duration, parking/toll note) + `Tollways & ZTL Restrictions` warning callout.
- **Right Column (4 cols):**
  - `Consensus Archive` card (showing the winning flight option vs rejected alternatives for decision transparency).
  - `Transit Cost Ledger` breakdown (`Flights + Minivan + Protection + Est. Fuel/Tolls = Total & Per Member Share`).
  - `Transport Stream` contextual chat.

---

### Screen 5: Trip Room — Schedule Tab (`/dashboard/rooms/[slug]/schedule`)
*Prototype:* [docs/prototype/dashboard/room/schedule/schedule.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/schedule/schedule.html)

- **Header Banner:** Destination thumbnail, `Confirmed Trip`, `Offline Cached for PWA Ready`, `7 of 7 Days Confirmed (Hours & tickets re-verified 2h ago)`, `Sync Cal` (`.ics` download), and `Export Itinerary` (printable PDF).
- **Center Column (8 cols):**
  1. **Day-by-Day Curated Flow:** `Expand All / Collapse All` control + 7 collapsible day cards:
     - Status variants: `Locked`, `Tickets held (N)`, or amber `Vote in chat for afternoon excursion` (`bg-surface-sandstone/70 border-l-4 border-warning-ochre`) with inline poll preview.
     - Each day lists timestamped activities with semantic icons, booking/deposit references, freshness verification timestamps, and a destination photo tile.
  2. **Interactive Corridor Route Map:** `Offline Vector Map Saved` pill, clickable day-numbered map pins (`Palermo · Day 1`, `Scopello Villa (Base)`, etc.), floating Route Stats HUD (`Total Drive Time`, `Total Distance`, `Fuel Stop Strategy`), and `Launch GPX Navigator` (opens Google Maps / Apple Maps / GPX export).
- **Right Column (4 cols, sticky `top-32`):**
  - **Facie Trip Stream:** Live group chat featuring interactive **Consensus Poll Cards** (radio options, vote percentage bars, voter names, AI recommendation note, organizer `Lock Winner` button), **Price Drop Alert Cards** (old vs new rate + automatic ledger adjustment), chat composer with attachment & voice triggers, and `Offline changes queued to sync` footer.
  - **Shared Itinerary Ledger Progress Bar** (`€2,410 / €3,000`, Deposit Paid vs Pending on arrival).

---

### Screen 6: Trip Room — Bookings Tab (`/dashboard/rooms/[slug]/bookings`)
*Prototype:* [docs/prototype/dashboard/room/bookings/bookings.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/dashboard/room/bookings/bookings.html)

- **Header Banner:** Consensus status, `Offline Cached for PWA Ready`, Trip Ref, `Consolidated Itinerary (.PDF)`, and `+ Add Custom Reservation` modal trigger.
- **3 Top KPI Cards:**
  1. `Total Committed Budget` (`€2,825 pooled` · `€565.00 pp`)
  2. `Core Reservations` (`100% Secured` · `5 of 5 signed off`)
  3. `Next Cancellation Deadline` (`19 Days remaining` · `Villa Scopello 100% refund · Oct 5, 2026`)
- **Center Column (8 cols):**
  1. **Primary Stay Card:** Hero photo, `Primary Stay` + `Unanimous Vote` + Ref badges, 4-column Check-in/Check-out/Total Cost/Host details grid, Group Amenities chips, Free Cancellation protection banner, and actions (`Download Voucher PDF`, `Host Check-in Guide`, `Copy GPS & Address`).
  2. **Flights Batch Card:** Outbound/Inbound segments, APIS passport verification status, `Download Receipt`, `View 5 Boarding Passes`.
  3. **Ground Rental Vehicle Card:** Pick-up/Drop-off/Features grid, lead drivers, `Rental Agreement & Insurance Voucher`.
  4. **Activity Passes & Pre-paid Vouchers Grid:** 2-column grid of activity/restaurant reservations with offline QR wallet modal (`Show QR Stack`) and `View Menu PDF`.
- **Right Column (4 cols):**
  - **Group Ledger Balance Sheet:** Member-by-member net balances (`+€1,945 to be refunded` vs `-€565 due`) + non-custodial settlement trigger (`Settle via Revolut / Venmo / Wise` $\rightarrow$ `facie.to/pay/:id` two-phase confirmation).
  - **Facie Stream** contextual chat showing automatic ledger reconciliation when reservations/deposits are logged.
  - **Offline Voucher Barcodes Status Banner** (`All 4 voucher barcodes available offline` + `Test Sync`).

---

## 4. Convex Schema Extensions for Dashboard Space

To power all 6 Dashboard views reactively and cache them offline via the PWA Service Worker, add the following tables to `convex/schema.ts` alongside `trips`, `trip_participants`, `messages`, and `expenses`:

```typescript
// Additional tables in convex/schema.ts for Dashboard Space

// Structured bookings (stays, flights, car rentals, activities, dining deposits)
bookings: defineTable({
  tripId: v.id("trips"),
  category: v.union(
    v.literal("accommodation"),
    v.literal("flight"),
    v.literal("vehicle"),
    v.literal("activity"),
    v.literal("dining")
  ),
  title: v.string(),
  provider: v.optional(v.string()),       // e.g. "British Airways", "DiscoverCars", "Booking.com"
  bookingRef: v.optional(v.string()),     // e.g. "#VS-8821", "#BA-7294"
  pnr: v.optional(v.string()),
  status: v.union(
    v.literal("proposed"),
    v.literal("locked"),
    v.literal("confirmed"),
    v.literal("cancelled")
  ),
  startAt: v.number(),
  endAt: v.optional(v.number()),
  locationLabel: v.optional(v.string()),
  gpsCoords: v.optional(v.object({ lat: v.number(), lng: v.number() })),
  totalCost: v.number(),
  currency: v.string(),
  paidByUserId: v.optional(v.string()),
  linkedExpenseId: v.optional(v.id("expenses")),
  freeCancellationUntil: v.optional(v.number()), // Drives "Next Cancellation Deadline" KPI
  affiliateDealId: v.optional(v.string()),       // Maps to facie.to/go/:dealId
  voucherFileId: v.optional(v.id("_storage")),   // Cached offline for PWA
  qrCodeData: v.optional(v.string()),            // Offline QR Stack modal
  metadata: v.optional(v.any()),                 // Category-specific: seats, segments, hostPhone, amenities, drivers
  createdAt: v.number(),
})
  .index("by_trip", ["tripId"])
  .index("by_trip_and_category", ["tripId", "category"]),

// Transit route legs for Overview mini-map, Transport matrix & Schedule map
transport_legs: defineTable({
  tripId: v.id("trips"),
  order: v.number(),
  dayNumber: v.optional(v.number()),
  fromLabel: v.string(),
  toLabel: v.string(),
  distanceKm: v.number(),
  durationMinutes: v.number(),
  routeNotes: v.optional(v.string()),     // e.g. "via Autostrada A29 dir. Trapani"
  tollOrParkingNote: v.optional(v.string()),
  waypoints: v.optional(v.array(v.object({ label: v.string(), lat: v.number(), lng: v.number() }))),
}).index("by_trip", ["tripId"]),

// Interactive in-chat consensus polls (linked to Schedule days, Transport options, or Overview milestones)
polls: defineTable({
  tripId: v.id("trips"),
  messageId: v.optional(v.id("messages")),
  linkedDayNumber: v.optional(v.number()),
  category: v.union(v.literal("activity"), v.literal("transport"), v.literal("accommodation"), v.literal("general")),
  title: v.string(),
  contextNote: v.optional(v.string()),    // e.g. weather forecast or budget headroom note (anonymized)
  aiRecommendedOptionId: v.optional(v.string()),
  options: v.array(
    v.object({
      id: v.string(),
      label: v.string(),
      priceDeltaPerPerson: v.optional(v.number()),
      voterUserIds: v.array(v.string()),
    })
  ),
  status: v.union(v.literal("open"), v.literal("locked")),
  winningOptionId: v.optional(v.string()),
  closesAt: v.optional(v.number()),
  createdAt: v.number(),
}).index("by_trip", ["tripId"]),

// Action items, open votes & automated triggers surfaced on Overview & My Trips cards
trip_milestones: defineTable({
  tripId: v.id("trips"),
  type: v.union(v.literal("open_vote"), v.literal("poi_unverified"), v.literal("checkin_reminder"), v.literal("cancellation_deadline")),
  title: v.string(),
  description: v.string(),
  dueAt: v.optional(v.number()),
  status: v.union(v.literal("pending"), v.literal("completed")),
  linkedPollId: v.optional(v.id("polls")),
  linkedBookingId: v.optional(v.id("bookings")),
}).index("by_trip", ["tripId"]),
```

---

## 5. BA Privacy & Scope Reconciliation (Prototype $\rightarrow$ Production)

Before implementing the prototype screens, engineering **must** apply these 3 critical adjustments to keep the UI strictly aligned with the BA-validated v2.2 specification:

1. **CRITICAL — Private Budget Masking on `Participants` Tab:**
   - *Prototype anomaly:* `participants.html` displays individual numeric caps (`€1,500`, `€1,200`, `€1,180`) on every member card and identifies Sofia as `"Budget Floor Benchmark"` (`"Leaves €98 remaining headroom in Sofia's cap"`).
   - *Mandatory Production Rule:* Enforce the strict v2.2 privacy contract (`Self + AI only`):
     - A member's own roster card displays: `Your Cap: €1,500 🔒 (Private)`.
     - All other members' roster cards display: `Budget: Aligned ✓ 🔒` — **never** their numeric cap and **never** a `"Budget Floor Benchmark"` badge pointing to an individual.
     - AI poll headroom messages must be anonymized: *"Within group floor constraint (€98/pp headroom remaining)"*.
2. **Non-Custodial Settlement Copy on `Bookings` Tab:**
   - Replace `"due via Splitwise"` / `"Sync with Revolut / Splitwise"` labels with Facie's native non-custodial two-phase settlement flow: `"Settle via Revolut / Venmo / Wise"` linking to `facie.to/pay/:settlementId` + `"Mark as Paid"` / `"Confirm Received"` buttons.
3. **MVP vs. Phase 2 Feature Gating inside Dashboard Views:**

| Dashboard Capability | Phase 1 (MVP) | Phase 2 (Automation) |
| :--- | :--- | :--- |
| **My Trips Home (`/dashboard`)** | Full Active/Upcoming + Past cards, segment filters, search, archive export. | Contacts & unified cross-trip Messages inbox. |
| **Persistent Co-Organizer Chat & Polls** | Full real-time Convex chat, inline Consensus Poll Cards, `Lock Winner`, `Ping` nudge, manual ledger logging. | Automated price-drop alert cards from Duffel/Beds24 crons; voice input. |
| **Participants & Constraint Matrix** | Full roster, masked private budgets, arrival sync, pace & dietary matrix, `Invite Guest` link. | Automated flight PNR sync from forwarded emails. |
| **Schedule & Route Map** | 7-day expandable accordion, POI freshness badges (`≤72h`), `.ics` Calendar Sync, printable PDF, static/Mapbox route pins cached in IndexedDB. | Offline vector tile pack download + live weather re-routing. |
| **Transport & Bookings** | Manual `+ Add Custom Reservation` modal, affiliate booking cards (`facie.to/go`), uploaded PDF vouchers & QR codes cached offline, cancellation deadline KPI. | Live Duffel/DiscoverCars search & sync, auto check-in notifications, Apple Wallet `.pkpass` pass generation. |

---

## 6. Step-by-Step Dashboard Engineering Sequence

This extends **Step 10** of [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md) into concrete, verifiable build tasks:

### Task D1: Dashboard Shell & Room Tab Navigation
- **Files:** `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/dashboard/rooms/[slug]/layout.tsx`, `src/components/dashboard/sidebar.tsx`, `src/components/dashboard/room-header-tabs.tsx`, `src/components/dashboard/mobile-bottom-nav.tsx`.
- **Scope:** Left `w-64` sidebar, global search bar, `+ New trip` CTA, `PWA Ready · Offline Sync` indicator, 5-tab room header (`Overview`, `Participants`, `Transport`, `Schedule`, `Bookings`), and mobile drawer/bottom-nav responsiveness.
- **Verification:** Navigating across all 5 tabs preserves the sidebar, header, and right-hand Co-Organizer rail without full-page remounts or chat scroll resets.

### Task D2: Persistent Right Rail — Live Co-Organizer Chat, Inline Polls & Mini Ledger
- **Files:** `src/components/dashboard/room-right-rail.tsx`, `src/components/dashboard/co-organizer-chat.tsx`, `src/components/dashboard/poll-card.tsx`, `src/components/dashboard/mini-ledger-card.tsx`, `convex/polls.ts`, `convex/messages.ts`.
- **Scope:** Real-time Convex subscription to `messages` (`scope: "room_chat"`), interactive voting inside `PollCard` (radio vote, live percentage bars, `Lock Winner` for organizer, `Ping` nudge), and context-aware `MiniLedgerCard` (`Overview` shows net balance + `Settle`, `Bookings` shows full member balance sheet, `Schedule` shows itinerary budget progress bar).
- **Verification:** Two browser sessions in the same room cast votes on a Day 4 poll $\rightarrow$ vote bars and voter names update in $<300$ms; organizer clicking `Lock Winner` updates the Day 4 Schedule card from amber pending to `Locked`.

### Task D3: Dashboard Home — My Trips (`/dashboard`)
- **Files:** `src/app/(dashboard)/dashboard/page.tsx`, `src/components/dashboard/trip-card-active.tsx`, `src/components/dashboard/trip-card-past.tsx`, `convex/trips.ts` (`listMyTrips` query).
- **Scope:** Segment tabs (`All`, `Active & Upcoming`, `Past`), instant search filter, editorial Active/Upcoming cards (with milestone progress bar or confirmed booking highlights), and Past Journeys cards with ratings & settlement summaries.
- **Verification:** Creating a new trip on `/` immediately adds it under `Active & Upcoming` on `/dashboard` via reactive Convex query.

### Task D4: Overview Tab (`/dashboard/rooms/[slug]`)
- **Files:** `src/app/(dashboard)/dashboard/rooms/[slug]/page.tsx`, `src/components/dashboard/overview/executive-strip.tsx`, `src/components/dashboard/overview/vital-bento-grid.tsx`, `src/components/dashboard/overview/milestones-card.tsx`, `src/components/dashboard/overview/mini-route-map.tsx`.
- **Scope:** Executive header strip with 3 KPI tiles, synopsis card, 4 deep-link bento tiles, upcoming milestones list (`Cast Vote` scrolls to active poll), and corridor waypoint strip + static map preview.
- **Verification:** Clicking each of the 4 bento tiles routes cleanly to its corresponding room tab; `Cast Vote` highlights the active poll in the right rail.

### Task D5: Participants & Consensus Matrix Tab (`/dashboard/rooms/[slug]/participants`)
- **Files:** `src/app/(dashboard)/dashboard/rooms/[slug]/participants/page.tsx`, `src/components/dashboard/participants/readiness-ribbon.tsx`, `src/components/dashboard/participants/roster-card.tsx`, `src/components/dashboard/participants/constraint-matrix.tsx`, `convex/participants.ts` (`getRosterWithMaskedBudgets` query).
- **Scope:** 3-segment Group Readiness Score ribbon, member roster cards with **strict server-side budget masking** (`budgetMaxPrivate` stripped for all users except `userId === auth.subject`), synthesized Preferences & Constraint Matrix (pace gauge, dietary chips, arrival sync window), and `Invite Guest` / `Export Roster Manifest` actions.
- **Verification:** Inspect network payload of `getRosterWithMaskedBudgets`: confirm `budgetMaxPrivate` is only present on the authenticated caller's own object and `undefined` for all other participants.

### Task D6: Transport & Drive Matrix Tab (`/dashboard/rooms/[slug]/transport`)
- **Files:** `src/app/(dashboard)/dashboard/rooms/[slug]/transport/page.tsx`, `src/components/dashboard/transport/flight-logistics-card.tsx`, `src/components/dashboard/transport/vehicle-rental-card.tsx`, `src/components/dashboard/transport/drive-times-matrix.tsx`, `convex/transport.ts`.
- **Scope:** Flight visualizer (outbound/inbound, seats, baggage, voucher download), ground vehicle card (pickup/dropoff, drivers, insurance waiver, financial bar), numbered route legs with drive times & ZTL/toll notes, plus `Consensus Archive` and `Transit Cost Ledger` right-rail cards.
- **Verification:** Adding a flight or vehicle booking automatically updates the `Transit Spend / pp` KPI pill and `Transit Cost Ledger` split.

### Task D7: Schedule & Offline Route Map Tab (`/dashboard/rooms/[slug]/schedule`)
- **Files:** `src/app/(dashboard)/dashboard/rooms/[slug]/schedule/page.tsx`, `src/components/dashboard/schedule/day-accordion-card.tsx`, `src/components/dashboard/schedule/corridor-route-map.tsx`, `src/lib/export-ics.ts`, `src/lib/export-pdf.ts`.
- **Scope:** 7-day collapsible itinerary cards with POI freshness timestamps (`≤72h`), amber voting day state synced with right-rail polls, `.ics` Calendar Sync generator, printable PDF export, interactive waypoint route map + GPX/Maps launch, and IndexedDB Service Worker offline caching.
- **Verification:** Enable Airplane Mode in Chrome DevTools on `/dashboard/rooms/[slug]/schedule` $\rightarrow$ reload page $\rightarrow$ all 7 days, addresses, and cached map preview render with zero errors.

### Task D8: Bookings, Offline Vouchers & Group Ledger Tab (`/dashboard/rooms/[slug]/bookings`)
- **Files:** `src/app/(dashboard)/dashboard/rooms/[slug]/bookings/page.tsx`, `src/components/dashboard/bookings/booking-kpi-strip.tsx`, `src/components/dashboard/bookings/primary-stay-card.tsx`, `src/components/dashboard/bookings/activity-vouchers-grid.tsx`, `src/components/dashboard/bookings/add-reservation-modal.tsx`, `src/components/dashboard/bookings/qr-stack-modal.tsx`, `convex/bookings.ts`.
- **Scope:** 3 KPI cards (auto-computing nearest `freeCancellationUntil` deadline), Primary Stay / Flights / Vehicle / Activity cards, `+ Add Custom Reservation` modal (auto-creating a linked `expenses` entry when paid), offline QR Stack modal, and full right-rail Group Ledger balance sheet wired to two-phase settlement (`facie.to/pay/:id`).
- **Verification:** Adding a custom €60 dining deposit in `+ Add Custom Reservation` immediately creates the voucher card, increments `Total Committed Budget`, credits the payer in the right-rail Group Ledger, and posts an AI confirmation message in the chat stream.
