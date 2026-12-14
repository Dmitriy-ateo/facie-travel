# Localization & Internationalization (`i18n`) Plan

**Status:** Shipped (Slices 1–4 live: `en` + `uk` UI, formatters, `@facie` AI, setup agent, OTP emails, and partner language links)  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## 1. Goals & Architectural Decisions

1. **Launch Languages (Phase 1):** English (`en`, default) and Ukrainian (`uk`), designed so adding future European locales (`es`, `de`, `pl`, `fr`) requires only adding a message catalog and registering the locale code.
2. **Routing Strategy (Clean URLs, Per-User Language):**
   - **Cookie + User Profile preference** (`NEXT_LOCALE` cookie + Convex `userProfiles.locale`) — **no URL subpath prefixes** (`/uk/...`).
   - All existing links remain untouched: `/`, `/join/[slug]`, `/dashboard/rooms/[slug]/*`, and Edge shortlinks on `facie.to` (`/j/*`, `/go/*`, `/pay/*`).
   - Each traveler inside the *same* trip room sees the UI, dates, and numbers in their own language without fragmenting shared room URLs.
3. **Library:** **`next-intl`** configured in cookie/request mode (`src/i18n/request.ts`, no middleware URL rewrites).
   - Native ICU MessageFormat handles Ukrainian's 3-form Slavonic pluralization (`one` / `few` / `many`, e.g., `1 день` / `2 дні` / `5 днів`) out of the box via `Intl.PluralRules`.
   - Works seamlessly across Next.js 15 App Router Server Components and Client Components (`NextIntlClientProvider`, `useTranslations`, `useFormatter`).
4. **Typography (Cyrillic Support):**
   - Update `Inter` and `Plus_Jakarta_Sans` in [src/app/layout.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/layout.tsx) from `subsets: ["latin"]` to `subsets: ["latin", "cyrillic"]` so Ukrainian text renders in the brand typeface without system-font fallback.

---

## 2. Locale Resolution & Persistence

Server-side resolution order in `src/i18n/request.ts`:
1. **`NEXT_LOCALE` cookie** (set whenever the user picks a language in the switcher or when their Convex profile syncs on login).
2. **`Accept-Language` request header** on first visit (`uk*` → `uk`, otherwise `en`).
3. **Default fallback:** `"en"`.

Persistence & cross-device sync:
- **Convex `userProfiles` (in `convex/schema.ts` & `convex/users.ts`):** Add optional `locale: v.optional(v.union(v.literal("en"), v.literal("uk")))` field and `users:updateLocale` mutation.
- **Client switch flow:** Selecting a language sets `NEXT_LOCALE=<locale>; Path=/; Max-Age=31536000; SameSite=Lax`, calls `users:updateLocale` (when signed in), and triggers `router.refresh()` so Server Components and `<html lang={locale}>` stay in sync with zero hydration mismatch.

---

## 3. Message Catalog Structure

Store typed JSON catalogs under `messages/`:
- `messages/en.json` (source of truth)
- `messages/uk.json`

Namespaces mirror the app structure (keeping keys discoverable and diffs small):
- `common` — shared actions (`Save`, `Cancel`, `Edit`, `Remove`, `Apply`, `Dismiss`, `Copy`), status badges, relative time labels.
- `nav` — sidebar, top bar, room tabs (`Overview`, `Participants`, `Transport`, `Schedule`, `Bookings`), language switcher.
- `onboarding` — `/` organizer setup dialog, `/join/[slug]` invitee 60-second alignment, `/login`.
- `dashboard` — My Trips, Settings, Contacts, empty states.
- `roomOverview` — Overview tab, consensus cards, destination voting.
- `participants` — Roster, roles, invite link sharing, private budget visibility hints.
- `transport` — Arrival/departure legs, transit hubs, flight/train cards.
- `schedule` — Vertical timeline, day cards, hourly view, ideas backlog, reschedule modal, export menu.
- `bookings` — `Explore · Shortlist · Booked` tabs, filter chips, map legend, stay cards, booked vault, vouchers, extras.
- `expenses` — Shared Expenses right rail, balances, two-phase settlement modal, dispute flags.
- `chat` — Trip Chat chrome, `@facie` quick prompts, confirmation cards.
- `legal` — Cookie consent banner and legal footer notices.

---

## 4. Phased Implementation Plan

