import { ConvexError } from "convex/values";
import { describe, expect, it } from "vitest";
import { FALLBACK_JOIN_ERROR, toJoinErrorMessage } from "@/lib/join-error";

describe("toJoinErrorMessage", () => {
  it("surfaces ConvexError string payloads verbatim", () => {
    expect(toJoinErrorMessage(new ConvexError("Trip room no longer exists."))).toBe(
      "Trip room no longer exists."
    );
  });

  it("hides prod-redacted server errors behind the friendly fallback", () => {
    const redacted = new Error(
      "[CONVEX M(trips:submitOnboarding)] [Request ID: abc123] Server Error"
    );
    expect(toJoinErrorMessage(redacted)).toBe(FALLBACK_JOIN_ERROR);
  });

  it("trims dev-mode uncaught errors to their first line", () => {
    const dev = new Error(
      "[CONVEX M(trips:submitOnboarding)] Uncaught Error: Budget too high\n    at handler (trips.ts:1)"
    );
    expect(toJoinErrorMessage(dev)).toBe("Budget too high");
  });

  it("falls back for non-Error values and empty payloads", () => {
    expect(toJoinErrorMessage("boom")).toBe(FALLBACK_JOIN_ERROR);
    expect(toJoinErrorMessage(new ConvexError("   "))).toBe(FALLBACK_JOIN_ERROR);
    expect(toJoinErrorMessage(new TypeError("Failed to fetch"))).toBe(FALLBACK_JOIN_ERROR);
  });
});
