import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildNuiteeSsoRequestBody,
  buildNuiteeSsoSigningPayload,
  sanitizeSafeGoFallbackPath,
  splitSsoDisplayName,
} from "../convex/staysSsoHelpers";

describe("Nuitée Whitelabel Single Sign-On (SSO) helpers", () => {
  it("splits multi-word display names cleanly and falls back to email prefix for missing names", () => {
    expect(splitSsoDisplayName("Dmitry Kabakov", "dmitry@example.com")).toEqual({
      firstName: "Dmitry",
      lastName: "Kabakov",
    });
    expect(splitSsoDisplayName("Madonna", "madonna@example.com")).toEqual({
      firstName: "Madonna",
    });
    expect(splitSsoDisplayName("   ", "Alex.Travels@example.com")).toEqual({
      firstName: "Alex.Travels",
    });
    expect(splitSsoDisplayName(null, "@example.com")).toEqual({
      firstName: "Traveler",
    });
  });

  it("constructs lowercase email:timestamp:externalUserId payload and valid HMAC-SHA256 request body", () => {
    const payload = buildNuiteeSsoSigningPayload({
      email: "  User@Example.COM ",
      timestamp: 1733673600,
      externalUserId: "jx72abc123",
    });
    expect(payload).toBe("user@example.com:1733673600:jx72abc123");

    const secret = "prod_test_secret_123";
    const body = buildNuiteeSsoRequestBody({
      email: "  User@Example.COM ",
      name: "Alice Wonderland",
      externalUserId: "jx72abc123",
      nowSeconds: 1733673600.9,
      signHex: (msg) => createHmac("sha256", secret).update(msg).digest("hex"),
    });

    const expectedSig = createHmac("sha256", secret)
      .update("user@example.com:1733673600:jx72abc123")
      .digest("hex");

    expect(body).toEqual({
      firstName: "Alice",
      lastName: "Wonderland",
      email: "user@example.com",
      externalUserId: "jx72abc123",
      timestamp: 1733673600,
      signature: expectedSig,
    });

    const singleName = buildNuiteeSsoRequestBody({
      email: "solo@example.com",
      name: "Solo",
      externalUserId: "u_2",
      nowSeconds: 1733673601,
      signHex: (msg) => createHmac("sha256", secret).update(msg).digest("hex"),
    });
    expect(singleName.firstName).toBe("Solo");
    expect("lastName" in singleName).toBe(false);
  });

  it("strictly validates /api/go/:dealId fallback paths and blocks path traversal or arbitrary schemes", () => {
    const fallbackOrigin = "https://stays.facie.name";
    expect(sanitizeSafeGoFallbackPath("/api/go/dl_lite_abc123?src=search_drawer", fallbackOrigin)).toBe(
      "/api/go/dl_lite_abc123?src=search_drawer"
    );
    expect(sanitizeSafeGoFallbackPath("/api/go/dl_lite_abc123", fallbackOrigin)).toBe(
      "/api/go/dl_lite_abc123"
    );
    expect(sanitizeSafeGoFallbackPath("/api/go/../../evil", fallbackOrigin)).toBe(fallbackOrigin);
    expect(sanitizeSafeGoFallbackPath("//evil.com/phish", fallbackOrigin)).toBe(fallbackOrigin);
    expect(sanitizeSafeGoFallbackPath("javascript:alert(1)", fallbackOrigin)).toBe(fallbackOrigin);
    expect(sanitizeSafeGoFallbackPath(undefined, fallbackOrigin)).toBe(fallbackOrigin);
  });
});
