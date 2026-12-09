# Home — Organizer Trip Setup (`/`)

**Route:** `/` ([page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/page.tsx))  
**Primary Modules:** `OrganizerChatDialog`, `OrganizerStepWidgets`, `organizer-agent.ts`, `consensus-math.ts`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Entry landing page and compact conversational organizer studio. It starts as a clean hero prompt bar and expands seamlessly in place into a unified step-by-step conversational dialog where the organizer configures dates, candidate destinations, budget floor target, and group size before creating a private trip room.

## Core User Goals

1. **Describe a trip idea in plain language** (e.g. destination region, vibe, rough timing) and receive an instant structured trip draft.
2. **Lock core organizer guardrails step by step** (candidate travel windows via interactive calendar, short-listed destinations, expected group size, and private budget floor).
3. **Verify identity inline via Email + 6-digit OTP** right before creating the room so no work is lost.
4. **Copy and share the short invite link** (`facie.to/j/:code` or `/join/[slug]`) with friends in under 60 seconds.

---

## Current Production State

- Unified expanding `OrganizerChatDialog` with progressive Generative UI step widgets.
- Inline Email OTP authentication (`ResendEmailOtp` via Convex Auth) preserving draft state prior to `createTrip`.
- Floor-bound budget setup (`targetRangeMin` <= `targetRangeMax`) and short-code invite generation (`shortCode` + `inviteSlug`).
- EU ePrivacy `<CookieConsentManager />` and footer links to `/imprint`, `/terms`, `/privacy`.

## Planned Improvements

- **Rich Starter Templates & Quick Presets:** One-tap seasonal group getaway presets (ski chalet, coastal villa, Christmas market rail loop) to reduce cold-start typing on mobile.
- **Draft Recovery Across Reloads:** Prompt recovery banner when returning with an unsaved local setup session before OTP completion.
- **Programmatic SEO Companion (Phase 3):** Keep `/` fast and uncluttered while linking vetted public itinerary inspiration pages without ever exposing CUG hotel rates publicly.

## Guardrails

- **No CUG Rates on Public Routes:** Never fetch or render LiteAPI / Nuitee CUG rates on `/`.
- **Private Budget Isolation:** The organizer's own private ceiling is written only to `trip_participants.budgetMaxPrivate`, never stamped onto public `trips` rows.
