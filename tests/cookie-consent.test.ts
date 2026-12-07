import { describe, expect, it } from "vitest";
import {
  buildAnonymizedParticipantPatch,
  isDeleteConfirmationValid,
  isSoloTripForUser,
  matchesAuthUserKey,
} from "../convex/gdprHelpers";
import {
  parseCookieConsentRecord,
  shouldInjectOptionalPartnerScripts,
  shouldInjectTravelpayoutsClientScript,
} from "../src/lib/cookie-consent";
import {
  IMPRINT_SECTIONS,
  OPERATOR_IMPRINT,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
} from "../src/lib/legal-content";

describe("EU cookie consent helpers", () => {
  it("parses only well-formed version 1 consent JSON records", () => {
    expect(
      parseCookieConsentRecord(
        JSON.stringify({ version: 1, level: "essential", updatedAt: 1733560000000 })
      )
    ).toEqual({
      version: 1,
      level: "essential",
      updatedAt: 1733560000000,
    });
    expect(
      parseCookieConsentRecord(
        JSON.stringify({ version: 1, level: "all", updatedAt: 1733560000000 })
      )?.level
    ).toBe("all");

    expect(parseCookieConsentRecord(null)).toBeNull();
    expect(parseCookieConsentRecord("not-json")).toBeNull();
    expect(parseCookieConsentRecord(JSON.stringify({ version: 2, level: "all", updatedAt: 1 }))).toBeNull();
    expect(parseCookieConsentRecord(JSON.stringify({ version: 1, level: "marketing", updatedAt: 1 }))).toBeNull();
    expect(parseCookieConsentRecord(JSON.stringify({ version: 1, level: "all", updatedAt: "bad" }))).toBeNull();
  });

  it("gates optional partner scripts (Stay22) strictly behind opt-in consent", () => {
    const essential = { version: 1 as const, level: "essential" as const, updatedAt: 100 };
    const all = { version: 1 as const, level: "all" as const, updatedAt: 100 };

    expect(shouldInjectOptionalPartnerScripts(null)).toBe(false);
    expect(shouldInjectOptionalPartnerScripts(essential)).toBe(false);
    expect(shouldInjectOptionalPartnerScripts(all)).toBe(true);
  });

  it("gates Travelpayouts script strictly behind verificationComplete AND opt-in consent", () => {
    const essential = { version: 1 as const, level: "essential" as const, updatedAt: 100 };
    const all = { version: 1 as const, level: "all" as const, updatedAt: 100 };

    expect(shouldInjectTravelpayoutsClientScript(null, false)).toBe(false);
    expect(shouldInjectTravelpayoutsClientScript(essential, false)).toBe(false);
    expect(shouldInjectTravelpayoutsClientScript(all, false)).toBe(false);

    expect(shouldInjectTravelpayoutsClientScript(null, true)).toBe(false);
    expect(shouldInjectTravelpayoutsClientScript(essential, true)).toBe(false);
    expect(shouldInjectTravelpayoutsClientScript(all, true)).toBe(true);
  });
});

describe("EU ZEPT Imprint & legal content metadata", () => {
  it("includes required Slovenian legal notice operator details", () => {
    expect(OPERATOR_IMPRINT.legalName).toContain("Dmytro Kabakov, s.p.");
    expect(OPERATOR_IMPRINT.address).toContain("2000 Maribor, Slovenia");
    expect(OPERATOR_IMPRINT.registrationNumber).toBe("9242287000");
    expect(OPERATOR_IMPRINT.taxId).toBe("31890113");
    expect(OPERATOR_IMPRINT.vatStatus).toContain("Not registered for VAT");
    expect(OPERATOR_IMPRINT.supportEmail).toBe("support@facie.name");
    expect(OPERATOR_IMPRINT.privacyEmail).toBe("privacy@facie.name");
  });

  it("maintains non-empty sections with unique anchor IDs across Terms, Privacy, and Imprint", () => {
    for (const sections of [TERMS_SECTIONS, PRIVACY_SECTIONS, IMPRINT_SECTIONS]) {
      expect(sections.length).toBeGreaterThanOrEqual(4);
      const ids = sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("GDPR account deletion helpers", () => {
  it("validates exact DELETE confirmation token safely", () => {
    expect(isDeleteConfirmationValid("DELETE")).toBe(true);
    expect(isDeleteConfirmationValid("  delete ")).toBe(true);
    expect(isDeleteConfirmationValid("")).toBe(false);
    expect(isDeleteConfirmationValid("REMOVE")).toBe(false);
  });

  it("matches current and historical Convex Auth userId|sessionId keys without prefix collisions", () => {
    const keys = new Set(["user_1|sess_current", "user_1"]);
    expect(matchesAuthUserKey("user_1|sess_current", "user_1", keys)).toBe(true);
    expect(matchesAuthUserKey("user_1|sess_old_99", "user_1", keys)).toBe(true);
    expect(matchesAuthUserKey("user_1", "user_1", keys)).toBe(true);
    expect(matchesAuthUserKey("user_10|sess_1", "user_1", keys)).toBe(false);
    expect(matchesAuthUserKey(undefined, "user_1", keys)).toBe(false);
  });

  it("distinguishes solo trips from shared trips across sessions and scrubs private fields", () => {
    const myKeys = new Set(["user_1|sess_2", "user_1"]);
    expect(isSoloTripForUser([{ userId: "user_1|sess_1" }], "user_1", myKeys)).toBe(true);
    expect(
      isSoloTripForUser(
        [{ userId: "user_1|sess_1" }, { userId: "user_2|sess_9" }],
        "user_1",
        myKeys
      )
    ).toBe(false);

    const patch = buildAnonymizedParticipantPatch(undefined, 999999);
    expect(patch).toEqual({
      name: "Deleted user",
      email: undefined,
      avatarUrl: undefined,
      departureCity: undefined,
      flightSummary: undefined,
      privateNotes: undefined,
      budgetMaxPrivate: 0,
      leftAt: 999999,
    });
    expect(buildAnonymizedParticipantPatch(123456, 999999).leftAt).toBe(123456);
  });
});
