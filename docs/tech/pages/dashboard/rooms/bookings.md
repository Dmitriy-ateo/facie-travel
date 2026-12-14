# Trip Room — Stays & Bookings Tab (`/dashboard/rooms/[slug]/bookings`)

**Route:** `/dashboard/rooms/[slug]/bookings` ([bookings/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/bookings/page.tsx))  
**Primary Modules:** `stay-search-drawer.tsx`, `stay-search-filters.tsx`, `stay-context-map.tsx`, `shortlist-stay-card.tsx`, `shortlist-compare-view.tsx`, `primary-stay-card.tsx`, `booking-modals.tsx`, `confirmed-reservations-view.tsx`, `room-item-action-cards.tsx`, `extra-services-strip.tsx`, `booking-ui-tokens.ts`, `src/lib/stay-decision.ts`, `convex/staysSearch.ts`, `convex/staysSsoHelpers.ts`, `convex/bookings.ts`, `convex/expenses.ts`, `convex/ai.ts`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Interactive group accommodation finder, trip-context comparison studio, collaborative shortlist, and confirmed booking vault powered by **LiteAPI v3.0 / Nuitée Connect**, **Facie Stays (`https://stays.facie.name/`)** with Single Sign-On (SSO) for **Closed User Group (CUG)** member rates, plus Booking.com / Expedia / Agoda comparison and travel extras (**Simbye eSIM**, **Klook Activities**).

## Core User Goals

1. **See only stays that genuinely fit the trip** — evaluated against the anonymized group budget cap, remaining headroom for flights/food, exact free-cancellation deadline, and room/meal configuration rather than scrolling a generic hotel list.
2. **Evaluate location in real trip context on a minimalist map** — visually compare hotels (`€X` price pills) directly alongside **arrival/departure hubs** (Transport), **city landmarks**, and **planned Schedule stops**.
3. **Compare finalists effortlessly with the group** via clear trade-off badges, side-by-side comparison, room chat voting, and inline partner URL paste.
4. **Confirm & book seamlessly** through **Facie Stays** (`https://stays.facie.name/`, auto-authenticated via Nuitée SSO with CUG member pricing) or trusted OTAs while logging confirmed expenses directly into the room Ledger.

---

## Current Production State

- **Live LiteAPI v3.0 Production Search + Facie Stays Whitelabel + SSO:**
  - `staysSearch:searchStays` fetches live production hotel rates (`LITEAPI_API_KEY` prod), checks budget fit against anonymized `floorCapPerPerson`, and routes primary **Facie Stays** links to `https://stays.facie.name/hotels/:hotelId?checkin=...&checkout=...&occupancies=<Base64>` via `/api/go/:dealId`.
  - `staysSearch:createWhitelabelSsoUrl` signs one-time Nuitée External Auth payloads (`HMAC-SHA256`), logging signed-in members onto `stays.facie.name` and forwarding cleanly to their selected hotel.
