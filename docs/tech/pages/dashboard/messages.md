# Cross-Trip Messages Inbox (`/dashboard/messages`)

**Route:** `/dashboard/messages` ([messages/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/messages/page.tsx))  
**Primary Modules:** `store.tsx`, `RoomChatPanel`, `convex/messages.ts`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Global cross-trip messaging hub allowing the user to monitor recent room chats, `@facie` AI responses, ledger updates, and jump straight into any trip room discussion without opening every trip one by one.

## Core User Goals

1. **Catch up on the latest message across all trips** in a unified thread list.
2. **Send a quick reply or `@facie` prompt** without losing track of multiple concurrent group trips.
3. **Open the exact trip room** directly from any conversation header.

---

## Current Production State

- Authenticated view listing room threads backed by `trip.messages` (`scope: "room_chat"`).
- Server-side card PAN redaction (`redactCardPanStrings`) on all persisted chat messages via `convex/messages.ts`.

## Planned Improvements

- **Unread Thread Badges & Push Deep-Links (Phase 2 Linkage):** Sync read cursors per user per room and deep-link VAPID Web Push price-drop / poll alerts straight to the relevant thread.
- **Actionable Inline Cards:** Support rich `@facie` stay and schedule suggestion previews inside `/dashboard/messages` parity-matched with `RoomChatPanel`.

## Guardrails

- **No Untrusted Ledger Auto-Mutations:** Free-form chat text NEVER mutates `expenses` or `bookings` automatically; financial logs require explicit user confirmation cards or `/paid` commands.
- **PAN Scrubbing:** Always run `redactCardPanStrings()` before storing or rendering messages.
