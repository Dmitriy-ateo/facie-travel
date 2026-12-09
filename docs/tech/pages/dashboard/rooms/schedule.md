# Trip Room — Schedule Tab (`/dashboard/rooms/[slug]/schedule`)

**Route:** `/dashboard/rooms/[slug]/schedule` ([schedule/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/(dashboard)/dashboard/rooms/%5Bslug%5D/schedule/page.tsx))  
**Primary Modules:** [schedule-planner.ts](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/lib/schedule-planner.ts), `schedule-overview-timeline.tsx`, `schedule-day-card.tsx`, `schedule-activity-modal.tsx`, `schedule-activity-card.tsx`, `convex/schedule.ts`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Collaborative vertical timeline planner organizing the entire trip day by day (**Overview = Vertical Days Spine + Inline Ideas Backlog**, **Day Detail = Vertical Hourly Timeline `08:00–22:00` auto-expanding for earlier/later stops**) plus `.ics`, PDF, and Google Maps multi-stop exports.

## Core User Goals

1. **See the entire trip spine at a glance** (`Day 1..N` vertical milestones with confirmed Stay/Transport anchors and top daily stops) alongside the shared **Ideas** backlog (`day: 0`).
2. **Schedule stops cleanly by destination local time** without conflicting slot/time selectors — click any empty hour (`08:00–22:00`) or flexible **Anytime** tray to propose restaurants, tours, or transit stops.
3. **Collaborate safely with clear ownership & voting** (members propose, vote `👍`, and edit their own items; organizer locks confirmed plans, reorders days, or removes stops).
4. **Export or navigate offline/on the road** via RFC 5545 `.ics` calendar sync, PDF print, and per-day Google Maps route links.

---

## Current Production State (Schedule Slice 1 + Vertical Timeline — Shipped)

- `ScheduleOverviewTimeline` renders vertical `D1..DN` milestone nodes, deduplicated location tags (`hasDistinctDayLocation`), confirmed booking anchors, chronological previews, and inline Ideas (`day: 0`).
- `DayHourlyTimeline` (`buildDayHourlyTimeline`) groups stops chronologically across destination local hours (`min(8, earliest)..max(22, latest)`), with `Morning / Afternoon / Evening` dividers, one-click empty hour booking, and flexible Anytime stops below.
- Strict RBAC enforced in both `convex/schedule.ts` and `src/lib/schedule-planner.ts` using canonical `users._id`.

## Planned Improvements

1. **Transport Schedule Auto-Sync (Next):** Automatically mirror confirmed arrival/departure times and intercity legs from **Transport** into Day 1 / transit days / departure day as locked chronological timeline anchors.
2. **Feed Key Planned Locations to Bookings Map (Links to Bookings Slice 2):** Expose day stop locations (`activity.location` / coordinates) so the Stay Search Studio map shows how close each hotel is to planned daily highlights.
3. **AI-Assisted Gap Filling:** Let `@facie` propose time-aware stop suggestions around empty daylight blocks inside `DayHourlyTimeline`.

## Guardrails

- **PAN & URL Safety:** Redact card PANs (`redactCardPanStrings`) on stop descriptions/locations and validate/wrap partner ticket links via `/api/go/:dealId`.
- **RBAC Enforcement:** Members may add stops, vote, and edit/move only items they created (`isSameUser(createdByUserId, userId)`); only organizers may remove stops, lock/unlock stops, or edit day headers.
