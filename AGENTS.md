# Facie Travel — Workspace Engineering Rules

These rules apply across the entire **Facie Travel** repository (`facie.name` / `facie.to`).

## 1. Platform & Architectural Invariants
- **PWA-Only Architecture:** Next.js 15 App Router PWA + Tailwind CSS v4 + Convex (`aws-eu-west-1`) + Vercel AI Gateway. Do not introduce React Native, Expo, or native app wrappers.
- **Non-Custodial Financial Boundary:** Facie never holds, escrows, or processes user funds. All peer-to-peer settlements redirect to external payment apps via `facie.to/pay/:settlementId` and track status via the two-phase state machine (`pending` -> `pending_confirmation` -> `confirmed_received`).
- **Affiliate Cookie Integrity:** All partner booking outlinks route through Edge `facie.to/go/:dealId` (`src/app/api/go/[dealId]/route.ts`) in the native browser context so partner cookies and login sessions persist. Never cache `/api/*` in `public/sw.js`.
- **Unified Expanding Conversational UX:** Both `/` (organizer setup) and `/join/[slug]` (invitee 60-second alignment) use a compact hero that expands into a single unified step-by-step conversational agent dialog where every step, inline Generative UI widget, and shareable room link / consensus card renders progressively in the same dialog area.

## 2. Privacy & Security Guardrails (CRITICAL)
- **Private Budget Isolation (`Self + AI Only`):** `budgetMaxPrivate` MUST NEVER be stored in public `trips` rows, printed in room chat, stamped onto wildcard destination cards, or exposed for other participants. Always run `maskRosterForViewer()` / `maskParticipantBudgets()` before rendering or returning participant lists.
- **Closed User Group (CUG) Rate Isolation (Nuitee / LiteAPI):** Live LiteAPI / Nuitee CUG hotel rates MUST ONLY be fetched via authenticated, room-scoped Convex endpoints (`assertRoomAccess`) and rendered strictly inside authenticated trip rooms (`/dashboard/rooms/[slug]/*`). NEVER expose CUG rates on public/unauthenticated routes (`/`, `/join/[slug]`, `/j/[code]`, or future public SEO guides), unauthenticated API endpoints, or public emails/previews.
- **PAN Redaction:** Scrub potential 13–19 digit payment card numbers via `redactCardPanStrings()` before persisting or displaying user chat messages, expense descriptions, dispute notes, or OCR text.
- **No Untrusted Auto-Mutations:** Free-form chat prose or pasted external text MUST NOT mutate the financial ledger. Expense logging from chat requires an explicit command (`/paid` or `/expense`) or interactive user confirmation card, with `amount > 0 && Number.isFinite(amount)`.
- **XSS & Redirect Safety:** Never use `dangerouslySetInnerHTML`. Validate and encode (`encodeURIComponent`) all dynamic URL/redirect parameters, and enforce exact host matching on `facie.to` in middleware.

## 3. Domain Math & Governance Invariants
- **Floor-Bound Budget Rule:** For small groups (`N <= 4`) or high budget divergence (`max > min * 1.45`), always anchor `feasibleCapPerPerson` to `min(budgetMaxPrivate)` so lower-budget travelers are never priced out. Ensure `targetBandMin <= targetBandMax` even for low-budget trips (`minCap < 200`).
- **Penny-Conserving Ledger Math:** Compute expense splits and debt simplification in integer minor units (cents) with deterministic remainder distribution so `sum(netBalance) === 0`. Exclude `disputed` expenses and participants who departed before `incurredAt` (`leftAt < expense.incurredAt`), deduplicate `taggedParticipantIds`, and preserve exact `€0.01` balances.
- **RBAC:** Only debtors or organizers may mark a transfer `pending_confirmation`; only creditors or organizers may mark it `confirmed_received`. Only payers or organizers may resolve disputed expenses.

## 4. Documentation-First Workflow (MANDATORY)
- **Document Before Building:** Before implementing any new feature, architectural change, affiliate/partner integration, or ops cutover, record the scope, design decisions, env vars/IDs, and verification steps in the appropriate `docs/tech/` document ([Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD), [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md), [affiliate-programs-tracker.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/affiliate-programs-tracker.md), or a focused spec).
- **Sync Every Shipped Step:** Update `docs/tech/Plan.MD`, `docs/tech/step_by_step_implementation_plan.md`, `.env.example` (for any env var changes), and living trackers (such as `docs/tech/affiliate-programs-tracker.md`) in the same task/commit whenever a step ships, changes direction, or is rolled back.
- **Documentation Hygiene:** Keep `docs/tech/` focused on active/upcoming work and living trackers; archive or remove completed one-off implementation specs once superseded so docs never drift from production.

## 5. SOLID & Code Quality Gates
- **Mandatory Pre-Commit & Pre-Deploy Code Review:** Before committing or pushing/deploying ANY code change, ALWAYS perform the full 4-gate `.agents/skills/code-review/SKILL.md` review on the staged/modified diff:
  1. Run `bash .agents/skills/code-review/scripts/run-checks.sh` — it must exit `0` with **0 ESLint errors, 0 ESLint warnings**, `tsc --noEmit` 0 errors, and all Vitest tests passing.
  2. Audit changed files against SOLID (`SRP`, `OCP`, `LSP`, `ISP`, `DIP`), privacy/security guardrails, and domain/browser edge cases.
  3. Fix all **CRITICAL** and **MAJOR** findings *before* committing and deploying, then re-verify `run-checks.sh`.
- **ESLint Structural Limits:** Keep functions `<= 220` lines, cyclomatic complexity `<= 18`, and zero explicit `any`. Extract pure domain logic into `src/lib/*.ts` and decompose large pages/modals into focused subcomponents.
