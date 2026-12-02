# SOLID Principles Checklist (TypeScript / React / Convex)

Use this checklist during **Gate 2** of `.agents/skills/code-review/SKILL.md`.

## S — Single Responsibility Principle (SRP)
- **Pure logic vs. UI vs. Persistence:**
  - Business algorithms (consensus math, floor-bound caps, debt simplification, ICS generation, PAN redaction) belong in `src/lib/*.ts` as pure functions with zero React or DOM dependencies.
  - React components should focus on presentation and user intent dispatch; flag components exceeding ~250 lines that mix form state, network/storage calls, and complex layout in one file.
  - Convex functions in `convex/` should delegate domain math to pure helpers and authorization to `assertRoomAccess()` / `assertOrganizerAccess()`.
- **Red flags:**
  - A page component directly computing debt balances, formatting `.ics`, and rendering multiple modals inline.
  - A single mutation updating unrelated aggregates without clear transaction boundaries.

## O — Open/Closed Principle (OCP)
- **Extend via data/registries instead of branching:**
  - Partner affiliate routes (`PARTNER_DEALS` in `/api/go/[dealId]`), payment deep-link providers (`/api/pay/[settlementId]`), and Generative UI chat card renderers (`cardType`) should be extensible via typed lookup maps/registries rather than sprawling `switch` / `if-else` chains duplicated across files.
  - Adding a new trip room tab or booking category should not require modifying unrelated tab components.
- **Red flags:**
  - Repeating `if (provider === "revolut") ... else if (provider === "wise") ...` in multiple files.
  - Hardcoding destination names or trip slugs inside generic UI widgets.

## L — Liskov Substitution Principle (LSP)
- **Shared multi-mode components:**
  - Components supporting multiple modes (e.g. `CalendarWindowPicker` and `DestinationCardGrid` with `mode: "organizer" | "invitee"`) must preserve consistent keyboard/ARIA behavior, callback safety (`onX?.(...)`), and layout contracts across all modes.
  - Store/backend adapters (local store vs. live Convex adapter) must satisfy the exact same TypeScript interface and error semantics so swapping one for the other never breaks callers.
- **Red flags:**
  - Optional callbacks invoked without guards when switching modes.
  - A subclass/variant returning incompatible units (e.g., cents vs. euros, or UTC vs. trip-local ISO strings).

## I — Interface Segregation Principle (ISP)
- **Minimal, narrow contracts:**
  - Pure utilities should accept narrow structural types (`Pick<TripParticipant, "availability" | "leftAt">[]`) rather than requiring the full `TripRoom` or `TripParticipant` object.
  - Component props should receive only the slice of state and specific action callbacks they need, preventing unnecessary re-renders and tight coupling to `useFacieStore()`.
- **Red flags:**
  - Passing the entire `TripRoom` object to a leaf badge or card component that only displays `title` and `dateRangeLabel`.
  - Requiring callers to pass dummy fields to satisfy a bloated interface.

## D — Dependency Inversion Principle (DIP)
- **Depend on abstractions, not concrete globals:**
  - Core logic in `src/lib/` must never depend directly on `window`, `localStorage`, `fetch`, `Date.now()` (accept `now` as an optional parameter for deterministic tests), or vendor-specific LLM SDKs.
  - AI model invocations must go through virtual model IDs / gateway abstraction (`VERCEL_AI_GATEWAY_URL`) rather than hardcoding a vendor SDK directly in UI components.
  - Persistence (`FacieStoreProvider`) exposes an abstract store interface so migrating from localStorage seed mode to live Convex queries/mutations requires changing only the provider implementation.
- **Red flags:**
  - Calling `fetch(...)` or `window.localStorage` directly inside pure calculation helpers.
  - Importing concrete AI provider SDKs inside `src/components/`.
