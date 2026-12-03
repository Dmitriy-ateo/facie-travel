# Active Step-by-Step Implementation Backlog

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Engineering Rules:** [AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/AGENTS.md) · [convex/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/convex/AGENTS.md) · [src/AGENTS.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/AGENTS.md)  
**Updated:** 2026-12-03

> Phase 0 and Phase 1 engineering (Next.js 15 PWA, unified conversational agent dialogs, live Convex production deployment, `store.tsx` Convex sync, mandatory Email + 6-digit OTP Auth with inline verify-on-write, live Co-Organizer AI action, global search/notifications, Playwright E2E, and CI) are shipped and live on `facie-travel.vercel.app`. This backlog tracks **only remaining ops cutover, Phase 2, and Phase 3 work**.

---

## Phase 1 (Ops Cutover): Production Secrets & Custom Domains

### Step 1: Production Env Vars & Custom Domain Cutover
- Set `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL` (`https://facie-travel.vercel.app`), `AUTH_RESEND_KEY`, `AUTH_EMAIL_FROM`, and `VERCEL_AI_GATEWAY_KEY` in the Convex Production Dashboard (`superb-chihuahua-711.convex.cloud`).
- Attach custom domains (`app.facie.name` + `facie.to`) in Vercel and verify real-device iOS/Android PWA install & offline mode.
- Update `src/app/api/pay/[settlementId]/route.ts` to resolve recipient payment handle and amount server-side from Convex once settlement records are persisted in Convex.

---

## Phase 2: Richness & Automation

Detailed spec: [phase_2_richness_automation.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/phase_2_richness_automation.md)

### Step 5: Multimodal Receipt OCR & Mobile Camera Upload
- HTML5 `<input type="file" accept="image/*" capture="environment">` with client-side canvas downsampling (`<= 2048px`) uploading via `convex/files.ts` `generateUploadUrl`.
- Convex Node.js action running PAN redaction + vision extraction; hold items `< 95%` confidence in an interactive validation card before committing to `expenses`.

### Step 6: Live Travel Search APIs (Duffel & Beds24)
- Convex actions querying Duffel flights and Beds24/Booking lodging matched to locked dates, group size `N`, and floor-bound cap, linking out via `facie.to/go/:dealId`.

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
