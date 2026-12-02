# Phase 2: Richness & Automation

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Timeline:** Weeks 17–28  
**Primary Goal:** Automate receipt parsing via multimodal vision OCR, introduce live travel inventory search, activate price-drop watchers with Web Push, and add multi-currency live FX.

---

## 1. Multimodal Receipt OCR Pipeline

In Phase 2, manual expense entry is augmented by automated receipt scanning with interactive validation:

```mermaid
flowchart TD
    A["Camera Capture\n(PWA HTML5 Input)"] --> B["Upload to Convex Private Storage\n(Presigned URL)"]
    B --> C["Node.js Action: Preprocessing\n(Auto-rotate, contrast, PAN regex redaction)"]
    C --> D["Vercel AI Gateway: Vision Model\n(Structured JSON extraction)"]
    D --> E{"Line-item confidence\n≥ 95%?"}
    E -->|"Yes"| F["Draft expense card rendered in chat\n(Payer one-tap confirm)"]
    E -->|"No (< 95%)"| G["Interactive editable receipt card\n(Prompts user to review highlighted line)"]
    F & G --> H["Commit to Expenses Table & Ledger"]
```

### Safety & Accuracy Rules
1. **Never Auto-Commit Unchecked Data:** If the vision model's confidence on any extracted price, tax, or total is $<95\%$, the item is held in a draft state and renders an interactive review card.
2. **Card PAN Redaction:** Any string matching Luhn-valid 13–19 digit credit card patterns is scrubbed before writing to storage or the database.
3. **Receipt Storage Policy:** Raw receipt images are retained in Convex private storage for 24 months, after which images are automatically purged while maintaining ledger transaction records.

---

## 2. Live Travel API Integration (Duffel & Beds24)

Moving from static affiliate links to dynamic, in-card search and availability:

```mermaid
flowchart LR
    A["Trip Destination & Dates Locked"] --> B["Convex Action: Duffel Flight Search"]
    A --> C["Convex Action: Beds24 Lodging Search"]
    B --> D["In-Card Live Pricing Display"]
    C --> D
    D --> E["facie.to/go/:dealId\n(Outlink to Checkout)"]
```

- **Flight Search:** Direct API calls to Duffel search endpoints for confirmed group dates and origin airports. Displays nonstop vs layover options and group baggage allowances.
- **Accommodation Aggregation:** Beds24 / Booking API integration fetching villas and boutique apartments that match group size ($N$). Emphasizes group cost-saving comparisons (*"Villa with 4 bedrooms saves $180 vs 3 hotel rooms"*).

---

## 3. Price-Drop Watchers & Web Push Crons

- **Price-Drop Monitor Cron:** Scheduled Convex cron runs every 12 hours for active planning trips, querying Duffel and accommodation APIs for tracked routes.
- **Trigger Condition:** If a flight or hotel price decreases by $\ge 8\%$, the agent posts a notification card in the room chat and dispatches a Web Push alert to members who haven't booked yet.
- **Flight Status Alerts:** On the day of departure, parses forwarded flight numbers to deliver live gate and delay alerts via Web Push.

---

## 4. Multi-Currency Ledger & Live FX

- **Live FX Conversion:** Integrates European Central Bank (ECB) reference rates updated daily.
- **Immutable Entry Rate:** When an expense is incurred in a foreign currency (e.g. JPY, GBP), the rate at entry time is recorded immutably on the `expenses` record.
- **Settlement Resolution:** All balances resolve in the trip's base reference currency, displaying both original and converted amounts on the debt settlement card.

---

## 5. Phase 2 Exit Criteria

- [ ] Receipt OCR achieves $\ge 95\%$ line-item accuracy on a human-verified sample of 100 diverse receipts.
- [ ] Live travel search cards active in $\ge 30\%$ of planning rooms.
- [ ] Price-drop alerts demonstrate $\ge 15\%$ click-through rate to partner booking pages.
- [ ] Multi-currency conversion successfully clears balances without rounding or floating-point discrepancy.
