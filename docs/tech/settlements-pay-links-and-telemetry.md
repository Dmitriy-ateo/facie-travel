# Settlement Registry, Server-Side Pay Links, and Fail-Closed Telemetry

**Scope:** Security & stability fixes for the non-custodial settlement flow, affiliate telemetry, and the plan's make-or-break funnel KPIs.
**Status:** Shipped (2026-12-10) — see [Plan.MD](Plan.MD) status line.
**Parent:** [step_by_step_implementation_plan.md](step_by_step_implementation_plan.md) · Ops section 3 ("Configure `CONVEX_TELEMETRY_SECRET` & wire server-side /api/pay resolution").

---

## 1. Problems Being Fixed

| # | Severity | Problem | Fix |
| :--- | :--- | :--- | :--- |
| 1 | **CRITICAL** | `facie.to/pay` reads `handle`/`amount` from client-supplied query params (`src/app/api/pay/[settlementId]/route.ts`). Settlement links are shared in chat/emails → anyone can craft `?provider=revolut&handle=<attacker>` — a money-sending phishing vector. | `/api/pay/:slug` resolves handle/amount **server-side** from a new Convex `settlements` registry. All query params removed. |
| 2 | MAJOR | Two-phase settlement state machine (`pending → pending_confirmation → confirmed_received`) lived only in the client reducer; no server table; cross-device inconsistency, resets on cache wipe. | New `settlements` Convex table + `getSettlements` / `syncSettlements` / `setSettlementStatus` (RBAC on the server). |
| 3 | MAJOR | Convex telemetry HTTP routes fail **open** when `CONVEX_TELEMETRY_SECRET` is unset (it was unset in prod): unauthenticated anyone could POST arbitrary `affiliate_clicks` rows incl. arbitrary `targetUrl`. | All custom Convex HTTP routes (`/affiliate-deal`, `/affiliate-click`, new `/settlement`) are now **fail-closed** (503 when the secret is unset; 401 on mismatch). `/affiliate-click` additionally derives `partner`/`targetUrl` from the deal registry or validates them against the partner allowlist. |
| 4 | MAJOR | No funnel/conversion measurement — the plan's make-or-break KPIs (plan §11 funnel) were unmeasurable. | New `funnel_events` table + `convex/funnel.ts` with server-side recording and dedup. |
| 5 | MEDIUM | Float money drift: `debt-simplification.ts` re-rounded `float×100`; transfer IDs embedded cents (`settle_x_to_y_1234`) → a 1-cent drift changed the ID and silently dropped settlement status. | Shared pure `convex/settlementMath.ts` (integer cents, importable by client **and** Convex) + stable direction-aware `pairKey` IDs. |
| 6 | MINOR | Payment handles were device-local (localStorage) only, so the server could never resolve a creditor's handle. | New `user_profiles` table; `getMe`/`updateMyProfile` join/patch it (PAN-redacted, pattern-validated). |

**Deliberately deferred** (documented, not silently dropped): AI eval harness (plan §11 golden-set CI — next task), OTP rate limiting (needs `@convex-dev/auth` provider wrapper design), strict `messages.cardPayload` validator (Convex object validators are strict; the AI stay-search payload is a rich object and an unenumerated `v.object({})` would break production AI cards — tracked for Phase 2 with a parity test).

---

## 2. Schema Changes (`convex/schema.ts`)

```ts
user_profiles: defineTable({
  userId: v.string(),                       // canonical Convex auth user id
  paymentProvider: v.union("revolut", "wise", "venmo", "paypal"),
  paymentHandle: v.string(),                // validated + PAN-redacted, max 64
  currency: v.string(),                     // ISO 4217, e.g. "EUR"
  updatedAt: v.number(),
}).index("by_user", ["userId"]);

settlements: defineTable({
  tripId: v.id("trips"),
  pairKey: v.string(),                      // `${fromUserId}__${toUserId}` — direction-aware, stable, never contains cents
  fromUserId: v.string(); toUserId: v.string();
  amountCents: v.number();                  // integer minor unit (canonical)
  confirmedAmountCents: v.optional(v.number()); // snapshot recorded when confirmed
  currency: v.string();
  status: v.union("pending", "pending_confirmation", "confirmed_received", "superseded");
  slug: v.string();                         // server-generated, ~21-char high-entropy (~126 bits)
  updatedAt: v.number(),
}).index("by_trip", ["tripId"]).index("by_trip_pair", ["tripId", "pairKey"]).index("by_slug", ["slug"]);

funnel_events: defineTable({
  step: v.union("invite_opened", "room_created", "quiz_submitted", "consensus_reached", "booking_confirmed", "settlement_done"),
  tripId: v.id("trips"),
  tripSlug: v.optional(v.string()),
  actorUserId: v.optional(v.string()),
  detail: v.optional(v.string()),           // short metadata (e.g. poll category)
  createdAt: v.number(),
}).index("by_step_trip", ["step", "tripId"]).index("by_created", ["createdAt"]);
```

