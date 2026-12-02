# Phase 3: Scale & Direct Booking Monetization

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Timeline:** Weeks 29+  
**Primary Goal:** Transition high-converting verticals to white-label in-app checkout, activate the compounding recommendation engine, launch regional payment matrices, and scale acquisition via programmatic SEO.

---

## 1. White-Label In-App Checkout (Duffel)

When a group demonstrates high booking intent, redirecting out to third-party travel websites introduces leakage (users getting distracted, finding alternative flights, or losing tracking cookies).

```mermaid
flowchart TD
    A["Trip Approved Itinerary"] --> B["Select Flight Deal in Chat"]
    B --> C{"Check Margin & Partner"}
    C -->|"Standard Affiliate"| D["facie.to/go Redirect Out\n(3-5% Commission)"]
    C -->|"Duffel White-Label"| E["In-App Native Passenger Checkout\n(Direct Ticketing + Ancillaries)"]
    E --> F["Higher Take Rate (7-10% Margin)\n+ Zero Cookie Leakage"]
```

- **In-App Passenger Details:** Pre-populates passport, full name, and birth dates from participant profiles.
- **Direct Ticketing API:** Issues tickets directly through Duffel API, capturing commission on the transaction without relying on third-party cookie attribution.

---

## 2. Compounding Recommendation Engine (Post-Trip Loop)

- **Post-Trip Review Capture:** 24 hours after trip return date, the agent requests quick 1-tap emoji/star ratings on booked hotels, villas, and activities.
- **Social Graph Preferences:** Positive ratings feed a vector similarity database in Convex. When the same group (or an overlapping cohort) initiates a new trip brief (*"Same crew next summer?"*), recommendations are weighted by historical cohort satisfaction.

---

## 3. Regional Payment Handle Matrices

To support frictionless international debt settlement, the `facie.to/pay/:id` payment router adapts dynamically to user geographic locales:

| Region | Primary Payment Deep Links Supported |
| :--- | :--- |
| **European Union (EU)** | Revolut (`revolut.me/`), Wise (`wise.com/pay/`), IBAN copy, PayPal.me |
| **United States & Canada** | Venmo (`venmo://paycharge`), Cash App (`cash.app/$`), Zelle instructions, PayPal |
| **United Kingdom (UK)** | Monzo (`monzo.me/`), Revolut, Faster Payments deep links |

---

## 4. Programmatic SEO Engine

- **Destination Guide Generation:** Automated pipeline generating static Next.js landing pages for long-tail search queries (e.g., `facie.name/plan/group-trip-to-sicily-in-october`).
- **Interactive Itinerary Previews:** Visitors can view sample AI itineraries and tap *"Plan this trip with friends"*, instantly cloning the plan into a new room.

---

## 5. Phase 3 Exit Criteria

- [ ] In-app white-label checkout generating $\ge 25\%$ higher net margin per converting trip than pure affiliate outlinks.
- [ ] 12-month rebook rate among beta cohort groups reaches $\ge 25\%$.
- [ ] Organic SEO landing pages generating $\ge 20\%$ of monthly new room creations.
- [ ] Full legal and regulatory review completed for white-label ticketing.
