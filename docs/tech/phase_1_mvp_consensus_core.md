# Phase 1: MVP — Consensus Engine & Core Utility

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Interactive Prototypes:**
- **Main Page (Organizer Setup Flow):** [docs/prototype/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/main/main.html)
- **Invite Page (Member Onboarding Flow):** [docs/prototype/invite/invite.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/invite/invite.html)
- **Dashboard Space (My Trips + 5-Tab Trip Room):** [docs/tech/dashboard_workspace_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md)

**Timeline:** Weeks 7–16  
**Primary Goal:** Build and launch the complete end-to-end PWA featuring the unified **expanding conversational onboarding canvas** on `/` (organizer setup) and `/join/[slug]` (invitee 60-second alignment), consensus synthesis, offline itinerary view, manual expense splitting, and affiliate redirect engine.

---

## 1. Unified Expanding Conversational UX & Design System

Both the organizer's entry page (`/`) and the invitee's join page (`/join/[slug]`) share the **exact same two-state interaction model and component library** instead of traditional multi-page form wizards:

```mermaid
stateDiagram-v2
    [*] --> HeroEntry: Page Load (Title + Short Subtitle + Input/Entry Area)
    HeroEntry --> ExpandingStream: User sends initial request / starts onboarding
    ExpandingStream --> AgentTurns: Area expands to full viewport height (flex-1)
    AgentTurns --> InteractiveRefine: Agent progressively streams 5 interactive Generative UI turns
    InteractiveRefine --> AgentTurns: User tweaks options inline or via bottom refine chat bar
    InteractiveRefine --> Workspace: Room ready / Consensus updated -> Open Trip Workspace
```

### Shared Design System Tokens (Derived from Prototypes)
- **Typography:** `Plus Jakarta Sans` (display & headlines) + `Inter` (body, labels, tabular numerals) + `Material Symbols Outlined` (or mapped Lucide icons).
- **Color Palette (Warm Mediterranean Light Theme):**
  - Surfaces: `surface` (`#f4fbfa`), `canvas-ivory` (`#F7F3EC`), `surface-sandstone` (`#EFE9DD`), `surface-container-lowest` (`#ffffff`), `surface-container-low` (`#eef5f4`), `surface-container` (`#e8efef`).
  - Borders: `border-stone` (`#DFD8CA`), `outline-variant` (`#ddc0b9`).
  - Primary Accent (Terracotta): `primary` (`#a13e27`), `primary-container` (`#e47054`), `primary-fixed` (`#ffdad2`).
  - Secondary Accent (Deep Sea Teal): `secondary` (`#006b5d`), `secondary-container` (`#8ef2dd`), `secondary-fixed` (`#90f4e0`).
  - Warning / Countdown: `warning-ochre` (`#C87D28`).
  - Ink / Text: `on-surface` (`#161d1d`), `on-surface-variant` (`#57423d`).
- **Chrome:** Fixed 64px translucent header (`bg-surface/90 backdrop-blur-md`) with Facie brand mark, context pill (`AI Travel` / `Onboarding`), subtle nav (`About`, `Docs` / `How it works`, `Login`, live `PWA Ready` / `Offline ready` status pill, profile button) and minimal footer (`Non-custodial notice`, `Privacy`, `Terms`, `FTC Disclosure`).

---

## 2. Database Schema Specification (Convex)

