# Facie Travel — Affiliate Programs & Monetization Tracker

> **Last Updated:** 2026-12-15  
> **Purpose:** Single source of truth tracking all affiliate networks, applied/approved programs, advertiser IDs, and server-side Convex integration readiness (`facie.to/go/:dealId`). Append new applications, approvals, and IDs here so code wiring stays in sync.

---

## 1. Affiliate Networks & Platforms Summary

| Network / Platform | Account / Publisher ID | Status | Integration & Notes |
| --- | --- | --- | --- |
| **Travelpayouts** | Marker `818222` · TRS `613072` | Active (Site Verified · 25 Connected) | Server-side Partner Links API wired in `convex/travelpayouts.ts` (`TRAVELPAYOUTS_API_TOKEN`, `TRAVELPAYOUTS_MARKER`, `TRAVELPAYOUTS_TRS`) **plus** client-side Drive script (`https://tpembars.com/NjEzMDcy.js?t=613072`). **25 active programs** connected across activities, flights, car rentals, airport transfers, eSIMs, storage & flight claims. Site verification is **completed**, so `tpembars.com` is strictly gated behind EU cookie consent by default (`NEXT_PUBLIC_TP_VERIFIED !== "false"`). 20 strict programs require revalidation once `facie.name` reaches 3+ months of steady traffic & content. |
| **Awin** | Publisher ID `3180044` (`Facie`) | Active (EUR SEPA · 1 Joined, 25 Pending) | Ready to wire `https://www.awin1.com/cread.php` server-side wrapper in `convex/affiliateLinks.ts` (`Simbye` active on `awinmid=107814`). Zero browser scripts needed. |
| **CJ Affiliate** | Account `Facie` · CID `8148746` · Website PID `101952823` | Active (EUR · 4 Approved) | Server-side CJ Evergreen Deep-Link wrapper wired in `convex/affiliateLinks.ts` (`CJ_WEBSITE_PID`, `CJ_AGODA_LINK_ID`, `CJ_BOOKING_LINK_ID`, `CJ_BOOKING_UK_LINK_ID`, `CJ_BOOKING_DACH_LINK_ID`) with destination/currency-aware Booking.com routing, `sid=<tripSlug>` attribution, and Travelpayouts double-wrap guard. Zero browser scripts needed. |
| **LiteAPI / Nuitee** | `LITEAPI_API_KEY` + `LITEAPI_WHITELABEL_URL` *(Convex Prod)* | Active (Production API + Whitelabel `stays.facie.name` · CUG Pending Verification) | Live hotel search and member-only Closed User Group (CUG) rates feed + hosted Nuitée Merchant-of-Record Whitelabel (`https://stays.facie.name/`). Strictly gated behind Email OTP login + room membership (`assertRoomAccess`) inside private trip rooms; never exposed on public/SEO routes. |
| **Stay22** | — | Rejected / Removed (`67b67c3`) | Cannot add bank payout details. `STAY22_AID`, Let Me Allez client script, and legal copy removed. |

---

## 2. Affiliate Programs Split by Travel Type

### 2.1 Hotels & Stays

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| Agoda UK | CJ Affiliate | `5338238` | UK / Global (GBP) | Sale 6% | **Active** | Wired (`CJ_AGODA_LINK_ID=15735402` · `anrdoezrs.net`) |
| Agoda EU | CJ Affiliate | `5338237` | EU (EUR) | Sale 5% | Pending | Needs CJ wrapper (or direct `AGODA_CID`) |
| Booking.com Central and Eastern Europe | CJ Affiliate | `5096493` | CEE (EUR) | Lead 4% | Pending | Needs CJ wrapper (or direct `BOOKING_AFFILIATE_AID`) |
| Booking.com France | CJ Affiliate | `4297313` | FR (EUR) | Lead 4% | Pending | Needs CJ wrapper |
| Booking.com Italy | CJ Affiliate | `4347401` | IT (EUR) | Lead 4% | Pending | Needs CJ wrapper |
| Booking.com DACH (DE/AT/CH) | CJ Affiliate | `4297289` | DACH (EUR/CHF) | Lead 4% | **Active** | Wired (`CJ_BOOKING_DACH_LINK_ID=15734849` · `anrdoezrs.net`; skip Cashback link `13397410`) |
| Booking.com Spain & Portugal | CJ Affiliate | `4347393` | ES/PT (EUR) | Lead 4% | **Active** | Wired (`CJ_BOOKING_LINK_ID=15734352` · `jdoqocy.com` · default fallback) |
| Booking.com United Kingdom | CJ Affiliate | `4297311` | UK (GBP) | Lead 4% | **Active** | Wired (`CJ_BOOKING_UK_LINK_ID=15734754` · `dpbolvw.net`) |
| Hotels.com | CJ Affiliate | `1702763` | Global / US (USD) | Dynamic | Pending | Needs CJ wrapper |
| Hotels.com Denmark | CJ Affiliate | `5275615` | DK (DKK) | Dynamic | Pending | Needs CJ wrapper |
| Hotels.com France | CJ Affiliate | `5275603` | FR (EUR) | Dynamic | Pending | Needs CJ wrapper |
| Hotels.com Germany, Austria & Switzerland | CJ Affiliate | `5275606` | DACH (EUR) | Dynamic | Pending | Needs CJ wrapper |
| Hotels.com Poland | CJ Affiliate | `5275623` | PL (PLN) | Dynamic | Pending | Needs CJ wrapper |
| Hotels.com Spain & Portugal | CJ Affiliate | `5275610` | ES/PT (EUR) | Dynamic | Pending | Needs CJ wrapper |
| Hotels.com UK | CJ Affiliate | `5275597` | UK (GBP) | Dynamic | Pending | Needs CJ wrapper |