`bookings.metadata` tightened to `v.optional(v.object({}))` (no writer exists; documents "no free-form data here"). `messages.cardPayload` stays `v.any()` (see §1 deviation).

---

## 3. Shared Pure Money Math (`convex/settlementMath.ts`, new)

Pure TypeScript — **zero `convex/server` imports** — so it is importable from both the Convex deployment **and** `src/lib/` (tsconfig `@convex/*` path alias; this is the single sanctioned exception to the "pure domain logic lives in `src/lib`" rule, recorded in root `AGENTS.md` §5).

- `roundToCents(euros)` / `toEuros(cents)` — integer conversions, no float drift.
- `computeMemberBalancesCents(participants, expenses)` — mirrors the client rules exactly: excludes `disputed`, ignores non-positive/non-finite, dedupes tags, excludes `leftAt < incurredAt`, deterministic remainder distribution.
- `simplifyDebtsCents(balances)` — greedy max-debtor × max-creditor pairing in integer cents.
- `pairKey(fromUserId, toUserId)` → `` `${from}__${to}` `` (direction-aware).
- `validateSettlementTransition(current, next, actorUserId, fromUserId, toUserId, isOrganizer)` — the single source of truth for the two-phase RBAC (debtor/organizer → `pending_confirmation`; creditor/organizer → `confirmed_received`; forward-only; no backward jumps).
- `generateSettlementSlug()` — `crypto.getRandomValues` over an unambiguous 31-char base62 alphabet, 21 chars.

`src/lib/debt-simplification.ts` now **delegates** to this module (no duplicated algorithms). Public API shape preserved: `computeMemberBalances` returns euro floats **plus** `netBalanceCents`; `simplifyDebts(balances, currency, existingStatuses?, existingSlugs?)` keeps the `existingStatuses` map param and adds an optional slug map. Transfer `id` is now `settle_${from}__${to}` (stable across recomputes; cents no longer in the ID) and `payLinkSlug` now means **the registry slug** (optional until synced).

---

## 4. Settlement Registry (`convex/settlements.ts`, new)

All functions begin with `assertRoomAccess` (AGENTS.md §1). UserIds are normalized (`normalizeUserId`, strips legacy `|suffix`) before math/lookup.

- `getSettlements(tripId)` — query: computes pairs from live `trip_participants` + `expenses` via the shared math, then merges persisted `status` / `slug` / `confirmedAmountCents` by `pairKey`.
- `syncSettlements(tripId)` — mutation (any active member): upserts computed pairs:
  - new pair → insert `pending` + fresh slug;
  - persisted pair still computed → update `amountCents`; **keeps** current status + slug; when a `confirmed_received` pair's amount changes, records the new `amountCents` alongside the kept `confirmedAmountCents` (no status churn);
  - `superseded` pair reappears → revived as `pending` (slug kept);
  - persisted `pending` pairs no longer computed → marked `superseded` (rows kept for audit; `pending_confirmation` rows are never auto-superseded so a creditor can still confirm).
  Returns the merged list (client adopts it verbatim).
- `setSettlementStatus(tripId, pairKey, nextStatus)` — mutation: server-side RBAC via `validateSettlementTransition`; `confirmed_received` snapshots `confirmedAmountCents = amountCents`; forward-only enforced.
- `resolveSettlementForPay(slug)` — **public** query (no auth): `by_slug` lookup → only `pending` / `pending_confirmation` resolve (otherwise null); joins the creditor's `user_profiles` row; validates the handle. By design public: the creditor volunteered the handle, the slug is ~126 bits, and the trip title/amounts are already room-visible. Exposed over HTTP behind the shared secret (§5).

## 5. HTTP Contract (`convex/http.ts`)

All three custom routes share one rule — **fail-closed**: missing `CONVEX_TELEMETRY_SECRET` → `503`; secret mismatch → `401`.

- `GET /affiliate-deal?dealId=` — unchanged contract, now fail-closed.
- `POST /affiliate-click` — `dealId` required. `partner`/`targetUrl` are **derived from the deal registry** when the deal is known (body values ignored). For registry-unknown deals (static deals defined in the Edge route, e.g. `villa-scopello`), body `partner` must be a known partner and `targetUrl` must pass the existing partner-host allowlist — this preserves static-deal click telemetry while still blocking arbitrary-URL junk writes.
- `GET /settlement?slug=` — **new**. Resolves `resolveSettlementForPay`; returns `{ ok, provider, handle, amountCents, currency, tripTitle, fromName, toName }` or `404`/`503`.

