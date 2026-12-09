# Trip Room — Stays & Bookings Tab (`/dashboard/rooms/[slug]/bookings`)

**Route:** `/dashboard/rooms/[slug]/bookings` ([bookings/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/bookings/page.tsx))  
**Primary Modules:** `stay-search-drawer.tsx`, `shortlist-stay-card.tsx`, `shortlist-compare-view.tsx`, `primary-stay-card.tsx`, `extra-services-strip.tsx`, `booking-ui-tokens.ts`, `convex/staysSearch.ts`, `convex/staysSsoHelpers.ts`, `convex/bookings.ts`  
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
- **Shortlist, Voting, Compare & Confirmed Vault:** Upvote/downvote shortlist cards, member review notes, inline URL auto-detection (`detectPartnerFromUrl`), side-by-side Shortlist Compare table, confirmation modal with optional Shared Expense logging, and `<ExtraServicesStrip />` (**Simbye eSIM** + **Klook**).

---

## Planned Improvements — Stay Selection Upgrade Slices 1–5

> **Problem being solved:** Today Stay Search Studio renders 5 vertical property cards without filters, spatial context, cancellation/breakfast clarity, or quick trade-off comparison — making it feel like a stripped-down list instead of a group decision workspace.

### Slice 1 — Smart Fit & Decision Filters (Priority 1)
- **Expand Live Inventory Pool:** Increase LiteAPI hotel fetch from `limit=8` (5 returned) to `limit=25` (top 12–15 ranked after scoring) so filters always return rich, viable options.
- **Filter & Sort Strip** directly below the search form:
  - **Sort:** `Best Group Fit` *(default composite score: budget fit + rating + free cancellation)* · `Lowest Price/pp` · `Highest Rated` · `Closest to Center`
  - **Quick Toggles:** `Fits Cap` · `Free Cancel Only` · `Breakfast Included` · `8.5+ Rated`
- **Explicit Rooms Selector:** Add a `Rooms` control alongside `Guests` so 2 travelers can explicitly request `2 separate rooms` vs `1 shared room`, updating LiteAPI `/v3.0/hotels/rates` `occupancies` and Whitelabel `occupancies` deep links dynamically.
- **Decision Clarity on Every Card:**
  - **Budget Headroom Bar:** Show lodging share of the anonymized trip cap (e.g. `59% of €800/pp cap · €325/pp left for transit & food`) to prevent overspending on accommodation alone.
  - **Exact Free-Cancel Date & Meal Pills:** Surface `Free cancel until Dec 22` and `Breakfast included` directly from LiteAPI rate metadata.

### Slice 2 — Minimalist Trip Context Map (Priority 1 · Paired with Slice 1)
- **Clean Warm-Styled Map** (Carto Positron / MapLibre or Leaflet matching Facie's ivory/terracotta/teal palette — zero Google Maps API billing):
  - **Desktop:** Toggleable `List` / `Split Map` view (side-by-side cards + interactive map).
  - **Mobile:** Compact `Show Map` / `Show List` view switch.
- **4 Distinct Pin Layers:**
  1. **Hotels (`€475`, `€504` price pills):** Teal = fits group budget, Muted Stone = over cap, Terracotta = hovered/selected. Clicking a map pill highlights & scrolls to the card (and hovering/selecting a card highlights its pin).
  2. **Arrival & Departure Hubs:** Main airport / rail station anchored from the **Transport** tab (or city transit hub fallback).
  3. **City Center / Main Landmarks:** Core downtown reference point.
  4. **Planned Schedule Stops:** Key pins pulled from **Schedule** day stops so members see real proximity to their itinerary.
- **Distance & Transit Context Chips:** Compute haversine distances from LiteAPI hotel `latitude`/`longitude` (`0.4 km to center · near Andrássy út · 22 min from HUB`).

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
