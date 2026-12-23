import { describe, expect, it } from "vitest";
import { CANONICAL_VIBE_IDS, normalizeVibeTags } from "@/lib/organizer-agent";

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