## 6. `facie.to/pay` (`src/app/api/pay/[settlementId]/route.ts`, rewritten)

`GET /api/pay/:slug` (Edge):

1. `CONVEX_TELEMETRY_SECRET` unset → `503` (fail-closed).
2. `GET {convex.site base}/settlement?slug=…` with the secret header, 2.5 s timeout.
3. Validate the **server-resolved** payload: provider in the registry, handle matches `/^[a-zA-Z0-9._-]{2,64}$/`, `1 ≤ amountCents ≤ 10,000,000`.
4. `302` to the provider URL built **only from server data**. No query params are read anymore.

Middleware rewrite (`facie.to/pay` → `/api/pay`) and the SW `/api/*` bypass already cover this route — unchanged. The slug (not the legacy "settlementId") is the only path segment; it is the registry slug the client now embeds in pay links.

## 7. Client Glue

- `convex-sync.ts`: `getSettlementsRef` / `syncSettlementsRef` / `setSettlementStatusRef` / `trackInviteOpenRef` (manual `makeFunctionReference` pattern); `syncSettlementsToConvex`, `syncSettlementStatusToConvex`, `syncProfileToConvex` (name + handle + currency); `mergeSettlementsFromServer` (server rows → `SettlementTransfer[]`, names resolved from the current roster so renames stay fresh).
- `store.tsx`: after any ledger-changing action (log expense, custom booking w/ expense, dispute flag/resolve, stay confirm) fire-and-forget `syncSettlements` and adopt the returned list; on `updateSettlementStatus` the local reducer applies optimistically **and** `setSettlementStatus` is called server-side (RBAC re-validated there); on remote room load, `getSettlements` fills `trip.settlements`; remote `getMe` profile hydrates `paymentHandle`/`defaultCurrency`. Seed/demo mode (no Convex) keeps the local reducer path — pay links simply show "unavailable".
- `settlement-modal.tsx`: pay link = `/api/pay/{payLinkSlug}` when a registry slug exists; disabled "Link unavailable — add your payment handle in Settings" otherwise. The name→handle heuristic is removed. Status buttons unchanged (`Mark as Paid` / `Confirm Received`) — RBAC is now enforced on the server too.
- `settings/page.tsx`: saving also persists handle + currency through `updateMyProfile`; the server value hydrates the local prefs on load.
- `join/[slug]/page.tsx`: fire-and-forget `trackInviteOpen` once the preview resolves (server-side 1 h dedup absorbs `useQuery` refires).

## 8. Funnel Events (`convex/funnel.ts`, new)

`recordFunnelEvent` is an **internal** mutation (not client-callable) with a per-`step`+`tripId` dedup window (`invite_opened` 1 h; lifecycle steps 24 h). Server-side call sites:

| Step | Recorded in | KPI measured (plan §11) |
| :--- | :--- | :--- |
| `room_created` | `trips:createRoom` (new trip only) | top-of-funnel |
| `quiz_submitted` | `trips:submitOnboarding` | Onboarding ≥ 80 % |
| `consensus_reached` | `trips:lockPollWinner` (organizer lock) | Consensus ≥ 70 % |
| `booking_confirmed` | `bookings:confirmStayBooking` (affiliate deals only) | Monetization ≥ 20 % |
| `settlement_done` | `settlements:setSettlementStatus` on `confirmed_received` | Trip settled ≥ 75 % |
| `invite_opened` | public `trackInviteOpen` mutation (join page) | Acquisition ≥ 60 % |

Note: no backend mutation currently flips `trips.status` to `consensus_reached` (the literal only appears in the deletable-status set), so the organizer's poll lock is the operative consensus signal.

## 9. Ops Prerequisite (HARD)

`CONVEX_TELEMETRY_SECRET` **must** be set to the same value in Vercel **and** the Convex Dashboard *before or with* this deployment. Until then: dynamic affiliate deal lookup, affiliate click telemetry, and all `facie.to/pay` resolution return 503 (fail-closed by design). Static `/api/go` fallback redirects still work.

## 10. Verification

1. `bash .agents/skills/code-review/scripts/run-checks.sh` → 0 ESLint errors/warnings, `tsc --noEmit` clean, all Vitest green.
2. `npm run build`.
3. Manual (after deploy + secret configured): save a handle in Settings → create two members' expenses → open Settle & splits → Revolut link resolves to the creditor's real handle; mark paid → creditor confirms; open the same room on a second device (status + link persist).
4. `curl -H 'x-facie-telemetry-secret: wrong' {convex.site}/affiliate-deal?dealId=x` → 401; with the secret unset in a scratch deployment → 503.
