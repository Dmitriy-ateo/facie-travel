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

## Current Production State (Schedule Slice 1 + Editorial Polish — Shipped)

- **Trip Date Rescheduling (`Edit dates` + `@facie` `update_trip_dates`):** Organizers can reschedule the trip window directly from the Schedule header (with a 1-click **"Match confirmed stay"** shortcut and live stop-impact preview) or via `@facie` confirmation card (`trip_dates_action`). Calendar-matched stops re-index automatically onto their exact dates, and stops on removed dates move safely to **Unscheduled Ideas** (`schedule:updateTripDates`).
- **Clean Editorial Header & Day Switcher:** Compact header row with trip date/stop summary, primary **`+ Add Stop`** CTA, and an **`Export ▾`** menu (`Sync Calendar (.ics)` + `Print / Save PDF`). Day switcher pills highlight populated days cleanly without redundant `0` count badges.
- **Vertical Timeline & Inline Idea Picker:** `ScheduleOverviewTimeline` renders compact single-row empty days with inline **`Pick idea ▾`** assignment directly from Unscheduled Ideas, clean populated day cards with integrated hotel/transport anchors, and automatic normalization of legacy `"Destination"` placeholder titles.
- **Scannable Title-First Cards:** `ScheduleActivityCard` leads with the stop title, drops redundant `Anytime` / `Proposed` pills on unscheduled ideas, resolves real creator names (never `"Your friend"`), and streamlines controls to `👍 Vote`, `Schedule ▾` (or `Day N ▾`), and a compact `⋯` overflow menu.
- **Sticky Right Rail & Unclipped Chat:** Desktop right rail sticks cleanly to the viewport (`xl:sticky xl:top-28`), formats equal per-person shares accurately, and auto-scrolls `RoomChatPanel` to the latest message so AI confirmation cards and composer remain visible.
- `DayHourlyTimeline` (`buildDayHourlyTimeline`) groups stops chronologically across destination local hours (`min(8, earliest)..max(22, latest)`), with `Morning / Afternoon / Evening` dividers, one-click empty hour booking, and flexible Anytime stops below.
- Strict RBAC enforced in both `convex/schedule.ts` and `src/lib/schedule-planner.ts` using canonical `users._id`.

## Planned Improvements

1. **Transport Schedule Auto-Sync (Next):** Automatically mirror confirmed arrival/departure times and intercity legs from **Transport** into Day 1 / transit days / departure day as locked chronological timeline anchors.
2. **Feed Key Planned Locations to Bookings Map (Links to Bookings Slice 2):** Expose day stop locations (`activity.location` / coordinates) so the Stay Search Studio map shows how close each hotel is to planned daily highlights.
3. **AI-Assisted Gap Filling:** Let `@facie` propose time-aware stop suggestions around empty daylight blocks inside `DayHourlyTimeline`.

## Guardrails

- **PAN & URL Safety:** Redact card PANs (`redactCardPanStrings`) on stop descriptions/locations and validate/wrap partner ticket links via `/api/go/:dealId`.
- **RBAC Enforcement:** Members may add stops, vote, and edit/move only items they created (`isSameUser(createdByUserId, userId)`); only organizers may remove stops, lock/unlock stops, or edit day headers.