### 2.2 Vacation Rentals & Apartments

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| Vrbo | CJ Affiliate | `2691607` | Global / US (USD) | Sale 2% | Pending | Needs CJ wrapper (or direct `VRBO_CAMREF`) |
| Vrbo Spain | CJ Affiliate | `4453383` | ES (EUR) | Sale 2% | Pending | Needs CJ wrapper |
| Vrbo UK | CJ Affiliate | `2691614` | UK (GBP) | Sale 2% | Pending | Needs CJ wrapper |

### 2.3 Full-Service OTAs & Vacation Packages (Stays + Flights + Bundles)

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| Expedia, Inc | CJ Affiliate | `1874913` | Global / US (USD) | Dynamic | Pending | Primary match for `expedia.com`; needs CJ wrapper (or direct `EXPEDIA_AFFCID`) |
| Expedia Germany, Austria & Switzerland | CJ Affiliate | `5289015` | DACH (EUR) | Dynamic | Pending | Needs CJ wrapper |
| Expedia Ireland | CJ Affiliate | `5288969` | IE (EUR) | Dynamic | Pending | Needs CJ wrapper |
| Expedia UK | CJ Affiliate | `5288967` | UK (GBP) | Dynamic | Pending | Needs CJ wrapper |
| Trip.com (Global) | CJ Affiliate | `4368684` | Global (USD) | Sale 1%–5.5% / \$0.50 | Pending | Needs CJ wrapper |
| Trip.com EU | Awin | `22403` | EU (EUR) | Dynamic | Applied / Pending | Needs Awin wrapper (`awinaffid=3180044`, `awinmid=22403`) |

### 2.4 Car Rentals

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| Hertz Europe | CJ Affiliate | `8097252` | EU (EUR) | Sale 3% | Pending | Needs CJ wrapper |
| Localrent.com | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| GetRentacar.com | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Economybookings.com | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| BikesBooking.com | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| QEEQ | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| AutoEurope (EU, UK) | Travelpayouts | `Marker 818222` | EU / UK | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| *DiscoverCars* *(Recommended)* | Direct / Travelpayouts / Awin | — | Global / EU | — | Not Yet Applied | Candidate for next wave |
| *Sixt* *(Recommended)* | Awin / CJ Affiliate | — | EU / Global | — | Not Yet Applied | Candidate for next wave |

### 2.5 Ground Transport (Buses, Trains & Transfers)

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| Infobus.eu | CJ Affiliate | `7944275` | EU (EUR) | Sale 5.6% | Pending | Needs CJ wrapper |
| *Trainline* *(Recommended)* | Awin | — | UK / EU | — | Not Yet Applied | Candidate for next wave |
| *Omio* *(Recommended)* | Awin / Travelpayouts | — | EU / Global | — | Not Yet Applied | Candidate for next wave |
| FlixBus & FlixTrain (24 regional programmes) | Awin | `TBD per region` | EU / UK / US / Global | Dynamic | Pending (24) | Needs Awin wrapper (`awinaffid=3180044`) |
| Welcome Pickups | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Kiwitaxi | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| GetTransfer.com | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| intui.travel | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |

<details>
<summary>Pending Awin FlixBus / FlixTrain Programmes (24 regions — MIDs to fill upon approval)</summary>

- **EU (EUR, 13):** `FlixBus & FlixTrain DE`, `Flixbus AT`, `Flixbus BE`, `Flixbus CZ`, `Flixbus EE`, `Flixbus ES`, `Flixbus FI`, `Flixbus FR`, `Flixbus HU`, `Flixbus IT`, `Flixbus NL`, `Flixbus PT`, `Flixbus SK`
- **Non-EUR Europe (6):** `Flixbus CH` (CHF), `Flixbus DK` (DKK), `Flixbus NO` (NOK), `Flixbus PL` (PLN), `Flixbus SE` (SEK), `Flixbus UK` (GBP)
- **Americas & APAC (5):** `FlixBus US` (USD), `FlixBus CL` (USD), `FlixBus BR` (BRL), `Flixbus AU` (AUD), `Flixbus India` (USD)

