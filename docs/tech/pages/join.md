# Invitee Onboarding — 60-Second Group Alignment (`/join/[slug]` & `/j/[code]`)

**Routes:** `/join/[slug]` ([join/[slug]/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/join/%5Bslug%5D/page.tsx)) · `/j/[code]` ([j/[code]/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/j/%5Bcode%5D/page.tsx))  
**Primary Modules:** `InviteeChatDialog`, `InviteeStepWidgets`, `invitee-agent.ts`, `trips.getInvitePreview`, `trips.submitOnboarding`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Mobile-first invitee landing flow opened from shared WhatsApp/Telegram links. `/j/[code]` resolves short invite codes (`facie.to/j/:code`) directly into the invitee's 60-second step-by-step conversational onboarding flow inside `/join/[slug]`.

## Core User Goals

1. **See immediate social proof** (who is hosting, trip summary, dates/destinations on the table, and who already joined).
2. **Submit personal constraints in under 60 seconds** (exact date availability, destination votes or optional write-ins, departure city, travel vibe, dietary notes, and **private** budget ceiling).
3. **Verify identity cleanly via Email + 6-digit OTP** with clear actionable error handling before joining.
4. **Land straight inside the authenticated trip room** (`/dashboard/rooms/[slug]`) with personalized consensus feedback.

---

## Current Production State

- Public-safe `getInvitePreview` Convex query returning host name, candidate windows, destination candidates, budget rule metadata, and joined first names only.
- Canonical cross-device `users._id` normalization in `submitOnboarding` (`convex/trips.ts`) so desktop and mobile logins map to the same membership row.
- `ConvexError` propagation so expired OTPs or missing rooms display clear recovery guidance instead of opaque server errors.

## Planned Improvements

- **Express Re-Entry for Returning Invitees:** Automatically detect an existing membership on `/join/[slug]` and offer a one-tap **"Open Trip Room"** / **"Update My Dates & Budget"** action.
- **Arrival City & Flight Hint Prefill:** Sync the invitee's `departureCity` directly into the **Transport** tab's arrival logistics checklist upon joining.

## Guardrails

- **Strict Privacy Preview:** `getInvitePreview` and `/join/[slug]` MUST NEVER return personal emails, other participants' `budgetMaxPrivate`, or LiteAPI / Nuitee CUG rates.
- **Wildcard Isolation:** Custom destination write-ins (`allowDestinationWriteIns`) never expose the suggester's private budget ceiling.
