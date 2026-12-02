# Phase 0: Validation & Platform Technical Spikes

**Parent Plan:** [Plan.MD](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/tech/Plan.MD)  
**Timeline:** Weeks 1–6  
**Primary Goal:** Prove core technical hypotheses, eliminate architectural failure modes, and test 20 real travel groups before building production features.

---

## 1. Technical Spikes (Weeks 1–2)

Before production code is written, five critical technical spikes must pass their kill criteria.

```mermaid
flowchart TD
    A["Phase 0 Technical Spikes"] --> S1["Spike 1: PWA Offline Cache\n(Next.js + Workbox / Serwist)"]
    A --> S2["Spike 2: PWA Camera Capture\n(Direct upload to Convex Storage)"]
    A --> S3["Spike 3: Web Push Delivery\n(VAPID across iOS 16.4+ & Android)"]
    A --> S4["Spike 4: Convex Node Action AI Streaming\n(Vercel AI Gateway -> useQuery UI)"]
    A --> S5["Spike 5: Edge Affiliate Redirect\n(facie.to/go cookie persistence)"]
```

### Spike 1: PWA Service Worker & Offline Itinerary Cache
- **Objective:** Verify that a Next.js PWA can cache and render a full multi-day itinerary when mobile data and Wi-Fi are completely disabled (simulating overseas roaming).
- **Implementation:** Next.js + Serwist / `@ducanh2912/next-pwa` with CacheFirst strategy for static assets and StaleWhileRevalidate for trip itinerary queries stored in IndexedDB.
- **Pass Criteria:** Device put into Airplane Mode can launch the PWA and smoothly browse a 7-day itinerary with maps and address details.

### Spike 2: Mobile Browser Camera Capture & Direct Storage Upload
- **Objective:** Verify that mobile Safari and Chrome can launch the camera, snap a high-resolution receipt photo, and upload directly to private Convex storage via presigned URLs without crashing mobile memory.
- **Implementation:** HTML5 `<input type="file" accept="image/*" capture="environment">` with client-side canvas downsampling (max 2048px width) and direct `fetch(presignedUrl, { method: "POST", body: blob })`.
- **Pass Criteria:** A 12MP camera photo taken on an iPhone and Android device uploads and returns a valid Convex `fileId` in $<3$ seconds over simulated 4G.

### Spike 3: Cross-Platform Web Push Notification Setup
- **Objective:** Validate Web Push notifications using the VAPID protocol on desktop Chrome, Android Chrome, and iOS Safari (iOS 16.4+ "Add to Home Screen").
- **Implementation:** Web Push service worker listener `self.addEventListener('push', ...)` receiving payloads triggered from a Convex Node.js action via `web-push` npm package.
- **Pass Criteria:** Test push triggered from Convex action arrives as a system notification on iOS and Android devices, successfully deep-linking into `/room/:id`.

### Spike 4: Convex AI Streaming with Vercel AI Gateway
- **Objective:** Verify end-to-end token streaming from Vercel AI Gateway through a Convex action to the client UI without timeouts.
- **Implementation:** Convex action invoking Vercel AI SDK `streamText` targeting a virtual model (Gemini 2.0 Flash / Pro) with chunk updates streamed into a temporary Convex document or client subscription.
- **Pass Criteria:** First token renders in client UI in $<800$ms; full 500-word itinerary stream completes without socket disconnects.

### Spike 5: Edge Affiliate Redirect & Cookie Persistence
- **Objective:** Ensure affiliate redirection via `facie.to/go/:dealId` logs click attribution at the Vercel edge and successfully lands on partner domains (Booking.com, Duffel) with affiliate cookies and existing partner sessions intact.
- **Implementation:** Next.js Edge Route Handler reading `dealId`, sending async telemetry to Convex, and returning HTTP 302 with tracking query params.
- **Pass Criteria:** In normal mobile Safari and Chrome, clicking a test booking redirect keeps the user logged into their personal Booking.com account while stamping affiliate partner cookies.

---

## 2. Beta Discovery & Eval Golden Set (Weeks 3–6)

1. **20 Travel Group Beta Testing:**
   - Recruit 20 real travel groups planning actual vacations (4–8 people per group).
   - Test the interactive HTML prototypes directly with groups:
     - Organizer expanding setup flow ([docs/prototype/main/main.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/main/main.html)): hero prompt $\rightarrow$ full-height 5-turn conversational onboarding + bottom refine bar.
     - Invitee expanding alignment flow ([docs/prototype/invite/invite.html](file:///Users/dmitrijkabakov/Work/ThirdParty/ReactApp/Facie%20Planner/docs/prototype/invite/invite.html)): host note card $\rightarrow$ full-height 5-turn conversational voting & private budget vault.
     - Plus date overlap heatmap, static booking card clicks, and manual expense splitting.
   - Record screen sessions and transcribe user friction points.
2. **Eval Golden Set v1 Creation:**
   - Extract 30 real-world group chat transcripts and edge cases into an automated CI regression harness.
   - Include test suites for: (1) date extraction accuracy, (2) floor-bound budget calculations, (3) prompt injection quarantine, (4) debt simplification math.

---

## 3. Phase 0 Exit Criteria (Kill Gates)

All of the following gates must be satisfied to advance to Phase 1:
- [ ] All 5 technical spikes pass their defined criteria on physical iOS and Android hardware.
- [ ] $\ge 15$ of 20 beta test groups confirm they prefer the conversational consensus card over WhatsApp + Google Sheets.
- [ ] Affiliate accounts confirmed and tracking IDs assigned for Duffel, Booking.com, and GetYourGuide.
- [ ] Golden-set eval runner executes in GitHub Actions CI with $100\%$ pass rate on deterministic math and privacy boundary checks.
