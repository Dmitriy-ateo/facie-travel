# Profile, Preferences & GDPR Controls (`/dashboard/settings`)

**Route:** `/dashboard/settings` ([settings/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/settings/page.tsx))  
**Primary Modules:** `convex/users.ts`, `convex/gdprHelpers.ts`, `store.tsx`, `auth-state.tsx`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

User account, currency/payment handle preferences, and GDPR Art. 17 / Art. 20 self-service privacy center.

## Core User Goals

1. **Set a real display name once** and immediately have it reflected across every active/past trip room, ledger balance, and Nuitée SSO session instead of seeing `"Your friend"`.
2. **Save preferred settlement payment handle and default currency** (Revolut/Wise/Venmo/PayPal tag) for fast non-custodial debt settlement.
3. **Export all personal trip data** as structured JSON (`exportMyData`) or **permanently erase the account** (`deleteMyAccount`, deleting solo rooms and anonymizing shared trips without breaking group math).

---

## Current Production State

- `users:updateMyProfile` updates `users.name` (PAN-scrubbed, capped at 60 chars) and propagates the name across all exact + legacy `trip_participants` rows and hosted `trips.organizerName` records.
- `users:exportMyData` and `users:deleteMyAccount` handle full GDPR portability and erasure across solo and shared trips including Convex `_storage` cleanup.

## Planned Improvements

- **Regional Payment Handle Matrix (Phase 3 Linkage):** Support saving region-typed payout handles (SEPA IBAN/Revolut `@tag`, Wise, Venmo, PayPal) alongside verified link previews.
- **VAPID Web Push Notification Toggle (Phase 2 Linkage):** Manage opt-in push alerts for price drops (`>= 8%`), poll deadlines, and pending settlements per device.

## Guardrails

- **PAN Redaction:** Reject/redact card numbers in `name` or handle fields before Convex persistence.
- **Ledger Integrity on Account Deletion:** Shared rooms keep deterministic integer-cent expense math cleanly when a user erases their account (`anonymizeSharedTripData`).
