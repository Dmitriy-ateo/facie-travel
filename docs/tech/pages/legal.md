# EU Legal, Privacy, Terms & Imprint (`/privacy`, `/terms`, `/imprint`)

**Routes:** `/privacy` ([privacy/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/privacy/page.tsx)) · `/terms` ([terms/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/terms/page.tsx)) · `/imprint` ([imprint/page.tsx](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/app/imprint/page.tsx))  
**Primary Modules:** [legal-content.ts](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/src/lib/legal-content.ts), `CookieConsentManager`  
**Back to Index:** [step_by_step_implementation_plan.md](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/step_by_step_implementation_plan.md)

---

## Description

Public legal, regulatory, affiliate-disclosure, and GDPR transparency pages for Facie Travel (`facie.name` / `facie.to`).

## Core User Goals

1. **Identify the legal operator cleanly** on `/imprint` (Slovenian `s.p.` operator & contact details).
2. **Understand how Facie works financially** on `/terms` (planning tool, strictly non-custodial settlements, FTC/partner disclosures, and Closed User Group rate rules).
3. **Verify how private budgets, AI prompts, cookies, and SSO data are handled** on `/privacy`, and locate self-service GDPR Export / Delete controls.

---

## Current Production State

- Full `/imprint`, `/terms`, and `/privacy` routes backed by structured sections in `src/lib/legal-content.ts`.
- Explicitly covers:
  - Convex (`aws-eu-west-1`), Vercel & Vercel AI Gateway, Resend OTP delivery.
  - Affiliate partners (**Travelpayouts**, **Awin**, **Simbye**, **Klook**, **Booking.com**, etc.) and consent-gated `tpembars.com` script via `<CookieConsentManager />`.
  - **LiteAPI / Nuitee Closed User Group (CUG)** rate non-redistribution terms in `/terms` and **Single Sign-On (SSO)** member data handoff disclosure (`stays.facie.name`) in `/privacy`.

## Planned Improvements

- Keep processor & partner lists automatically synced whenever new Awin, CJ, or Duffel integrations go live.
- Add direct cookie-settings trigger link inside legal pages for one-click ePrivacy withdrawal.

## Guardrails

- **No Untracked Scripts:** Third-party affiliate scripts remain blocked unless explicit EU cookie consent is granted.
- **Policy Sync Gate:** Any partner onboarding change (CUG, SSO, or new affiliate network) must update `legal-content.ts` in the same commit.