### Slice 1 — Foundation, Fonts, Cookie & Profile Sync (Done · 2026-12-14)
- Install `next-intl` and wire `createNextIntlPlugin` in `next.config.ts`.
- Add `cyrillic` subset to `Inter` and `Plus_Jakarta_Sans` in `src/app/layout.tsx`, and wrap the tree in `NextIntlClientProvider` with dynamic `<html lang={locale}>`.
- Add `src/lib/i18n/config.ts` (`SUPPORTED_LOCALES`, `DEFAULT_LOCALE`, `resolveLocaleFromHeader`) and `src/i18n/request.ts`.
- Add `locale` to `userProfiles` in `convex/schema.ts` + `updateLocale` mutation in `convex/users.ts` + sync in `src/lib/store.tsx`.
- Add a clean **Language Switcher** (`EN / UA`, backed by BCP-47 `en` / `uk`) in `/dashboard/settings`, the dashboard sidebar/profile menu, and the public header (`/`, `/join/[slug]`, `/login`).
- Add `tests/i18n-parity.test.ts` to Vitest asserting 100% key parity and matching ICU `{placeholders}` between `messages/en.json` and `messages/uk.json`.

### Slice 2 — Public Flows, Auth & Dashboard Shell (Done · 2026-12-14)
- Localize `/` (organizer conversational onboarding & inline widgets), `/join/[slug]` (invitee alignment flow), `/login`, `/dashboard` (My Trips), `/dashboard/settings`, `/dashboard/contacts`, and `<CookieConsentManager />`.
- Centralize locale-aware date/currency formatting helpers in `src/lib/i18n/format.ts` (`Intl.DateTimeFormat`, `Intl.NumberFormat`, and `date-fns` `enUS`/`uk` locales).

### Slice 3 — Trip Room Workspace (All 5 Tabs + Right Rail) (Done · 2026-12-14)
- Localize Overview, Participants, Transport, Schedule (including Reschedule modal & `.ics` labels), Bookings (`Explore · Shortlist · Booked`, `StaySearchFilters`, `StayContextMap` legend, `StayCandidateCard`, `PrimaryStayCard`), and `RoomRightRail` (`Shared Expenses`, `SettlementModal`, `RoomChatPanel`, confirmation cards).
- Audit and replace remaining hardcoded `"en-US"` / `"en-GB"` date formatting calls while keeping all stored dates as canonical `YYYY-MM-DD` ISO strings.

### Slice 4 — `@facie` AI, Transactional Emails & Partner Deep Links (Done · 2026-12-14)
- **AI Co-Organizer (`convex/ai.ts`) & Setup Agent (`/api/agent/setup`):** Pass viewer `locale` into the system prompt with instruction to reply in the language of the user's message (defaulting to viewer `locale`), while keeping all tool call arguments (`YYYY-MM-DD`, ISO currency codes, `id`s) strictly canonical.
- **Transactional Emails (`convex/emailTemplates.ts`):** Localize OTP sign-in emails, trip invite emails, and settlement reminders based on recipient `locale` (defaulting to `en`).
- **Stays & Partner Links (`convex/staysSearch.ts`, `src/lib/affiliate/deeplinks.ts`):** Forward `language` (`en` / `uk`) to LiteAPI / OTA search URLs where supported while preserving affiliate tracking parameters and CUG isolation.
- **Legal Pages (`/imprint`, `/terms`, `/privacy`):** Retain authoritative English legal text with a clear Ukrainian summary banner (or full legal-reviewed Ukrainian copy before public launch).

---

## 5. Guardrails & Verification Checklist

- **No Breaking Links:** `facie.to/j/*`, `facie.to/go/*`, `facie.to/pay/*`, and `/join/[slug]` URLs never change; Edge middleware in `src/middleware.ts` stays focused on host routing.
- **Privacy & Money Math Invariant:** `budgetMaxPrivate` isolation, integer-cent ledger math (`convex/settlementMath.ts`), and PAN redaction (`redactCardPanStrings`) remain strictly locale-agnostic.
- **CUG Isolation:** Translated UI and partner links never expose live LiteAPI/Nuitée rates on public routes.
- **Automated Gate:** `bash .agents/skills/code-review/scripts/run-checks.sh` passes with 0 ESLint errors, 0 ESLint warnings, 0 TypeScript errors, and `tests/i18n-parity.test.ts` green.