To ensure confidential participant budgets never leak over reactive WebSockets — while supporting multi-window travel calendars, live write-ins, host notes, and scoped onboarding streams — the schema strictly isolates public room data from private participant records:

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Public room state — subscribed by all room members
  trips: defineTable({
    inviteSlug: v.string(), // High-entropy or readable unique slug (e.g. "sicily-2026-x9k2")
    title: v.string(),      // e.g. "Sicily & Southern Europe 2026"
    organizerId: v.string(), // User ID of room creator
    organizerName: v.string(),
    hostNote: v.optional(v.string()), // Displayed in Invite Hero Host Note Card
    expectedGroupSize: v.optional(v.number()), // e.g. 5 ("4/5 friends already onboarded")
    tripBrief: v.object({
      rawPrompt: v.string(),
      targetMonthOrSeason: v.optional(v.string()),
      estimatedBudgetPerPerson: v.optional(v.number()),
      currency: v.string(), // e.g. "EUR", "USD"
    }),
    status: v.union(
      v.literal("draft_setup"),
      v.literal("onboarding"),
      v.literal("consensus_reached"),
      v.literal("planning"),
      v.literal("booked"),
      v.literal("active"),
      v.literal("settled")
    ),
    // Turn 2: Multiple candidate travel windows in trip-local timezone
    candidateWindows: v.array(
      v.object({
        id: v.string(),       // e.g. "win_1"
        label: v.string(),    // e.g. "Window 1: Oct 10–19 (9 nights)"
        start: v.string(),    // ISO date "2026-10-10"
        end: v.string(),      // ISO date "2026-10-19"
        timezone: v.string(), // e.g. "CET"
        locked: v.boolean(),
      })
    ),
    // Turn 3: Curated + write-in destination cards
    destinationCandidates: v.array(
      v.object({
        id: v.string(),
        name: v.string(),         // e.g. "Sicily, Italy"
        subRegion: v.string(),    // e.g. "Palermo & Val di Noto"
        highlightIcon: v.string(),// e.g. "sunny", "restaurant", "hiking"
        highlightText: v.string(),// e.g. "23°C avg sea temp"
        summaryLine: v.string(),  // e.g. "Market street food + coastal trails"
        estimatedCostPerPerson: v.number(),
        fitLabel: v.string(),     // e.g. "Top Match", "94% fit"
        votes: v.number(),
        aiSuggested: v.boolean(),
        proposedByUserId: v.optional(v.string()),
      })
    ),
    allowDestinationWriteIns: v.boolean(), // Organizer checkbox toggle in Turn 3
    // Turn 4: Floor-Bound Budget Rule & 72h Countdown
    budgetRule: v.object({
      mode: v.literal("floor_bound"),
      currency: v.string(),
      targetRangeMin: v.number(), // Non-revealing group target band shown to invitees
      targetRangeMax: v.number(),
      decisionWindowHours: v.number(), // Default 72
    }),
    confirmedDestination: v.optional(v.string()),
    confirmedDateRange: v.optional(
      v.object({
        start: v.string(),
        end: v.string(),
      })
    ),
    itinerary: v.optional(
      v.array(
        v.object({
          day: v.number(),
          date: v.string(),
          title: v.string(),
          activities: v.array(
            v.object({
              time: v.string(),
              title: v.string(),
              description: v.string(),
              location: v.string(),
              verifiedAt: v.number(),
              freshnessStatus: v.union(v.literal("verified"), v.literal("unverified")),
              bookingDealId: v.optional(v.string()),
            })
          ),
        })
      )
    ),
    consensusDeadlockAt: v.optional(v.number()), // Timestamp for 72h countdown
    organizerSuccessionTriggered: v.optional(v.boolean()),
    createdAt: v.number(),
  }).index("by_invite_slug", ["inviteSlug"]),

  // Private participant profiles — strictly scoped by tripId + userId
  trip_participants: defineTable({
    tripId: v.id("trips"),
    userId: v.string(),
    name: v.string(),
    email: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    departureCity: v.optional(v.string()), // e.g. "Milan"
    timezone: v.optional(v.string()),      // e.g. "CET"
    role: v.union(v.literal("organizer"), v.literal("member")),
    onboardingStep: v.number(),            // 1..5 progress for resume
    quizCompleted: v.boolean(),
    // Group-visible fields (used in shared intro card & consensus)
    selectedWindowIds: v.array(v.string()),
    availability: v.array(v.string()),     // Array of available ISO dates in trip-local time
    votedDestinationIds: v.array(v.string()),
    travelVibe: v.array(v.string()),       // e.g. ["Relax & Coastal", "Balanced Pace", "Wine & Foodie"]
    dietaryTags: v.array(v.string()),      // e.g. ["Vegetarian"] (opt-in visibility)
    // Confidential fields — NEVER exposed to public trip subscription
    budgetMaxPrivate: v.number(),
    privateNotes: v.optional(v.string()),
    leftAt: v.optional(v.number()),        // Timestamp if departed mid-trip
  })
    .index("by_trip", ["tripId"])
    .index("by_trip_and_user", ["tripId", "userId"]),

  // Scoped conversational streams (organizer setup, private member onboarding, and group chat)
  messages: defineTable({
    tripId: v.id("trips"),
    scope: v.union(
      v.literal("organizer_setup"),
      v.literal("member_onboarding"),
      v.literal("room_chat")
    ),
    ownerUserId: v.optional(v.string()), // Set for private member_onboarding & organizer_setup streams
    turnNumber: v.optional(v.number()),
    turnLabel: v.optional(v.string()),   // e.g. "Turn 2 · Dates", "Turn 4 · Budget Ceiling"
    senderId: v.union(v.string(), v.literal("ai_agent")),
    senderName: v.string(),
    senderRole: v.string(),
    content: v.string(),
    cardType: v.optional(v.string()),    // "window_picker", "destination_curate", "destination_vote", "budget_rule", "budget_vault", "vibe_chips", "room_ready", "member_complete", "consensus_card", "booking_card", "debt_card"
    cardPayload: v.optional(v.any()),
    createdAt: v.number(),
  })
    .index("by_trip_and_scope", ["tripId", "scope"])
    .index("by_trip_scope_owner", ["tripId", "scope", "ownerUserId"]),

  // Shared Expense Ledger
  expenses: defineTable({
    tripId: v.id("trips"),
    payerId: v.string(),
    amount: v.number(),
    currency: v.string(),
    fxRate: v.number(), // Rate relative to trip base currency
    description: v.string(),
    receiptFileId: v.optional(v.id("_storage")),
    splitType: v.union(v.literal("equal"), v.literal("custom")),
    taggedParticipantIds: v.array(v.string()),
    status: v.union(
      v.literal("logged"),
      v.literal("disputed"),
      v.literal("marked_paid"),
      v.literal("confirmed_received")
    ),
    disputeNote: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_trip", ["tripId"]),
});
```

---

## 3. Core Epics & Implementation Modules

```mermaid
flowchart TD
    E1["Epic 1: Main Page (/) Expanding Setup Flow\n(Hero Prompt -> 5-Turn AI Stream + Refine Bar)"]
    E2["Epic 2: Invite Page (/join/:slug) Expanding Onboarding\n(Host Note -> 5-Turn AI Stream + Private Budget Vault)"]
    E3["Epic 3: Consensus & Itinerary Engine\n(Floor-bound math, heatmap, Serwist offline cache)"]
    E4["Epic 4: Affiliate Engine\n(facie.to/go edge router + attribution logging)"]
    E5["Epic 5: Manual Ledger & Settlement\n(2-phase confirmation + Revolut/Venmo links)"]

    E1 --> E2 --> E3 --> E4 --> E5
