---
name: code-review
description: >-
  Performs a structured code review for the Facie Travel codebase validating ESLint
  compliance, TypeScript safety, SOLID architectural principles, domain edge cases,
  and privacy guardrails. Use when the user asks to review code, audit a PR/branch,
  check SOLID principles, validate edge cases, or run pre-merge quality checks.
---

# Facie Code Review Skill

Run a deterministic, 4-gate review covering automated linting/types/tests, SOLID
design quality, and domain/UI edge cases before approving or merging changes.

## Scope Discovery

1. Identify target files:
   - If the user named specific files or directories, scope the review to those paths.
   - Otherwise, inspect changed files via `git status --short` and `git diff --name-only`
     (or `git diff --name-only HEAD~1` if the working tree is clean).
2. Read the changed files in full (not just diff hunks) when evaluating SOLID coupling
   or cross-module invariants.

## Review Workflow

### Gate 1 — Automated Checks (ESLint, Types, Tests, Static Heuristics)

Run the bundled verification script first:

```bash
bash .agents/skills/code-review/scripts/run-checks.sh
```

To target specific files for ESLint only:

```bash
npx eslint <path1> <path2>
```

Do **not** report findings as "passed" unless this script exits `0` or every warning/error
is explicitly documented in the review output.

### Gate 2 — SOLID Principles Audit

Load [SOLID Checklist](./references/solid-checklist.md) and evaluate each changed module
against:
- **S (Single Responsibility):** Separate UI rendering, state/Convex IO, and pure business math.
- **O (Open/Closed):** Extensible registries/maps/strategy hooks rather than growing `if/else` chains.
- **L (Liskov Substitution):** Subtypes, adapter implementations, and shared component modes (`organizer` vs `invitee`) honor identical contracts without surprising throws or silently dropped props.
- **I (Interface Segregation):** Narrow prop/argument types (`Pick<TripParticipant, ...>`) instead of passing monolithic `TripRoom` objects everywhere.
- **D (Dependency Inversion):** Domain logic in `src/lib/` depends on pure interfaces, never on `window`, `localStorage`, React hooks, or concrete external SDKs.

### Gate 3 — Edge Cases & Facie Domain Guardrails

Load [Edge Cases Checklist](./references/edge-cases-checklist.md) and verify:
- **Privacy & Security:** `budgetMaxPrivate` never leaks into public `trips`, chat text, or non-self roster cards; `assertRoomAccess()` guards every trip-scoped Convex query/mutation; PAN strings redacted; untrusted pasted content cannot invoke mutations.
- **Boundary Math:** `N = 0`, `N = 1`, `N <= 4` floor-bound rule, floating-point penny rounding in `simplifyDebts`, mid-trip departures (`leftAt`), disputed expenses, empty arrays.
- **Browser / PWA Edge Cases:** SSR `window` guards, `localStorage`/`sessionStorage` quota/private-mode `try/catch`, Safari `<dialog closedby>` fallback, offline connectivity, reduced motion, timezone consistency.

### Gate 4 — Severity-Ranked Review Report

Report findings grouped strictly by severity. Omit empty categories except to note zero blockers.

| Severity | Meaning | Merge Action |
| :--- | :--- | :--- |
| **CRITICAL** | Privacy leak, auth bypass, data corruption, money-math bug, or failing ESLint error / TS error / test. | **Block merge** — fix immediately. |
| **MAJOR** | SOLID violation causing tight coupling, unhandled boundary/null edge case, or broken offline/mobile fallback. | **Request changes** before merge. |
| **MINOR** | Maintainability polish, ESLint warnings (`complexity`, `max-lines-per-function`), minor duplication. | **Optional / follow-up**. |

For every finding include:
1. Exact file link with line numbers (`[file.ts](file:///abs/path#L10-L25)`).
2. Rule violated (`ESLint`, `SRP/OCP/LSP/ISP/DIP`, or `Edge Case`).
3. Concrete failure scenario and a minimal, actionable fix.

Conclude with a clear verdict: **APPROVE**, **APPROVE WITH MINOR COMMENTS**, or **CHANGES REQUESTED**.
