import { describe, expect, it } from "vitest";
import {
  applyUserStepReply,
  CANONICAL_VIBE_IDS,
  createInitialDraft,
  formatOrganizerDateConfirmation,
  normalizeVibeTags,
} from "@/lib/organizer-agent";

describe("normalizeVibeTags", () => {
  it("maps free-form AI vibe tags onto canonical VIBE_OPTIONS IDs without duplicates", () => {
    const result = normalizeVibeTags([
      "Warm Beach",
      "Relaxation",
      "Budget-friendly",
      "Food & Wine",
      "Culture & Cities",
    ]);

    expect(result).toEqual([
      "Beach & Coastal",
      "Relaxed Pace",
      "Food & Wine",
      "Culture & Cities",
    ]);
    for (const id of result) {
      expect(CANONICAL_VIBE_IDS).toContain(id);
    }
  });

  it("drops unknown non-vibe strings and deduplicates synonyms", () => {
    const result = normalizeVibeTags([
      "Luxury",
      "Family-friendly",
      "coastal",
      "Beach & Coastal",
      "   ",
    ]);
    expect(result).toEqual(["Beach & Coastal"]);
  });

  it("maps nightlife and hiking synonyms accurately", () => {
    expect(normalizeVibeTags(["Rooftop bars", "Mountain trails"])).toEqual([
      "Nightlife & Bars",
      "Hiking & Nature",
    ]);
  });
});

describe("applyUserStepReply in-step chat updates", () => {
  it("shifts candidate dates to November and stays on 'when' when typing 'Move to Nov'", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "when", "Move to Nov", 1000, {
      isAuthenticated: true,
    });
    expect(res.nextStep).toBe("when");
    expect(res.nextDraft.windows[0]?.start).toMatch(/^\d{4}-11-/);
    expect(res.nextDraft.windows[0]?.label).toContain("Nov");
    expect(res.agentNote).toContain("November");
  });

  it("adds a destination and stays on 'where' when typing 'Add Porto'", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "where", "Add Porto", 1000, {
      isAuthenticated: true,
    });
    expect(res.nextStep).toBe("where");
    expect(res.nextDraft.destinations.some((d) => d.name.toLowerCase().includes("porto"))).toBe(
      true
    );
  });

  it("advances to the next step on pure confirmation phrases", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "when", "Looks good", 1000, {
      isAuthenticated: true,
    });
    expect(res.nextStep).toBe("who");
  });

  it("formats contiguous date ranges using nights instead of days", () => {
    const draft = createInitialDraft("Warm beach in October");
    const label = formatOrganizerDateConfirmation(draft.windows, [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(label).toContain("9 nights");
  });

  it("shows updated range note when changing day range within the same month", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "when", "12-18", 1000, { isAuthenticated: true });
    expect(res.nextStep).toBe("when");
    expect(res.agentNote).toContain("12–18");
    expect(res.agentNote).toContain("6 nights");
  });
});