- **Shortlist, Voting, Compare & Confirmed Vault:** Upvote/downvote shortlist cards, member review notes, inline URL auto-detection (`detectPartnerFromUrl`), side-by-side Shortlist Compare table, confirmation modal with optional Shared Expense logging, clean single-row **Booked Summary Strip**, self-contained **Primary Stay** voucher card (embedded `Edit`/`Cancel` footer, honest cancellation state without false `0 Days remaining` alarms, exact per-person currency formatting), and `<ExtraServicesStrip />` (**Simbye eSIM** + **Klook**).
- **Booking/Expense Editing & Co-Organizer Item Tools (shipped in repo 2026-12-11 · deploy-gated):** Add/Update Booking form with explicit check-in/check-out **date inputs** (defaults from the trip's locked candidate window — previously absent, which let the server's +14d fallback stamp wrong dates), permission-gated **Edit**/**Cancel** on every confirmed reservation (soft cancel, two-tap confirm), inline edit/delete on Shared Ledger rows, `linkedExpenseId` cost follow-through with settlement recompute, and four `@facie` item tools (`update_booking` / `cancel_booking` / `update_expense` / `delete_expense`) rendered as **confirm-to-apply cards** in room chat (the AI proposes; the user taps Apply — never auto-mutates). RBAC: bookings = organizer ∨ proposer ∨ payer; expense edit = organizer ∨ payer ∨ tagged member; expense delete = organizer ∨ payer. Full spec: [booking-expense-editing-and-ai-tools.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/booking-expense-editing-and-ai-tools.md).

- **Stay Selection Studio (Slices 1 & 2 Shipped · 2026-12-09):**
  - **Smart Fit, Rooms & Decision Filters:** LiteAPI fetches up to 25 hotels and ranks top 15 results across `Best Fit` / `Lowest Price` / `Top Rated` / `Closest` sort modes, quick toggles (`Within group cap`, `Free cancellation`, `Breakfast included`, `8.5+ rated`), explicit `Guests` + `Rooms` controls (`1–10` rooms distributed across LiteAPI `occupancies` & Whitelabel URLs), Budget Headroom Bars, exact free-cancellation dates, Breakfast badges, and Smart Pick labels (`Best Value`, `Top Rated`, `Most Flexible`, `Closest`).
  - **Minimalist Trip Context Map (`StayContextMap`):** Leaflet map using keyless OpenStreetMap tiles by default (CARTO basemaps now require an API key; override via `NEXT_PUBLIC_MAP_TILE_URL` / `NEXT_PUBLIC_MAP_TILE_ATTRIBUTION`, see `.env.example`) paired in a toggleable `List` / `Split Map` (`Map` on mobile) view showing color-coded hotel price pills, Arrival/Departure transit hubs, city center, Schedule day stops, haversine distance to center (`km`), an optional `"Include transit hubs"` zoom toggle, and bidirectional hover/click scroll sync.

---

## Planned Improvements — Stay Selection Upgrade Slices 1–5

### Slice 1 — Smart Fit & Decision Filters (Done · 2026-12-09)
- Implemented in `src/lib/stay-decision.ts`, `src/components/dashboard/bookings/stay-search-filters.tsx`, `src/components/dashboard/bookings/stay-search-drawer.tsx`, and `convex/staysSearch.ts` (`limit=25` / top 15, sort modes, decision toggles, explicit `Rooms` selector with even adult splitting, Budget Headroom Bar, exact `Free cancel until` & `Breakfast included` pills).

### Slice 2 — Minimalist Trip Context Map (Done · 2026-12-09)
- Implemented in `src/components/dashboard/bookings/stay-context-map.tsx` and `src/lib/stay-decision.ts` using client-only Leaflet + OpenStreetMap tiles (configurable via env), HTML-escaped marker icons (`Fits cap` / `Close` / `Over cap` price pills, Hub/Center/Schedule pins), haversine distances, optional hub bounds fitting, and card-to-map hover/click scroll synchronization.

### Slice 3 — "Why Pick This" Decision Cards & Instant Quick-Compare (Priority 2)
- **Automated Smart Pick Badges:** Highlight clear standouts (`Best Value`, `Top Rated`, `Most Flexible`, `Closest to Plans`).
- **Focused Card CTA Hierarchy:** Replace 4 equal-weight outlink pills with one primary **`Book on Facie Stays`** (with SSO handoff) + **`Save`** button, plus a quiet `Compare on Booking · Expedia · Agoda` secondary row.
- **Pre-Save Quick Compare Tray:** Checkboxes (`Compare`) on up to 3 search results opening an instant matrix (Price/pp, Total, Budget % Left, Free Cancel Date, Breakfast, Rating, Distance) *before* cluttering the group Shortlist.

### Slice 4 — Group Consensus & Vibe Match (Priority 3)
- **Quiz Vibe & Constraint Matching:** Score properties against anonymized room preferences (`Matches "Spa & Relax"`, `Walkable Old Town`) and flag mismatches (`Heads-up: Adults Only` on family rooms).
- **1-Click "Drop in Chat for Vote":** Post any candidate directly into **Room Chat** as an interactive 👍/👎 card without manually saving first.

### Slice 5 — Multi-City Stay Tabs (Priority 3)
- **Corridor Destination Switcher:** Automatically turn multi-city destinations (e.g. `Bratislava · Vienna · Budapest`) into one-tap city tabs above Stay Search Studio so groups can plan leg-by-leg lodging cleanly.

---

## Guardrails

- **Closed User Group (CUG) Rate Isolation (CRITICAL):** Live LiteAPI / Nuitée CUG rates and SSO tokens MUST ONLY be fetched inside authenticated trip rooms (`assertRoomAccess`) and NEVER cached in `public/sw.js` or exposed on `/`, `/join/[slug]`, `/j/[code]`, or future SEO pages.
- **Affiliate Cookie Integrity:** Every outbound booking link (`/api/go/:dealId`) opens in native browser context without SW caching; Travelpayouts monetization skips first-party `liteapi` (`stays.facie.name`) links.
- **Price & Cancellation Honesty:** Always state that preview rates must be confirmed on partner checkout (`stays.facie.name` / OTA) prior to payment.
