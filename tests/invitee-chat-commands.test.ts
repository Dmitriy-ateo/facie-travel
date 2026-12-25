import { describe, expect, it } from "vitest";
import { parseInviteeAgentCommand } from "@/lib/invitee-chat-commands";
import type { DestinationCandidate, TravelWindow } from "@/lib/types";

const WINDOWS: TravelWindow[] = [
  {
    id: "win_1",
    label: "Window 1: Oct 10–17 (7 nights)",
    start: "2026-10-10",
    end: "2026-10-17",
    timezone: "CET",
    locked: true,
  },
  {
    id: "win_2",
    label: "Window 2: Oct 20–27 (7 nights)",
    start: "2026-10-20",
    end: "2026-10-27",
    timezone: "CET",
    locked: false,
  },
];

const DESTS: DestinationCandidate[] = [
  {
    id: "d1",
    name: "Fuerteventura",
    subRegion: "Canary Islands",
    highlightIcon: "sunny",
    highlightText: "Warm sun",
    summaryLine: "Golden beaches",
    estimatedCostPerPerson: 950,
    fitLabel: "Top Match",
    votes: 3,
    aiSuggested: true,
  },
  {
    id: "d2",
    name: "Paphos",
    subRegion: "Cyprus",
    highlightIcon: "waves",
    highlightText: "Warm sea",
    summaryLine: "Coastal trails",
    estimatedCostPerPerson: 1050,
    fitLabel: "Alternative",
    votes: 2,
    aiSuggested: true,
  },
];

describe("parseInviteeAgentCommand", () => {
  it("parses date ranges like 'from 8 till 14'", () => {
    const cmd = parseInviteeAgentCommand({
      text: "change dates from 8 till 14",
      windows: WINDOWS,
      currentDays: [10, 11, 12, 13, 14, 15, 16, 17],
      destinations: DESTS,
      currentBudget: 1000,
      currency: "EUR",
    });
    expect(cmd).toEqual({
      type: "set_dates",
      days: [8, 9, 10, 11, 12, 13, 14],
      reply: "Updated your available dates to Oct 8–14!",
    });
  });

  it("parses relative day shifts and window selection", () => {
    const shifted = parseInviteeAgentCommand({
      text: "shift 2 days later",
      windows: WINDOWS,
      currentDays: [10, 11, 12, 13, 14],
      destinations: DESTS,
      currentBudget: 1000,
      currency: "EUR",
    });
    expect(shifted?.type).toBe("set_dates");
    if (shifted?.type === "set_dates") {
      expect(shifted.days).toEqual([12, 13, 14, 15, 16]);
    }

    const win2 = parseInviteeAgentCommand({
      text: "pick window 2",
      windows: WINDOWS,
      currentDays: [10, 11, 12],
      destinations: DESTS,
      currentBudget: 1000,
      currency: "EUR",
    });
    expect(win2?.type).toBe("set_dates");
    if (win2?.type === "set_dates") {
      expect(win2.days).toEqual([20, 21, 22, 23, 24, 25, 26, 27]);
    }
  });

  it("explains clearly when asked for a month outside the organizer poll", () => {
    const cmd = parseInviteeAgentCommand({
      text: "Move to November",
      windows: WINDOWS,
      currentDays: [10, 11, 12],
      destinations: DESTS,
      currentBudget: 1000,
      currency: "EUR",
    });
    expect(cmd?.type).toBe("date_outside_poll");
  });

  it("parses private budget updates and destination votes locally", () => {
    const budget = parseInviteeAgentCommand({
      text: "set max budget to €1,200",
      windows: WINDOWS,
      currentDays: [10, 11, 12],
      destinations: DESTS,
      currentBudget: 950,
      currency: "EUR",
    });
    expect(budget?.type).toBe("set_budget");
    if (budget?.type === "set_budget") expect(budget.budgetMax).toBe(1200);

    const vote = parseInviteeAgentCommand({
      text: "love Paphos",
      windows: WINDOWS,
      currentDays: [10, 11, 12],
      destinations: DESTS,
      currentBudget: 950,
      currency: "EUR",
    });
    expect(vote).toEqual({
      type: "set_vote",
      destId: "d2",
      destName: "Paphos",
      choice: "love",
      reply: 'Marked "Paphos" as Love it!',
    });
  });

  it("leaves open-ended questions and info requests for the LLM", () => {
    const base = {
      windows: WINDOWS,
      currentDays: [10, 11, 12],
      destinations: DESTS,
      currentBudget: 950,
      currency: "EUR",
    };
    expect(parseInviteeAgentCommand({ ...base, text: "Which destination is warmest in October?" })).toBeNull();
    expect(parseInviteeAgentCommand({ ...base, text: "I'd love to know about weather in Fuerteventura" })).toBeNull();
    expect(parseInviteeAgentCommand({ ...base, text: "tell me what you like about Paphos" })).toBeNull();
    expect(parseInviteeAgentCommand({ ...base, text: "is Oct 10-17 warm" })).toBeNull();
  });
});