</details>

### 2.6 Activities, Tours & Attractions

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| *GetYourGuide* *(Recommended)* | Direct Partner Portal / Travelpayouts / Awin | — | Global | — | Not Yet Applied | Direct portal is app-friendly |
| *Viator* *(Recommended)* | Awin / CJ Affiliate / Travelpayouts | — | Global | — | Not Yet Applied | Candidate for next wave |
| Klook | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (`klook.tpk.lv/TXEhNxwt`; allowlist domain) |
| Tiqets | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Go City | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| WeGoTrip | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| KKday | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |

### 2.7 Flights & Travel Add-Ons (eSIM, Storage & Flight Compensation)

| Brand / Program | Network | Advertiser ID | Region / Currency | Commission (Observed) | Status | Convex Wiring |
| --- | --- | --- | --- | --- | --- | --- |
| Kiwi.com | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Aviasales | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Airalo | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Yesim | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Saily | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| GigSky | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Drimsim | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Radical Storage | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| AirHelp | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Compensair | Travelpayouts | `Marker 818222` | Global | Partner rate (Travelpayouts) | Active | Travelpayouts API + Drive script (allowlist domain) |
| Simbye (eSIM) | Awin | `107814` | Global (190+ countries) | Sale 15% (30d cookie) | Active | Awin link ready (`awin1.com/cread.php?awinmid=107814&awinaffid=3180044`; supports `simbye.com` deeplinks) |
| *Skyscanner* *(Recommended)* | Impact / Travelpayouts | — | Global | — | Not Yet Applied | Candidate for next wave |

---

## 3. Technical Integration Checklist (When First Approvals Land)

All server-side affiliate attribution in Facie runs through Edge `facie.to/go/:dealId` → Convex, paired with the Travelpayouts Drive client script (`tpembars.com/NjEzMDcy.js?t=613072`, verified & strictly gated behind `<CookieConsentManager />` by default via `NEXT_PUBLIC_TP_VERIFIED !== "false"`) while Awin and CJ applications are pending.

### Already Configured in Convex Production (`superb-chihuahua-711`) & Vercel
- `TRAVELPAYOUTS_API_TOKEN`, `TRAVELPAYOUTS_MARKER=818222`, `TRAVELPAYOUTS_TRS=613072` (Convex server-side Links API)
- `tpembars.com/NjEzMDcy.js?t=613072` client script in `src/app/layout.tsx` & `src/components/legal/cookie-consent-manager.tsx` (verified; defaults to strict EU opt-in consent gating unless `NEXT_PUBLIC_TP_VERIFIED="false"`)
- `LITEAPI_API_KEY`
- Optional direct OTA overrides already supported in `convex/affiliateLinks.ts`:
  - `BOOKING_AFFILIATE_AID`
  - `VRBO_CAMREF`
  - `EXPEDIA_AFFCID`
  - `AGODA_CID`

### Upcoming Wrappers to Add (`convex/affiliateLinks.ts` & `src/lib/affiliate/deeplinks.ts`)
- [x] **Travelpayouts Short Domain, Awin/Simbye & 25 Active Brand Allowlist + Extra Services Strip:**
  - Added `awin1.com`, `simbye.com`, `tpk.lv`, and the 25 active Travelpayouts brand domains to `convex/affiliateLinks.ts`, `src/lib/affiliate/deeplinks.ts`, and `convex/travelpayoutsHelpers.ts` (blocking double-wrapping on `awin1.com` and `tpk.lv`).
  - Added `src/lib/affiliate/extra-services.ts` + `<ExtraServicesStrip />` on the Bookings page routing **Simbye eSIM** (`awinmid=107814`) and **Klook** (`klook.tpk.lv/TXEhNxwt`) through `/api/go/:dealId`.
- [ ] **Awin Dynamic Deep-Link Wrapper:**
  - Add `AWIN_PUBLISHER_ID=3180044` and per-partner `awinmid` mapping (`https://www.awin1.com/cread.php?awinmid=<MID>&awinaffid=3180044&ued=<ENCODED_URL>`).
  - Add `awin1.com` to `ALLOWED_REDIRECT_SUFFIXES` / `ALLOWED_AFFILIATE_HOST_SUFFIXES`.
