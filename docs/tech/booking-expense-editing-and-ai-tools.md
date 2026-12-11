# Booking/Expense Editing and Co-Organizer AI Item Tools

**Scope:** Fix three reported defects from the Bookings tab (Budapest trip, 2026-12-10): (1) added bookings carry fabricated/stale dates because the add-booking form has no date inputs; (2) confirmed bookings cannot be edited or deleted; (3) the Co-Organizer AI has no tool to correct a booking (or any user-added item) after creation.
**Status:** Shipped (2026-12-11).
**Parent:** [step_by_step_implementation_plan.md](step_by_step_implementation_plan.md) · Bookings slice work.

---

## 1. Root Causes (verified in code)

| # | Defect | Root cause |
| :--- | :--- | :--- |
| 1 | Booking card shows check-in "Dec 23" / check-out "TBD" for a trip windowed Dec 26–30 | `AddBookingModal` has **no date fields** → client booking has no `startDateIso`/`endDateIso` → `syncSaveStayOptionToConvex` omits them → server `resolveBookingPayload` (convex/bookings.ts) defaults `startAt = now + 14d` (Dec 9 + 14 = Dec 23), no `endAt` → on room re-hydration `mapBookings` maps the Convex row (`formatShortDate(startAt)` = "Dec 23", `endAt` undefined = "TBD") and **overrides** the client's local label. |
| 2 | No edit/delete for confirmed bookings | `ConfirmedReservationsView` receives only `onOpenQr`/`onAddReservation`; no store action, reducer, or Convex mutation exists for updating/cancelling a confirmed booking (only shortlisted stays have edit/remove). |
| 3 | AI: "I can't directly update the travel dates" | `askCoOrganizer` (convex/ai.ts) exposes only the `search_stays` tool. The anonymized room context has no confirmed-booking ids and no expense ids, so the model can neither reference nor modify user-added items. |

## 2. Design Decisions

1. **Dates become explicit, never fabricated.** `AddBookingModal` gains check-in/check-out date inputs, defaulting to the trip's locked candidate window (same source as `deriveDefaultStaySearchParams`). Custom-booking Convex sync now sends `startDateIso`/`endDateIso`. Server fallback when truly absent: the trip's locked window, else `now + 14d` (unchanged last resort) — so a missing date can no longer silently produce a wrong date.
2. **Cancel, don't hard-delete, bookings.** `TripBooking.status` already includes `cancelled`. "Delete" in the UI and `cancel_booking` in the AI set `status: "cancelled"`; the Booked tab filters `confirmed | locked`, the shortlist tab filters `proposed`, so cancelled bookings disappear from both views in every tab while the row (and its linked expense) stays for audit. The linked expense is **not** touched by a cancellation (money actually spent is a ledger fact; correcting it is the expense path, §3).
3. **Cost edits follow the ledger.** `TripBooking` gains `linkedExpenseId?` (mapped from Convex; set by `applyBookingCreation` locally as `exp_bk_${now}`). Editing a booking's total cost patches the linked expense (client reducer + server mutation) and recomputes settlements — both runtimes, so balances never drift.
4. **AI proposes, user confirms — never auto-mutates** (AGENTS.md "No Untrusted Auto-Mutations"). The four new gateway tools (`update_booking`, `cancel_booking`, `update_expense`, `delete_expense`) do **not** write data. They return a structured proposal that `askCoOrganizer` records as an AI message with a confirmation card (`cardType: "booking_action"` / `"expense_action"`, payload = current values + proposed values + item ids). The card renders editable fields with **Apply** / **Dismiss**; Apply calls the same store actions the manual UI uses (one code path, same RBAC, same Convex mutations).
5. **RBAC (shared client/server rule):** organizer, or the booking's proposer, or the booking's payer may update/cancel a booking. Organizer, the payer, or a tagged member may update an expense; organizer or the payer may delete an expense. Enforced in the Convex mutations **and** mirrored in the client permission helper (UI hides actions the server would reject).
6. **Delete = hard delete for expenses** (user-requested ledger correction; `syncSettlements` re-derives balances and supersedes vanished pairs — the registry already handles this). Bookings are soft-cancelled (§2.2) because a reservation record has external-world meaning.
7. **Item-type scope (v1):** bookings + expenses — the two item types users add most and cite in chat. Schedule stops and transport legs (also user-editable in the UI) are deliberately **deferred** to the next task; the confirmation-card pattern is the general shape for them. AI eval harness (plan §11) remains deferred per the prior decision.
8. **Seed/demo mode:** AI tools are server-side (gateway + Convex); seed rooms keep the existing behavior. Manual edit/delete works identically in seed mode via local reducers.

