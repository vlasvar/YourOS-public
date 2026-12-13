import { describe, expect, it } from "vitest";

import { parsePaidAmount } from "@/lib/paid-amount";
import { parseTypedAmount } from "@/components/summary/pay-lists";

describe("paid amount parsing", () => {
  it("server: empty means no change, Greek decimals are accepted, bad values throw", () => {
    expect(parsePaidAmount(undefined)).toBeNull();
    expect(parsePaidAmount("")).toBeNull();
    expect(parsePaidAmount("430,54")).toBe(430.54);
    expect(parsePaidAmount(66.69)).toBe(66.69);
    expect(() => parsePaidAmount("0")).toThrow();
    expect(() => parsePaidAmount("abc")).toThrow();
  });

  it("client: typed text to number, null or invalid", () => {
    expect(parseTypedAmount("  ")).toBeNull();
    expect(parseTypedAmount("35,60")).toBe(35.6);
    expect(parseTypedAmount("-1")).toBe("invalid");
  });
});
