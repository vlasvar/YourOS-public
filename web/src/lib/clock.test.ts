import { describe, expect, it } from "vitest";

import { resolveNow } from "@/lib/clock";

const real = new Date("2026-11-28T10:00:00Z");
const copy = "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCd";

describe("resolveNow", () => {
  it("is real time by default", () => {
    expect(resolveNow({}, real)).toBe(real);
  });

  it("simulates 24/12 on a test copy", () => {
    expect(resolveNow({ YOUROS_SIMULATED_NOW: "2026-12-24T09:00:00+02:00", YOUROS_SHEET_ID: copy }, real).toISOString())
      .toBe("2026-12-24T07:00:00.000Z");
  });

  it("refuses on production, without a test copy, and for garbage", () => {
    expect(() => resolveNow({ YOUROS_SIMULATED_NOW: "2026-12-24T09:00:00Z", YOUROS_SHEET_ID: copy, VERCEL_ENV: "production" }, real)).toThrow(/production/);
    expect(() => resolveNow({ YOUROS_SIMULATED_NOW: "2026-12-24T09:00:00Z" }, real)).toThrow(/test copy/);
    expect(() => resolveNow({ YOUROS_SIMULATED_NOW: "tomorrow", YOUROS_SHEET_ID: copy }, real)).toThrow(/valid timestamp/);
  });
});
