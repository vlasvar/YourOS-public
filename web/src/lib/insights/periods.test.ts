import { describe, expect, it } from "vitest";

import { period, periodKeys, shiftPeriod } from "./periods";

describe("period", () => {
  it("week is Monday to Sunday", () => {
    expect(period("week", "2026-11-22")).toEqual({ view: "week", start: "2026-11-16", end: "2026-11-22", key: "week:2026-11-16", label: "16 Nov – 22 Nov" });
    expect(period("week", "2026-11-23").start).toBe("2026-11-23");
  });
  it("month, with capitalised Greek label", () => {
    expect(period("month", "2026-02-10")).toMatchObject({ start: "2026-02-01", end: "2026-02-28", key: "month:2026-02", label: "February 2026" });
  });
  it("cycle runs from payday to the day before the next payday", () => {
    // 25/10/2026 is a Sunday, so that payday was Friday 23/10; Christmas moves December's payday to 24/12.
    expect(period("cycle", "2026-11-24")).toMatchObject({ start: "2026-10-23", end: "2026-11-24", key: "cycle:2026-10-23" });
    expect(period("cycle", "2026-11-25")).toMatchObject({ start: "2026-11-25", end: "2026-12-23", key: "cycle:2026-11-25" });
    expect(period("cycle", "2027-01-10")).toMatchObject({ start: "2026-12-24", end: "2027-01-24" });
    expect(period("cycle", "2026-11-25").label).toBe("25 Nov – 23 Dec");
  });
  it("half is a calendar half-year", () => {
    expect(period("half", "2026-06-30")).toMatchObject({ start: "2026-01-01", end: "2026-06-30", key: "half:2026-H1" });
    expect(period("half", "2026-07-01")).toMatchObject({ start: "2026-07-01", end: "2026-12-31", key: "half:2026-H2" });
  });
  it("year", () => {
    expect(period("year", "2026-11-14")).toEqual({ view: "year", start: "2026-01-01", end: "2026-12-31", key: "year:2026", label: "2026" });
  });
});

describe("shiftPeriod", () => {
  it("moves by whole periods", () => {
    expect(shiftPeriod("week", "2026-11-26", -1)).toBe("2026-11-19");
    expect(shiftPeriod("month", "2026-03-31", 1)).toBe("2026-04-01");
    expect(shiftPeriod("month", "2026-01-15", -1)).toBe("2025-12-01");
    expect(shiftPeriod("half", "2026-11-26", 1)).toBe("2027-05-01");
    expect(shiftPeriod("year", "2026-11-26", -1)).toBe("2025-11-01");
    expect(shiftPeriod("cycle", "2026-11-26", -1)).toBe("2026-10-23");
    expect(period("cycle", shiftPeriod("cycle", "2026-11-26", -1)).start).toBe("2026-10-23");
    expect(period("cycle", shiftPeriod("cycle", "2026-12-26", 1)).start).toBe("2027-01-25");
  });
});

describe("periodKeys", () => {
  it("agrees with period() for every view", () => {
    for (const iso of ["2026-01-01", "2026-06-30", "2026-07-01", "2026-10-24", "2026-10-25", "2026-12-31"]) {
      const [w, m, c, h, y] = periodKeys(iso);
      expect(w).toBe(period("week", iso).key);
      expect(m).toBe(period("month", iso).key);
      expect(c).toBe(period("cycle", iso).key);
      expect(h).toBe(period("half", iso).key);
      expect(y).toBe(period("year", iso).key);
    }
  });
});
