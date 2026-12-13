import { describe, expect, it } from "vitest";

import { expectedStatementDate, freshness, statementDateFromName } from "./statement-freshness";

describe("statementDateFromName", () => {
  it("reads the day from _(YYYY-MM-DD)_ in the name", () => {
    expect(statementDateFromName("MT940_(x)_2026-11-13_ab.csv")).toBe("2026-11-13");
    expect(statementDateFromName("stmt_2026-11-13_.zip")).toBe("2026-11-13");
  });
  it("ignores files without it or with an impossible date", () => {
    expect(statementDateFromName("notes.txt")).toBeNull();
    expect(statementDateFromName("stmt-2026-11-13.csv")).toBeNull();
    expect(statementDateFromName("stmt_2026-13-45_x")).toBeNull();
    expect(statementDateFromName("")).toBeNull();
  });
});

describe("expectedStatementDate (week of Mon 2026-11-16)", () => {
  it.each([
    ["2026-11-16", "Mon", "2026-11-13"], // Friday's file arrives Monday
    ["2026-11-17", "Tue", "2026-11-16"],
    ["2026-11-18", "Wed", "2026-11-17"],
    ["2026-11-19", "Thu", "2026-11-18"],
    ["2026-11-20", "Fri", "2026-11-19"],
    ["2026-11-21", "Sat", "2026-11-19"],
    ["2026-11-22", "Sun", "2026-11-19"],
  ])("%s (%s) expects %s", (today, _d, expected) => {
    expect(expectedStatementDate(today)).toBe(expected);
  });
});

describe("freshness", () => {
  it("Monday: Friday's file is ok, Thursday's is still expected, older is late", () => {
    expect(freshness("2026-11-13", "2026-11-16").state).toBe("ok");
    expect(freshness("2026-11-12", "2026-11-16").state).toBe("expected");
    expect(freshness("2026-11-11", "2026-11-16").state).toBe("late");
  });
  it("Saturday and Sunday expect Thursday", () => {
    for (const today of ["2026-11-21", "2026-11-22"]) {
      expect(freshness("2026-11-19", today).state).toBe("ok");
      expect(freshness("2026-11-20", today).state).toBe("ok");
      expect(freshness("2026-11-18", today).state).toBe("expected");
      expect(freshness("2026-11-17", today).state).toBe("late");
    }
  });
  it("Tuesday to Friday", () => {
    expect(freshness("2026-11-16", "2026-11-17").state).toBe("ok");
    expect(freshness("2026-11-13", "2026-11-17").state).toBe("expected");
    expect(freshness("2026-11-17", "2026-11-18").state).toBe("ok");
    expect(freshness("2026-11-16", "2026-11-18").state).toBe("expected");
    expect(freshness("2026-11-18", "2026-11-19").state).toBe("ok");
    expect(freshness("2026-11-17", "2026-11-19").state).toBe("expected");
    expect(freshness("2026-11-19", "2026-11-20").state).toBe("ok");
    expect(freshness("2026-11-18", "2026-11-20").state).toBe("expected");
    expect(freshness("2026-11-16", "2026-11-20").state).toBe("late");
  });
  it("Greek strings", () => {
    expect(freshness("2026-11-13", "2026-11-16")).toMatchObject({
      short: "Up to date", pill: "Up to date", long: "The latest statement is from 13/11/2026.",
    });
    expect(freshness("2026-11-12", "2026-11-16")).toMatchObject({
      short: "Missing the latest", pill: "Expected",
      long: "The latest is from 12/11/2026. The statement of the last working day has not arrived in the folder yet.",
    });
    expect(freshness("2026-11-01", "2026-11-16").pill).toBe("Late");
  });
  it("no statement at all is late", () => {
    expect(freshness(null, "2026-11-16")).toMatchObject({ state: "late", latest: null, long: "There is no statement in the folder." });
  });
});
