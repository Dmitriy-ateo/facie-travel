import { describe, expect, it } from "vitest";
import { redactCardPanStrings as redactConvex } from "../convex/auth";
import { redactCardPanStrings as redactClient } from "@/lib/consensus-math";
import { redactCardPanStrings as redactShared } from "../convex/settlementMath";

/**
 * PAN-redaction parity: the Convex mutations (`convex/auth.ts`), the AI action runtime
 * (which delegates to the shared module), and the client domain layer (`src/lib/consensus-math.ts`)
 * must all scrub with the IDENTICAL regex — `convex/settlementMath.ts` is the single source
 * of truth. Any future regex change in one copy would fail these corpus assertions.
 */
const CORPUS = [
  "VISA CARD 4532 1234 5678 9012 AUTH 4421 TOTAL 142.00", // spaced 16-digit
  "card 4532123456789012 end", // continuous 16-digit
  "amex 3714496353 ref 8891", // 15-digit
  "13-digit 1234567890123 ok", // minimal length
  "19 digits 1234567890123456789 end", // maximal length
  "hyphenated 4532-1234-5678-9012 ok", // hyphen separators
  "two: 4532 1234 5678 9012 and 3714 4963 5300 000 end", // two PANs
  "short run 123456789012 stays", // 12 digits — below the 13 minimum
  "phone 01234 5678 9101 1234 5678 end", // mixed separators
  "dotted 4532.1234.5678.9012 keeps dots", // dots are NOT separators for the regex
  "no card numbers here at all",
  "order #12345 total 99.90", // short order number
  "",
];

describe("PAN redaction parity (convex vs client vs shared core)", () => {
  it("all three redactors agree on the entire corpus", () => {
    for (const input of CORPUS) {
      expect(redactConvex(input)).toBe(redactShared(input));
      expect(redactClient(input)).toBe(redactShared(input));
    }
  });

  it("redacts spaced and continuous 16-digit PANs", () => {
    expect(redactShared("VISA CARD 4532 1234 5678 9012 AUTH 4421 TOTAL 142.00")).toBe(
      "VISA CARD [REDACTED-CARD] AUTH 4421 TOTAL 142.00"
    );
    expect(redactShared("card 4532123456789012 end")).toBe("card [REDACTED-CARD] end");
  });

  it("redacts every PAN in a string but leaves shorter runs untouched", () => {
    const out = redactShared("two: 4532 1234 5678 9012 and 3714 4963 5300 000 end");
    expect(out).toContain("[REDACTED-CARD]");
    expect(out).not.toContain("4532");
    expect(out).not.toContain("3714 4963 5300 000");

    expect(redactShared("short run 123456789012 stays")).toBe("short run 123456789012 stays");
  });
});