```

### Epic 1: Main Page (`/`) — Expanding Organizer Setup Flow & Auth
*Reference Prototype:* [docs/prototype/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/main/main.html)
- **Initial Collapsed State (Hero Entry):**
  - Eyebrow badge (*"Zero-stress group trip initiator"*), headline (*"Where are we heading?"*), short subtitle.
  - Prominent textarea input bar with *"Start Plan →"* CTA and helper note (*"Auto-generates 60s group quiz & dates"*).
  - Quick starter prompt chips (*"Warm beach in October · <$1.2k"*, *"Ski chalet in Alps · Feb · 6 friends"*, *"Japan foodie loop · 10 days"*) that prefill and focus the textarea.
- **Full-Height Expansion Trigger:**
  - Submitting the initial prompt smoothly collapses the hero spacing and expands the **Interactive Trip Setup Session** card to full viewport height (`flex-1`), streaming 5 agent-guided turns with embedded Generative UI widgets:
    - **Turn 1 (Organizer):** User's initial trip prompt bubble.
    - **Turn 2 (Dates):** Interactive **Travel Window Picker Calendar** (trip-local time, e.g. CET) supporting multiple toggleable windows (`Window 1`, `Window 2`) with lock-in status.
    - **Turn 3 (Curated Destinations):** 3-column grid of AI-curated destination cards (sub-region, weather/activity highlights, estimated cost/pp, fit score, remove `×`), `"+ Add another candidate destination"`, and *"Allow friends to write in destinations during quiz"* checkbox.
    - **Turn 4 (Budget & Consensus Rules):** **Floor-Bound Budget Rule** & **72-Hour Decision Window** card explaining private ceilings and automated countdowns.
    - **Turn 5 (Room Ready & Share Card):** Active Trip Room box (`facie.to/join/:slug`), one-tap **Copy Invite Link**, **Instant Share strip** (WhatsApp, iMessage, Email), 4-stat summary grid, *"Preview 60s Member Quiz"* link, and *"Open Trip Workspace / Dashboard →"* CTA.
- **Persistent Bottom Refine Chat Bar:**
  - Input at the bottom of the stream (`"Refine setup... e.g. 'Add Porto as 4th option' or 'Set budget to €1,200 max'"`) that calls a Convex AI action to live-mutate the structured trip state and auto-syncs to the share link.
- **Verify-on-First-Write Auth:** Organizers can draft/explore the prompt; locking the room or opening the workspace triggers Convex Auth v2 (passkeys / magic email).

### Epic 2: Invite Page (`/join/[slug]`) — Expanding Participant Onboarding Flow
*Reference Prototype:* [docs/prototype/invite/invite.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/invite/invite.html)
- **Initial Entry State (Personalized Hero & Host Note):**
  - Eyebrow badge (*"60-Second Group Alignment"*), dynamic title (`"{Organizer} invited you to join the trip"`), trip meta summary (`Title · Dates · 4 quick questions`).
  - **Host Note Card:** Organizer avatar, host quote, live onboarding counter (`"4/5 friends already onboarded · Marco, Sofia, Liam, Dmitri"`), and status badge (`"You are the final piece"`).
  - Compact entry input (name / departure city or quick *"Start 60s Alignment"* prompt) that expands the **60-Second Onboarding Session** stream to full height (`flex-1`) — identical layout mechanics to Main Page.
- **5-Turn Inline Onboarding Stream (Generative UI):**
  - **Turn 1 (Friend Intro):** Participant intro bubble (name, email, departure city/timezone, optional note).
  - **Turn 2 (Dates · Trip-Local Time):** Interactive availability calendar displaying the organizer's candidate windows overlaid (`Window 1` / `Window 2`), selectable date range, and live overlap feedback (`"Perfect match with 4 friends!"`).
  - **Turn 3 (Destination Voting):** 3-column destination cards showing live vote badges, one-tap **Upvote** toggles, live leader indicator, and conditional `"+ Suggest alternative"` write-in.
  - **Turn 4 (Budget Vault — 100% Private):** Explicit privacy shield banner (*"100% Private (Self + AI only). Your number is NEVER shown to friends or raw in chat."*), range slider writing strictly to `trip_participants.budgetMaxPrivate`, and non-revealing group target range indicator.
  - **Turn 5 (Vibe & Dietary Chips):** Multi-select pill chips (`Relax & Coastal`, `Balanced Pace`, `Vegetarian`, `Wine & Foodie`, `+ Add restriction`).
  - **Completion Card (*"You are all set!"*):** Consensus status pill (`"Consensus Updated · 5/5 Onboarded!"`), 4-stat summary (Your Dates + % match, Your Pick, Budget Vault: Encrypted, Dietary), **Preview of Group-Visible Intro Card** (confirming budget is hidden), *"Copy My Invite Summary"*, and *"Go to Trip Workspace & Live Dashboard →"* CTA.
- **Persistent Bottom Refine Chat Bar:** Allows natural-language tweaks (`"Ask Facie to update availability or budget..."`) that instantly re-sync group consensus.
- **Session Protection & Auth-on-Write:** Unauthenticated selections persist in `sessionStorage` until final submission/sync prompts Convex Auth v2.

### Epic 3: Dashboard Space, Consensus Engine & Offline Itinerary Generator
*Detailed Specification:* [docs/tech/dashboard_workspace_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/dashboard_workspace_plan.md)
- **Dashboard Home (`/dashboard`):** Active/Upcoming & Past Journeys cards, segment tabs, search, milestone progress, and archive exports.
- **5-Tab Trip Room Workspace (`/dashboard/rooms/[slug]/*`):** Left persistent sidebar, dual-row sticky header (`Overview`, `Participants`, `Transport`, `Schedule`, `Bookings`), paired across every tab with the persistent right-hand **Facie AI Co-Organizer Chat, Inline Consensus Polls & Shared Ledger Rail**.
- **Consensus & Privacy Controls:** Date overlap readiness, Floor-Bound Budget Rule ($N \le 4$), 72h deadlock countdown & organizer succession, and **strict server-side masking of other members' `budgetMaxPrivate`** on the Participants roster.
- **Curated Itinerary & Offline Day View:** 7-day expandable cards with POI freshness markers (TTL $\le 72$h), `.ics` calendar sync, printable PDF export, corridor route map, and Service Worker IndexedDB caching for offline access abroad.
- **Schema Extensions:** Adds `bookings`, `transport_legs`, `polls`, and `trip_milestones` tables in Convex (see §4 of the Dashboard Space Plan).

### Epic 4: Affiliate Booking Cards & Edge Tracking
- **Smart Cards:** Renders in-chat cards for flights, accommodations, and activities with pricing and FTC disclosures.
- **Edge Redirect Router:** `facie.to/go/:dealId` logs click events asynchronously to Convex, attaches affiliate tags, and executes an HTTP 302 redirect directly in the native browser.

### Epic 5: Manual Ledger, Disputes & Two-Phase Settlement
- **Quick Logging:** Payer types *"€140 for seafood dinner"*, optionally attaches a receipt photo via mobile browser camera `<input type="file" capture="environment">`.
- **RBAC Governance:** Only payer or organizer can edit/delete. Tagged members can tap *"Dispute Split"*.
- **Mid-Trip Departure:** Members leaving early receive a `leftAt` timestamp and are excluded from subsequent expenses.
- **Two-Phase Settlement:**
  - Debtor clicks `facie.to/pay/:id` $\rightarrow$ redirects to Revolut/Venmo/Wise $\rightarrow$ clicks *"Mark as Paid"*.
  - State changes to `pending_confirmation`.
  - Creditor clicks *"Confirm Received"* $\rightarrow$ state updates to `confirmed_received` and clears the balance.

---

## 4. Sprint Breakdown (Weeks 7–16)

| Sprint | Focus | Deliverables |
| :--- | :--- | :--- |
| **Sprint 1 (Wk 7–8)** | **Core Shell, Tokens & Main Expanding Setup (`/`)** | Next.js PWA shell + prototype design tokens, Convex EU schema (`trips`, `trip_participants`, scoped `messages`), Convex Auth v2, `/` hero-to-full-height 5-turn organizer stream, and bottom refine bar. |
| **Sprint 2 (Wk 9–10)** | **Invite Expanding Onboarding (`/join/[slug]`)** | Shared Generative UI widgets (`CalendarWindowPicker`, `DestinationCardGrid`, `BudgetVaultCard`, `VibeChipSelector`), host note hero card, 5-turn invitee stream, `sessionStorage` guest persistence, and group intro preview. |
| **Sprint 3 (Wk 11–12)** | **Trip Workspace, Consensus & Itinerary** | Group workspace dashboard, date overlap heatmap, floor-bound budget engine, 72h tie-break workflow, AI itinerary generator, and offline Service Worker caching. |
| **Sprint 4 (Wk 13–14)** | **Ledger & Settlement** | Manual expense logging, camera upload, debt simplification, dispute flagging, two-phase settlement, and payment app deep links. |
| **Sprint 5 (Wk 15–16)** | **Affiliate & CI Evals** | `facie.to/go` edge redirect, booking cards, FTC disclosures, funnel telemetry, and CI golden-set pass. |

---

## 5. Phase 1 Exit Criteria (Production Beta Gates)

Before opening to public traffic, Phase 1 must achieve the following across 10 real beta trips:
- [ ] Join rate on invite links $\ge 60\%$.
- [ ] Conversational onboarding completion rate within 48h $\ge 80\%$.
- [ ] Trips reaching consensus $\ge 70\%$.
- [ ] Itinerary approval rate $\ge 60\%$.
- [ ] At least one affiliate booking click recorded on $\ge 50\%$ of trips, with realized bookings on $\ge 15\%$.
- [ ] Median LLM + API cost per trip $\le \$20.00$.
- [ ] Zero private budget numbers leaked into public chat or public trip subscription payloads.
