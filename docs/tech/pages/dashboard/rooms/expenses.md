# Trip Room — Expenses Tab (`/dashboard/rooms/[slug]/expenses`)

**Route:** `/dashboard/rooms/[slug]/expenses` ([expenses/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/expenses/page.tsx))  
**Primary Modules:** `src/lib/expenses-summary.ts`, `src/lib/debt-simplification.ts`, `convex/settlementMath.ts`, `convex/settlements.ts`, `convex/expenses.ts`, `src/components/dashboard/expenses/`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Dedicated non-custodial group expense ledger moved out of the persistent right rail so **Trip Chat** owns the full sidebar height. Gives every traveler one clean workspace for **total logged spend**, **per-traveler balances**, **two-phase settlements**, **manual expense entry**, and the **complete chronological expense log** (who paid, how much, when, and split with whom).

## Core Capabilities

1. **KPI Summary Strip** — Total logged (excluding `disputed`), equal share per person, viewer's net remaining balance (after `confirmed_received` transfers), and overall settlement status (`All settled` / `N transfers pending`).
2. **Minimum Transfers & Two-Phase Settlement** — Server-resolved `/api/pay/:slug` links with forward-only state transitions (`pending → pending_confirmation → confirmed_received`).
3. **Balances by Traveler** — Gross `Paid` and `Share` alongside exact remaining unsettled balance (preserving `sum(netBalance) === 0` in integer cents).
4. **Full Expense Log** — Newest-first log with filter pills (`All · Disputed · Paid by me`), payer attribution, timestamp (`incurredAt`), resolved `Split with` member names & initials (including departed members with prior spend), dispute notes, inline edit, and two-tap delete.
5. **Add Expense Modal** — Manual entry with PAN-redacted description, validated positive amount, payer selector, deduplicated member split checkboxes, and live per-person preview.

## Guardrails

- **Non-Custodial & Server-Side Resolution:** All pay links resolve server-side from `settlements` registry slugs; client never supplies handles or amounts.
- **RBAC:** Debtor/organizer → `pending_confirmation`; creditor/organizer → `confirmed_received`; payer/organizer → resolve dispute / delete; payer/organizer/tagged → edit.
- **Privacy:** `budgetMaxPrivate` is never referenced or exposed here. PAN strings are scrubbed via `redactCardPanStrings()`.
- **100% EN/UA Parity:** Every UI string lives in both `messages/en.json` and `messages/uk.json`.
