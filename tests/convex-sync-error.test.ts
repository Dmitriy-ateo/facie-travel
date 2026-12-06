import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatActionError,
  isTransientActionConnectionError,
  runActionWithReconnectRetry,
} from "../src/lib/convex-sync";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("isTransientActionConnectionError", () => {
  it("matches transient Convex WebSocket and network disconnect errors", () => {
    expect(
      isTransientActionConnectionError(
        new Error("[CONVEX A(ai:askCoOrganizer)] Connection lost while action was in flight Called by client")
      )
    ).toBe(true);
    expect(isTransientActionConnectionError(new Error("WebSocket closed unexpectedly"))).toBe(true);
    expect(isTransientActionConnectionError(new Error("Failed to fetch"))).toBe(true);
  });

  it("does not match normal application or validation errors", () => {
    expect(isTransientActionConnectionError(new Error("Not authorized to view this trip"))).toBe(false);
    expect(isTransientActionConnectionError(new Error("Rate limit exceeded"))).toBe(false);
  });
});

describe("formatActionError", () => {
  it("strips raw Convex action prefixes and Called by client suffixes", () => {
    const err = new Error(
      "[CONVEX A(ai:askCoOrganizer)] Server Error: Prompt cannot be empty Called by client"
    );
    expect(formatActionError(err, "Fallback message")).toBe("Server Error: Prompt cannot be empty");
  });

  it("maps transient connection drops to a friendly retry prompt", () => {
    const err = new Error(
      "[CONVEX A(ai:askCoOrganizer)] Connection lost while action was in flight Called by client"
    );
    expect(formatActionError(err, "Fallback")).toBe(
      "Reconnected to your trip room — please tap again to retry."
    );
    expect(formatActionError(err, "Fallback", "Custom reconnect copy")).toBe(
      "Custom reconnect copy"
    );
  });

  it("returns fallback when the error has no usable message", () => {
    expect(formatActionError(new Error(""), "Fallback message")).toBe("Fallback message");
    expect(formatActionError(null, "Fallback message")).toBe("Fallback message");
    expect(formatActionError(new Error("[CONVEX A(staysSearch:searchStays)] Called by client"), "Fallback")).toBe(
      "Fallback"
    );
  });
});

describe("runActionWithReconnectRetry", () => {
  it("retries once on a quick transient disconnect and succeeds", async () => {
    let calls = 0;
    const result = await runActionWithReconnectRetry(
      async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("[CONVEX A(ai:askCoOrganizer)] Connection lost while action was in flight");
        }
        return "ok";
      },
      { maxElapsedMsForRetry: 2500, retryDelayMs: 1 }
    );
    expect(result).toBe("ok");
    expect(calls).toBe(2);
  });

  it("does not retry a late disconnect past maxElapsedMsForRetry to prevent duplicate side effects", async () => {
    let now = 10_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    let calls = 0;

    await expect(
      runActionWithReconnectRetry(
        async () => {
          calls += 1;
          now += 3_000;
          throw new Error("Connection lost while action was in flight");
        },
        { maxElapsedMsForRetry: 2500, retryDelayMs: 1 }
      )
    ).rejects.toThrow("Connection lost while action was in flight");

    expect(calls).toBe(1);
  });

  it("does not retry non-transient errors", async () => {
    let calls = 0;
    await expect(
      runActionWithReconnectRetry(
        async () => {
          calls += 1;
          throw new Error("Unauthorized");
        },
        { maxElapsedMsForRetry: 2500, retryDelayMs: 1 }
      )
    ).rejects.toThrow("Unauthorized");
    expect(calls).toBe(1);
  });
});
