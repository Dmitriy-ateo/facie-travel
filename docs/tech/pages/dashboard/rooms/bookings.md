# Trip Room — Stays & Bookings Tab (`/dashboard/rooms/[slug]/bookings`)

**Route:** `/dashboard/rooms/[slug]/bookings` ([bookings/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/bookings/page.tsx))  
**Primary Modules:** `stay-search-drawer.tsx`, `stay-candidate-card.tsx`, `stay-search-filters.tsx`, `stay-context-map.tsx`, `shortlist-stay-card.tsx`, `shortlist-compare-view.tsx`, `primary-stay-card.tsx`, `booking-modals.tsx`, `confirmed-reservations-view.tsx`, `room-item-action-cards.tsx`, `extra-services-strip.tsx`, `booking-ui-tokens.ts`, `src/lib/stay-decision.ts`, `convex/staysSearch.ts`, `convex/staysSsoHelpers.ts`, `convex/bookings.ts`, `convex/expenses.ts`, `convex/ai.ts`  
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

- **3-Tab Booking Flow & UX Redesign (Shipped · 2026-12-14):**
  - **3 Explicit Stages (`Explore` · `Shortlist (N)` · `Booked (N)`):** Smart default tab per room (`Booked` when confirmed stays exist, else `Shortlist`, else `Explore`), plus a context banner on `Explore` when a Primary Stay is already booked.
  - **2-Bar Explore Header & Full-Width Map + Horizontal Cards:** Collapsed the 7 stacked search/filter bars into a compact Search Summary Bar (`Edit search` + `Paste link`) and a single Filter/Sort bar (`Sort`, `Within cap`, `Free cancel`, `Breakfast`, `8.5+`, `Show/Hide map`). Replaced the cramped 50/50 split with a full-width collapsible `StayContextMap` above full-width horizontal `StayCandidateCard`s (`Shortlist` + `Book ▾` menu with Facie CUG & OTA links, compact budget fit pill, Top 6 pagination with `Show N more stays`).
  - **Booked Vault Polish:** Secondary `+ Add Booking` button when a stay is confirmed (keeping `Offline Voucher & QR` as primary CTA), actionable `+ Add refund deadline` shortcut on the summary strip, and Shared Expenses sync status / 1-click log bar on `PrimaryStayCard`.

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
