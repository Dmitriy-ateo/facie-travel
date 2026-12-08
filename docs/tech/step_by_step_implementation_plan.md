# Active Step-by-Step Implementation Backlog

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Affiliate Tracker:** [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md)  
**Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Updated:** 2026-12-07

> Phase 0, Phase 1, core Convex production secrets, Stay Search Studio (LiteAPI v3.0), Travelpayouts server-side Partner Links API, and EU Legal/GDPR compliance (`/imprint`, `/terms`, `/privacy`, GDPR export/delete, `<CookieConsentManager />`) are shipped and live on `facie.name` / `facie.to`. This backlog tracks **remaining ops items, active affiliate network wrappers, Phase 2, and Phase 3 work**.

---

## Active Backlog: Affiliate Network Wrappers & Remaining Ops

### Step 1 (Completed): Production Secrets, Custom Domains & Travelpayouts Server-Side API
- Core Convex production env vars (`JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL`, `AUTH_RESEND_KEY`, `AUTH_EMAIL_FROM`, `VERCEL_AI_GATEWAY_KEY`, `VERCEL_AI_GATEWAY_URL`, `LITEAPI_API_KEY`, `TRAVELPAYOUTS_API_TOKEN`, `TRAVELPAYOUTS_MARKER=818222`, `TRAVELPAYOUTS_TRS=613072`) live on `superb-chihuahua-711.convex.cloud`.
- Custom domains (`facie.name` / `facie.to`) live on Vercel.

### Step 2 (Next — Remaining Ops): Telemetry Secret & Settlement Resolution
- Set `CONVEX_TELEMETRY_SECRET` in both Vercel and Convex Dashboard to authenticate Edge `/api/go/[dealId]` ↔ Convex telemetry (`/affiliate-deal` & `/affiliate-click`).
- Update `src/app/api/pay/[settlementId]/route.ts` to resolve recipient payment handle and amount server-side from Convex once settlement records are persisted in Convex.

### Step 3 (Next — Affiliate Network Wrappers): Awin & CJ Affiliate Server-Side Integration
- Track programme approvals in [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md) (25 pending Awin programmes under Publisher `3180044`, 23 pending CJ Affiliate programmes).
- Upon first approvals, add server-side Awin (`https://www.awin1.com/cread.php`) and CJ deep-link wrappers in `convex/affiliateLinks.ts` and `src/lib/affiliate/deeplinks.ts` with allowlist updates and unit tests (zero client-side tracking scripts).
- **Done (2026-12-08):** Allowlisted `awin1.com`, `simbye.com`, `tpk.lv`, and all 25 active Travelpayouts brand domains in `convex/affiliateLinks.ts`, `src/lib/affiliate/deeplinks.ts`, and `convex/travelpayoutsHelpers.ts`, and launched `<ExtraServicesStrip />` (**Simbye eSIM** + **Klook Activities**) in Bookings via `/api/go/:dealId`.

### Step 4 (Done — 2026-12-08 — Schedule Slice 1 + Vertical Timeline): Interactive Day-by-Day Collaborative Planner
- **Goal:** Transform `/dashboard/rooms/[slug]/schedule` into a true vertical journey planner — **Overview = Vertical Days Spine + Inline Ideas**, **Day Detail = Vertical Hourly Timeline (`08:00–22:00`, auto-expanding for earlier/later stops)**.
- **Core Capabilities:**
  - **Vertical Days Overview + Inline Ideas:** Chronological vertical journey spine connecting `Day 1..N` milestone nodes with full-width scannable day cards showing confirmed Stay/Transport anchors, ordered stop chips, quick `+ Stop` / `Open Day →` actions, and the inline unscheduled **Ideas** backlog (`day: 0`), paired with sticky horizontal Day Navigator pills.
  - **Vertical Hourly Day Detail (`08:00–22:00`):** Pure `buildDayHourlyTimeline()` generates contiguous hourly buckets (`min(8, earliest)..max(22, latest)`), grouping Morning (`<12:00`), Afternoon (`12:00–16:59`), and Evening (`17:00+`) bands; empty hours offer direct one-click `+ HH:00` scheduling, occupied hours render rich `<ScheduleActivityCard />` items sorted by exact minute, and untimed items live cleanly in a compact `Anytime / Flexible` tray below.
  - Auto-synced confirmed Booking check-in/out anchors inside Day Cards, honest `.ics` / PDF header actions, and per-day Google Maps multi-stop links (when ≥ 2 stops have locations).
- **RBAC Matrix (`convex/schedule.ts` & `src/lib/schedule-planner.ts`):**
  - **Organizer:** Full CRUD (add, edit any stop, move/reorder any stop, lock/unlock stops, remove any stop, edit day title/location).
  - **Member:** Can add stops, vote (`👍`) on any stop, and edit/move only their own stops (`createdByUserId === userId`); cannot remove any stop, lock/unlock stops, or edit day metadata.
- **Transport Schedule Auto-Sync (Next):** Automatically mirror confirmed arrival/departure times and intercity transit legs from the Transport tab into Day 1 / transit days / departure day as locked chronological timeline anchors.
- **Production Auth Hardening (Done — 2026-12-08):** Normalized Convex Auth user IDs (`resolveCanonicalUserId`, `normalizeUserId`, `isSameUser`, `findAllMembershipsForUser`, `findTripMembershipForUser` in `convex/auth.ts`) to canonical `users._id` instead of per-session `identity.subject` (`userId|sessionId`), with backward-compatible `by_user` prefix lookup and client ID normalization so signing in with the same email on Desktop and Mobile shares all trips identically.
- **Travelpayouts Revalidation Milestone:** Travelpayouts site verification is completed (`tpembars.com` defaults to strict EU opt-in cookie consent via `NEXT_PUBLIC_TP_VERIFIED !== "false"`). Re-submit the project for the 20 restricted Travelpayouts programs once live traffic reaches 3+ months of steady volume (and/or public SEO guides ship).

---

## Phase 2: Richness & Automation

Detailed spec: [phase_2_richness_automation.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md)

### Step 5: Multimodal Receipt OCR & Mobile Camera Upload
- HTML5 `<input type="file" accept="image/*" capture="environment">` with client-side canvas downsampling (`<= 2048px`) uploading via `convex/files.ts` `generateUploadUrl`.
- Convex Node.js action running PAN redaction + vision extraction; hold items `< 95%` confidence in an interactive validation card before committing to `expenses`.

### Step 6: Live Travel Search APIs (Duffel & Lodging Expansion)
- LiteAPI v3.0 lodging search is already live (`convex/staysSearch.ts`). Next: Convex actions querying Duffel flights and additional lodging feeds matched to locked dates, group size `N`, and floor-bound cap, linking out via `facie.to/go/:dealId`.

### Step 7: Price-Drop Watchers & VAPID Web Push
- Scheduled Convex cron (every 12h) detecting `>= 8%` price drops and dispatching Web Push payloads to `public/sw.js` via `web-push`.

### Step 8: Multi-Currency Live FX Engine
- Daily ECB reference rate sync; lock `fxRate` immutably on each expense at entry time and settle in the trip's base currency.

---

## Phase 3: Scale & Monetization

Detailed spec: [phase_3_scale_direct_booking.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_3_scale_direct_booking.md)

### Step 9: White-Label Checkout, Recommendation Engine & Programmatic SEO
- Duffel in-app passenger checkout for high-intent flight bookings.
- Post-trip 1-tap review capture feeding cohort recommendations for repeat groups.
- Regional payment handle matrices (EU/NA/UK) in `/api/pay/[settlementId]` and static Next.js SEO itinerary landing pages.