## 3. Surface Area

| Layer | Changes |
| :--- | :--- |
| `src/lib/types.ts` | `TripBooking.linkedExpenseId?`; card types `+ "booking_action" \| "expense_action"`; `BookingActionPayload` / `ExpenseActionPayload`; `BookingEditPatch` / `ExpenseEditPatch`. |
| `src/lib/trip-reducers.ts` | `applyBookingUpdate` (field patch + per-person recompute + linked-expense amount sync + settlement recompute + chat notice), `applyBookingCancellation`, `applyExpenseUpdate`, `applyExpenseDelete`; `applyBookingCreation` stamps `linkedExpenseId`. |
| `src/lib/stay-shortlist.ts` | `canEditOrRemoveBooking(booking, userId, isOrganizer)` (organizer \| proposer \| payer). |
| `src/lib/convex-mapper.ts` | Map `linkedExpenseId`; whitelist the two new card types. |
| `src/lib/convex-sync.ts` | `syncUpdateBookingToConvex` / `syncCancelBookingToConvex` / `syncUpdateExpenseToConvex` / `syncDeleteExpenseToConvex`; custom-booking save sends `startDateIso`/`endDateIso`. |
| `src/lib/store.tsx` | `updateBooking`, `cancelBooking`, `updateExpense`, `deleteExpense` (reducer + sync + settlement refresh on cost/amount change). |
| `convex/bookings.ts` | `updateBooking`, `cancelBooking` (RBAC, PAN scrub, linked-expense patch, `syncSettlements`, `ledger_update` chat message); `saveStayOption` date fallback prefers the trip's locked window. |
| `convex/expenses.ts` | `updateExpense`, `deleteExpense` (RBAC, PAN scrub, `syncSettlements`, chat message). |
| `convex/aiHelpers.ts` | Context gains `confirmedBookings` (id + room-visible fields, non-cancellation states) and expense ids in `expensesSummary.items` — no private data added. |
| `convex/ai.ts` | Four tools; proposal-only execution (validation + `recordAiMessage` with confirmation card + second-pass reply). |
| UI | `booking-modals.tsx` (date row + edit mode), `confirmed-reservations-view.tsx` (edit/delete per card, permission-gated, cancel confirm dialog), `settlement-modal.tsx` (expense edit/delete), `room-chat-parts.tsx` (`BookingActionCard`, `ExpenseActionCard`, wired into `ChatMessageList` via the room-chat panel). |
| Tests | Reducer behavior for all four apply functions, permission helper, and AI tool-arg parsing. |

## 4. Verification

1. `bash .agents/skills/code-review/scripts/run-checks.sh` → exit 0 (0 ESLint errors — the non-failing complexity/size warnings in this task's files are tracked for a follow-up refactor), `tsc` clean, all 119 Vitest tests green (16 files).
2. `npm run build`.
3. Manual (live room): add a booking with explicit dates → dates persist across reloads; edit a confirmed booking's dates/cost → card + ledger + settlements update on a second device; delete → booking gone from Booked tab, expense intact; in chat: "@facie the hotel dates should be Dec 26–30" → confirmation card with prefilled dates → Apply.
4. Negative: non-payer/non-organizer member sees no edit/delete controls; server rejects direct mutation calls.
