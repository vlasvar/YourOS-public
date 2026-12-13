import { describe, expect, it } from "vitest";

import { businessDaysInRange, isBusinessDay, statementDaysWithFile } from "./statement-freshness";

describe("isBusinessDay", () => {
  it.each([
    ["2026-11-16", true],
    ["2026-11-17", true],
    ["2026-11-18", true],
    ["2026-11-19", true],
    ["2026-11-20", true],
    ["2026-11-21", false],
    ["2026-11-22", false],
  ])("%s → %s", (day, expected) => {
    expect(isBusinessDay(day)).toBe(expected);
  });
});

describe("businessDaysInRange", () => {
  it("is inclusive and skips weekends", () => {
    expect(businessDaysInRange("2026-11-13", "2026-11-17")).toEqual(["2026-11-13", "2026-11-16", "2026-11-17"]);
    expect(businessDaysInRange("2026-11-21", "2026-11-22")).toEqual([]);
    expect(businessDaysInRange("2026-11-17", "2026-11-16")).toEqual([]);
    expect(businessDaysInRange("2026-11-16", "2026-11-16")).toEqual(["2026-11-16"]);
  });
});

describe("statementDaysWithFile", () => {
  it("reads the days from file names and ignores names without one", () => {
    expect([...statementDaysWithFile(["a_2026-11-13_x.csv", "notes.txt", "b_2026-11-12_.zip", "c_2026-11-13_y.csv"])].sort()).toEqual([
      "2026-11-12",
      "2026-11-13",
    ]);
  });
});
