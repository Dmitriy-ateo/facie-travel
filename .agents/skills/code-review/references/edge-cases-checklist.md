# Edge Cases & Domain Guardrails Checklist (Facie Travel)

Use this checklist during **Gate 3** of `.agents/skills/code-review/SKILL.md`.

## 1. Privacy, Auth & Security Edge Cases (CRITICAL)
- **Private Budget Leakage:**
  - Does ANY public query, SSE/WebSocket payload, roster card, intro message, or AI poll hint expose another participant's `budgetMaxPrivate` or reveal *who* set the budget floor?
  - Verify `maskRosterForViewer()` / `maskParticipantBudgets()` runs before rendering or returning participant lists.
- **Authorization Guards (`convex/`):**
  - Does every trip-scoped Convex query and mutation start with `assertRoomAccess(ctx, tripId)` or `assertOrganizerAccess(ctx, tripId)`?
  - Are file URLs (`getFileUrl`) gated behind auth?
- **Closed User Group (CUG) Rate Isolation (Nuitee / LiteAPI):**
  - Are live LiteAPI / Nuitee hotel rates strictly gated behind authenticated room access (`assertRoomAccess`) and rendered ONLY inside signed-in trip rooms (`/dashboard/rooms/[slug]/*`), never exposed on unauthenticated routes (`/`, `/join/[slug]`, `/j/[code]`), public SEO guides, or public previews?
- **Sensitive Data & Injection:**
  - Are 13–19 digit card PANs scrubbed via `redactCardPanStrings()` before persistence/display?
  - Are URL query params (`slug`, `dealId`, `handle`, `amount`) properly encoded (`encodeURIComponent`) and validated against open-redirect abuse?
  - Are user-supplied chat strings rendered safely (no `dangerouslySetInnerHTML`, no untrusted prompt text invoking mutations)?

## 2. Consensus & Scheduling Math Edge Cases
- **Group Size Boundaries:**
  - `N = 0` participants (empty room / newly created draft): no divide-by-zero (`NaN` / `Infinity`).
  - `N = 1` (organizer only) and `N <= 4` (small group): Floor-Bound Rule MUST anchor to `min(budgetMaxPrivate)`, never an unweighted median that prices out lower-budget members.
  - `N > 12`: check MVP group size cap handling.
- **Date & Timezone Handling:**
  - Empty `availability` arrays, duplicate dates in a participant's availability, single-day vs. multi-month windows (e.g., Oct 28 – Nov 4 crossing a month/year boundary).
  - Trip-local timezone consistency: dates stored as `YYYY-MM-DD` ISO strings without UTC off-by-one shifts from `new Date("2026-10-12").toISOString()`.
- **Deadlock & Stall Policies:**
  - Tie in poll votes (`2 vs 2`): deterministic winner tie-break or explicit organizer selection.
  - Duplicate voting by the same user on multiple options or re-clicking an already selected option.

## 3. Expense Ledger & Settlement Edge Cases
- **Floating-Point & Penny Conservation:**
  - Odd splits (e.g., `€100 / 3 = 33.333...`): verify `roundCurrency()` avoids `0.0000000001` residue or infinite loops in `simplifyDebts()`.
  - Zero-amount or negative expense inputs rejected or clamped (`amount <= 0`).
- **Mid-Trip Departures & Disputes:**
  - Expenses with `status === "disputed"` MUST be excluded from net balances until resolved.
  - Participants with `leftAt < expense.incurredAt` MUST be excluded from that expense's split; if *all* tagged participants left before `incurredAt`, handle `eligibleIds.length === 0` gracefully without dividing by zero.
- **Two-Phase Settlement State Machine:**
  - Only `pending` -> `pending_confirmation` -> `confirmed_received` transitions are allowed; prevent double-confirming or marking someone else's receipt as confirmed without RBAC check.
- **RBAC Governance:**
  - Only payer or organizer can edit/delete an expense; tagged members can flag disputes.

## 4. Client, PWA & Cross-Browser Edge Cases
- **SSR & Hydration Safety:**
  - No direct `window`, `document`, `navigator`, `localStorage`, or `Date.now()` reads during SSR render that cause React hydration mismatches.
- **Storage & Clipboard Failures:**
  - Wrap `localStorage`, `sessionStorage`, and `navigator.clipboard.writeText` in `try/catch` (Safari private mode, restricted iframes, quota exceeded).
- **Offline & Network Failures:**
  - `fetch()` calls (e.g. `/api/agent/setup`) handle non-2xx responses, invalid JSON, and offline exceptions gracefully without leaving `loading` stuck `true`.
  - Affiliate redirects (`/api/go/*`) MUST NOT be cached by `public/sw.js` and must open in the native browser context so partner cookies persist.
- **Accessibility & Modern Web Fallbacks:**
  - Native `<dialog>` opened with `showModal()`, `closedby="any"` + pointer bounding-box fallback for Safari, no `overflow: hidden` on `body`.
  - Native `<details>` accordions have no heading tags inside `<summary>` and respect `prefers-reduced-motion`.
  - Inputs handle empty/whitespace-only submissions, very long strings (`truncate` / `min-w-0`), and rapid double-clicks.