- [x] **CJ Affiliate Server-Side Wrapper:**
  - Website `PID` (`CJ_WEBSITE_PID=101952823`), Agoda UK (`CJ_AGODA_LINK_ID=15735402`), and regional Booking.com Evergreen Deep Links (`CJ_BOOKING_LINK_ID=15734352`, `CJ_BOOKING_UK_LINK_ID=15734754`, `CJ_BOOKING_DACH_LINK_ID=15734849`) wired in `convex/affiliateLinks.ts` & `convex/staysSearch.ts` with CJ click-domain allowlist (`anrdoezrs.net`, `dpbolvw.net`, `jdoqocy.com`, `kqzyfj.com`, `tkqlhce.com`).
- [ ] **Travelpayouts Revalidation Milestone:**
  - Re-submit / revalidate the `facie.name` project in Travelpayouts for the 20 restricted programs once the site reaches 3+ months of steady traffic (and/or public destination guides are live).

---

## 4. Sync Log

- **2026-12-07:** Initialized tracker from browser & deployment findings: synced **23 pending CJ Affiliate applications** (Agoda EU, Booking.com x5, Hotels.com x7, Vrbo x3, Expedia x4, Trip.com Global, Hertz Europe, Infobus.eu), **1 Awin application** (`Trip.com EU`, `22403` under Publisher `3180044`), active **Travelpayouts** (`818222`) & **LiteAPI** config, and removal of **Stay22** (`67b67c3`).
- **2026-12-07:** Synced **24 pending Awin FlixBus / FlixTrain regional programmes** under Publisher `3180044` (total Awin pending: 25 including `Trip.com EU`).
- **2026-12-07:** Restored the Travelpayouts client script (`https://tpembars.com/NjEzMDcy.js?t=613072`, consent-gated via `NEXT_PUBLIC_TP_VERIFIED` + `<CookieConsentManager />`) as sole active client-side affiliate script while awaiting Awin/CJ approvals.
- **2026-12-07:** Marked Travelpayouts site verification as **completed** — flipped `TP_VERIFICATION_COMPLETE` default in `src/app/layout.tsx` (`!== "false"`) so `tpembars.com` is strictly gated behind EU cookie consent by default, and recorded traffic-growth revalidation milestone for the 20 restricted Travelpayouts programs.
- **2026-12-07:** Synced all **25 active Travelpayouts programs** split by travel type (6 car rentals, 4 transfers, 5 activities including `klook.tpk.lv/TXEhNxwt`, and 10 flights/eSIM/storage/flight-claim programs) and logged the `tpk.lv` + 25-domain allowlist task.
- **2026-12-08:** Accepted **Simbye** (`awinmid=107814`, `simbye.com` eSIM for 190+ countries, 15% sale commission, 30d cookie) under Awin Publisher `3180044` — first active Awin extra-service programme.
- **2026-12-08:** Rolled out **Trip Extras & Essentials** strip (`<ExtraServicesStrip />`) in Bookings for **Simbye eSIM** (`awinmid=107814`) and **Klook** (`klook.tpk.lv/TXEhNxwt`) via `/api/go/:dealId`, and allowlisted `awin1.com`, `simbye.com`, `tpk.lv`, and all 25 active Travelpayouts brand domains across Next.js Edge and Convex.
- **2026-12-08:** Updated legal disclosures (`/terms`, `/privacy`, `/imprint`) to cover **Awin**, **Simbye**, and **Klook**, removed stale `"stay22.com"` from redirect allowlists, and added a Next.js ↔ Convex allowlist parity test.
- **2026-12-08:** Elected **Closed User Group (CUG)** rate access in Nuitee / LiteAPI onboarding (pending Nuitee verification) and codified strict CUG rate isolation across `AGENTS.md`, the code-review edge-cases checklist, user-facing legal copy (`/terms` & `/privacy` in `src/lib/legal-content.ts`), and this tracker.
- **2026-12-08:** Connected production Nuitée Whitelabel storefront (`https://stays.facie.name/`) and switched `LITEAPI_API_KEY` to production; allowlisted `stays.facie.name` across Edge & Convex redirects, wired live Stay Search Studio cards to open `https://stays.facie.name/hotels/:hotelId` as the primary **Facie Stays** booking CTA via `/api/go/:dealId`, and added `LITEAPI_WHITELABEL_URL` to `.env.example`.
- **2026-12-08:** Implemented Nuitée External Auth SSO (`createWhitelabelSsoUrl` in `convex/staysSearch.ts` + `convex/staysSsoHelpers.ts`, wired in `stay-search-drawer.tsx` and disclosed in `/privacy`) so signed-in Facie members authenticate seamlessly onto `stays.facie.name` for CUG member pricing.
- **2026-12-15:** Approved and wired **Booking.com UK** (`4297311`, Evergreen Link `15734754` on `dpbolvw.net`) and **Booking.com DACH** (`4297289`, Evergreen Link `15734849` on `anrdoezrs.net`; Cashback text link `13397410` intentionally skipped) with destination/currency-aware regional routing in `convex/affiliateLinks.ts` and `convex/staysSearch.ts`.
