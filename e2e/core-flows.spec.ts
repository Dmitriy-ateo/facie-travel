import { expect, test } from "@playwright/test";

test.describe("Facie Travel Core E2E Flows", () => {
  test("gates /dashboard behind Email + 6-digit OTP and unlocks workspace after verification", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /sign in to access your trip rooms/i })
    ).toBeVisible();

    await page.getByLabel("Email address").fill("dmitri@facie.name");
    await page.getByRole("button", { name: /send 6-digit login code/i }).click();

    await page.getByLabel("6-digit verification code").fill("123456");
    await page.getByRole("button", { name: /verify & open dashboard/i }).click();

    await expect(page.getByRole("searchbox", { name: /search trips/i })).toBeVisible();
  });

  test("organizer agent walks Where -> When -> Who -> Budget -> inline Email+OTP -> Room Link", async ({
    page,
  }) => {
    await page.route("**/api/agent/setup", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "X-Facie-Setup-Source": "gateway" },
        body: JSON.stringify({
          title: "Mediterranean Autumn Escape",
          slug: "med-escape-123",
          windows: [
            {
              id: "win_1",
              label: "Window 1: Oct 10–19 (9 nights)",
              start: "2026-10-10",
              end: "2026-10-19",
              timezone: "CET",
              locked: true,
            },
          ],
          destinations: [
            {
              id: "dest_1",
              name: "Sicily, Italy",
              subRegion: "Taormina & Noto",
              highlightIcon: "sunny",
              highlightText: "23°C sea temp",
              summaryLine: "Coastal markets & direct flights",
              estimatedCostPerPerson: 1100,
              fitLabel: "Top Match",
              votes: 0,
              aiSuggested: true,
            },
          ],
          budgetRange: { min: 950, max: 1200, currency: "EUR" },
          groupSize: 5,
          vibeTags: ["Beach & Coastal", "Food & Wine"],
          dateNote: "Mapped October dates.",
        }),
      });
    });

    await page.goto("/");

    await page.getByRole("button", { name: /warm beach in october/i }).click();
    await expect(page.getByRole("button", { name: /confirm destinations/i })).toBeVisible();

    await page.getByRole("button", { name: /confirm destinations/i }).click();
    await expect(page.getByRole("button", { name: /confirm dates/i })).toBeVisible();

    await page.getByRole("button", { name: /confirm dates/i }).click();
    await expect(page.getByRole("button", { name: /confirm crew & vibe/i })).toBeVisible();

    await page.getByRole("button", { name: /confirm crew & vibe/i }).click();
    await expect(
      page.getByRole("button", { name: /create trip room & invite link/i })
    ).toBeVisible();

    // Unauthenticated user is prompted inline for Email + 6-digit OTP before room creation
    await page.getByRole("button", { name: /create trip room & invite link/i }).click();
    await page.getByLabel("Email address").fill("organizer@facie.name");
    await page.getByRole("button", { name: /send 6-digit login code/i }).click();
    await page.getByLabel("6-digit verification code").fill("654321");
    await page.getByRole("button", { name: /verify & create trip room/i }).click();

    await expect(page.getByText(/your trip room is ready to share/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /copy invite link/i })).toBeVisible();
  });

  test("invitee 60s alignment walks Dates -> Places -> Private Budget -> Vibe -> inline OTP -> Joined", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "facie_travel_rooms_v2",
        JSON.stringify([
          {
            slug: "med-escape-123",
            title: "Mediterranean Autumn Escape",
            regionLabel: "Sicily",
            locationSummary: "Sicily, Italy",
            dateRangeLabel: "Oct 10–19, 2026",
            nightsCount: 9,
            synopsis: "Test trip",
            coverGradient: "from-[#1c5e56] via-[#006b5d] to-[#a13e27]",
            organizerId: "org_1",
            organizerName: "Organizer",
            hostNote: "Join our trip!",
            expectedGroupSize: 4,
            status: "onboarding",
            currency: "EUR",
            tripBriefPrompt: "Beach trip",
            candidateWindows: [
              {
                id: "win_1",
                label: "Window 1: Oct 10–19 (9 nights)",
                start: "2026-10-10",
                end: "2026-10-19",
                timezone: "CET",
                locked: true,
              },
            ],
            destinationCandidates: [
              {
                id: "dest_1",
                name: "Sicily, Italy",
                subRegion: "Taormina & Noto",
                highlightIcon: "sunny",
                highlightText: "23°C sea temp",
                summaryLine: "Coastal markets & direct flights",
                estimatedCostPerPerson: 1100,
                fitLabel: "Top Match",
                votes: 1,
                aiSuggested: true,
              },
            ],
            allowDestinationWriteIns: true,
            budgetRule: {
              mode: "floor_bound",
              currency: "EUR",
              targetRangeMin: 950,
              targetRangeMax: 1200,
              floorCapComputed: 1200,
              decisionWindowHours: 72,
            },
            participants: [],
            itinerary: [],
            bookings: [],
            transportLegs: [],
            polls: [],
            milestones: [],
            expenses: [],
            settlements: [],
            messages: [],
          },
        ])
      );
    });

    await page.goto("/join/med-escape-123");

    await page.getByLabel("Your name").fill("Elena Martinez");
    await page.getByLabel("Your email").fill("elena@facie.name");
    await page.getByRole("button", { name: /start 60s alignment/i }).click();
    await page.getByRole("button", { name: /confirm dates/i }).click();
    await page.getByRole("button", { name: /confirm destination picks/i }).click();
    await page.getByRole("button", { name: /lock private cap/i }).click();
    await page.getByRole("button", { name: /finish & join trip room/i }).click();

    // Inline Email + OTP step appears before submitting response
    await page.getByRole("button", { name: /send 6-digit login code/i }).click();
    await page.getByLabel("6-digit verification code").fill("112233");
    await page.getByRole("button", { name: /verify & join trip room/i }).click();

    await expect(page.getByText(/welcome to the trip room/i)).toBeVisible();
    await expect(page.getByText("Encrypted", { exact: true })).toBeVisible();

    // After verification the invitee is persisted and auto-redirected into the room
    await expect(page).toHaveURL(/\/dashboard\/rooms\/med-escape-123$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mediterranean Autumn Escape");
  });
});
