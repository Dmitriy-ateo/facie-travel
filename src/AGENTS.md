# Frontend & Next.js PWA Rules (`src/`)

These rules apply to all Next.js routes, API handlers, React components, and domain libraries under `src/`.

## 1. SOLID Architecture & Pure Domain Layer
- **Pure `src/lib/` (DIP & ISP):** Business math, agent state machines, and reducers (`consensus-math.ts`, `debt-simplification.ts`, `export-ics.ts`, `trip-reducers.ts`, `trip-factory.ts`, `organizer-agent.ts`, `invitee-agent.ts`) MUST remain pure TypeScript with zero `window`, `document`, `localStorage`, or React imports. Accept narrow `Pick<...>` structural types and optional `now` timestamps for deterministic Vitest testing.
- **Browser Side Effects Isolated:** Keep DOM downloads (`client-download.ts`) and clipboard helpers (`clipboard.ts`) in dedicated `"use client"` modules with `typeof document !== "undefined"` guards and Safari-safe blob URL revocation (`setTimeout(..., 1000)`).
- **Open/Closed Registries (OCP):** Prefer typed lookup maps/registries (e.g. `PAYMENT_PROVIDERS`, `PARTNER_DEALS`, `TRIP_PRESETS` in `setup-presets.ts`) over growing `if/else` or `switch` chains, and guard plain object lookups with `Object.hasOwn(...)`.

## 2. UI, Accessibility & Design System
- **Warm Mediterranean Tokens:** Use semantic Tailwind v4 theme tokens from `src/app/globals.css` (`surface`, `surface-sandstone`, `primary`, `secondary`, `tertiary`, `warning-ochre`, `on-surface`). Avoid hardcoded hex values or generic dark themes.
- **Native Modals & Accordions:**
  - Use `ModalDialog` (`src/components/ui/modal-dialog.tsx`) backed by native `<dialog>` + `showModal()`, `closedby="any"` + Safari bounding-box fallback, and `<h2>` (never duplicate `<h1>`) for dialog titles. Do not lock `body` overflow.
  - Use native `<details>` accordions without heading elements inside `<summary>`, and respect `prefers-reduced-motion`.
- **Hydration & Storage Safety:** Always pass an explicit locale (`"en-US"`) to `toLocaleString()` to prevent SSR/client hydration drift. Wrap `localStorage` and `sessionStorage` access in `try/catch` for Safari private mode and quota safety.

## 3. Edge Routes & Service Worker
- **Middleware (`src/middleware.ts`):** Match exact hostname (`facie.to`) and clone `request.nextUrl` on rewrite so query parameters are never stripped.
- **Edge Telemetry (`/api/go/[dealId]`):** Run fire-and-forget click telemetry inside Next.js `after()` so Edge isolates do not abort requests upon returning `302`.
- **Service Worker (`public/sw.js`):** Always bypass `/api/` paths and return a valid fallback `Response` (e.g. `503`) when both cache and network fail offline.
