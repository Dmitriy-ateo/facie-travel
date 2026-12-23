import { describe, expect, it } from "vitest";
import {
  applyUserStepReply,
  CANONICAL_VIBE_IDS,
  createInitialDraft,
  formatOrganizerDateConfirmation,
  normalizeVibeTags,
} from "@/lib/organizer-agent";
import { isStepHelpHint, STEP_HELP_HINTS } from "@/lib/organizer-chat-tools";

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

  it("stays on 'when' even on 'Looks good' until Confirm button is clicked", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "when", "Looks good", 1000, {
      isAuthenticated: true,
    });
    expect(res.nextStep).toBe("when");
    expect(res.agentNote).toContain("Confirm dates");
  });

  it("handles 'from 8 till 14' and updates Window 1 label", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "when", "from 8 till 14", 1000, {
      isAuthenticated: true,
    });
    expect(res.nextStep).toBe("when");
    expect(res.nextDraft.selectedDays).toEqual([8, 9, 10, 11, 12, 13, 14]);
    expect(res.nextDraft.windows[0]?.label).toContain("8–14 (6 nights)");
  });

  it("handles relative budget and crew tweaks without advancing", () => {
    const draft = createInitialDraft("Warm beach in October");
    const budgetRes = applyUserStepReply(draft, "budget", "raise by 200", 1000);
    expect(budgetRes.nextStep).toBe("budget");
    expect(budgetRes.nextDraft.budgetMax).toBe(draft.budgetMax + 200);

    const whoRes = applyUserStepReply(draft, "who", "add 2 more", 1000);
    expect(whoRes.nextStep).toBe("who");
    expect(whoRes.nextDraft.groupSize).toBe(draft.groupSize + 2);
  });

  it("handles multiple destinations and removals on 'where'", () => {
    const draft = createInitialDraft("Warm beach in October");
    const addRes = applyUserStepReply(draft, "where", "Add Porto and Valencia", 1000);
    expect(addRes.nextStep).toBe("where");
    expect(addRes.nextDraft.destinations.some((d) => d.name === "Porto")).toBe(true);
    expect(addRes.nextDraft.destinations.some((d) => d.name === "Valencia")).toBe(true);

    const first = addRes.nextDraft.destinations[0].name.split(",")[0];
    const removeRes = applyUserStepReply(addRes.nextDraft, "where", `remove ${first}`, 1001);
    expect(removeRes.nextStep).toBe("where");
    expect(removeRes.nextDraft.destinations.length).toBe(addRes.nextDraft.destinations.length - 1);
  });

  it("formats contiguous date ranges using nights instead of days", () => {
    const draft = createInitialDraft("Warm beach in October");
    const label = formatOrganizerDateConfirmation(draft.windows, [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(label).toContain("9 nights");
  });

  it("does not treat modal verb 'may' as the month May", () => {
    const draft = createInitialDraft("Warm beach in October");
    const res = applyUserStepReply(draft, "when", "we may go from 8 till 14", 1000);
    expect(res.nextDraft.windows[0]?.start).toMatch(/^\d{4}-10-08$/);
  });

  it("refuses to remove the last remaining destination", () => {
    const draft = createInitialDraft("Warm beach in October");
    const single = { ...draft, destinations: [draft.destinations[0]] };
    const name = single.destinations[0].name.split(",")[0];
    const res = applyUserStepReply(single, "where", `remove ${name}`, 1000);
    expect(res.nextDraft.destinations.length).toBe(1);
    expect(res.agentNote).toContain("at least 1");
  });

  it("routes recommendation prompts and questions on 'where' to LLM fallback hint", () => {
    const draft = createInitialDraft("Warm beach in October");
    const rec = applyUserStepReply(
      draft,
      "where",
      "Recommend some small towns nearby with good cuisine",
      1000
    );
    expect(rec.nextStep).toBe("where");
    expect(rec.nextDraft.destinations.length).toBe(draft.destinations.length);
    expect(rec.agentNote).toBe(STEP_HELP_HINTS.where);
    expect(isStepHelpHint(rec.agentNote)).toBe(true);

    const question = applyUserStepReply(
      draft,
      "where",
      "What are some small towns in Andalusia with good food?",
      1001
    );
    expect(question.nextDraft.destinations.length).toBe(draft.destinations.length);
    expect(isStepHelpHint(question.agentNote)).toBe(true);
    expect(isStepHelpHint("Added \"Porto\" — click Confirm destinations when ready.")).toBe(false);
  });
});
