import { describe, expect, it } from "vitest";

import { cycleFor, cycleSelfCheck, cycleStartingOn, GR_HOLIDAYS, isCovered, paydayOfMonth } from "@/lib/payroll-calendar";

describe("payday rule: WORKDAY(DATE(y;m;26); -1; GR_HOLIDAYS)", () => {
  it("is the 25th when that is a working day", () => {
    expect(paydayOfMonth(2026, 11)).toBe("2026-11-25"); // Wednesday
    expect(paydayOfMonth(2027, 1)).toBe("2027-01-25"); // Monday
  });

  it("moves back for a weekend", () => {
    expect(paydayOfMonth(2026, 10)).toBe("2026-10-23"); // 25th is a Sunday
    expect(paydayOfMonth(2027, 2)).toBe("2027-02-25"); // Thursday
    expect(paydayOfMonth(2027, 9)).toBe("2027-09-24"); // 25th is a Saturday
  });

  it("moves back for Christmas: 24/12/2026, as the Sheet shows", () => {
    expect(paydayOfMonth(2026, 12)).toBe("2026-12-24");
  });

  it("skips a holiday on the 25th (25 March 2027 is a Thursday)", () => {
    expect(paydayOfMonth(2027, 3)).toBe("2027-03-24");
  });

  it("handles Christmas 2027 on a weekend", () => {
    expect(paydayOfMonth(2027, 12)).toBe("2027-12-24");
  });

  it("knows the 2025-2026 holidays for display: 25/12/2025 and 25 March 2026 move the payday back", () => {
    expect(paydayOfMonth(2025, 12)).toBe("2025-12-24");
    expect(paydayOfMonth(2026, 3)).toBe("2026-03-24");
    expect(paydayOfMonth(2026, 2)).toBe("2026-02-25"); // Wednesday, 23/02 is Clean Monday
    expect(cycleFor("2026-03-24")).toMatchObject({ start: "2026-03-24" });
    expect(cycleFor("2026-03-23")).toMatchObject({ end: "2026-03-23" });
  });

  it("rolls the month over", () => {
    expect(paydayOfMonth(2026, 13)).toBe(paydayOfMonth(2027, 1));
    expect(paydayOfMonth(2027, 0)).toBe(paydayOfMonth(2026, 12));
  });
});

describe("cycleFor", () => {
  it("matches the Sheet on 28/11/2026: 25/11 – 23/12, label 2026-12", () => {
    expect(cycleFor("2026-11-28")).toMatchObject({ id: "2026-12", start: "2026-11-25", end: "2026-12-23", pay: "2026-11-25" });
  });

  it("is still the old cycle on 23/12 and the new one on 24/12/2026 (label 2027-01)", () => {
    expect(cycleFor("2026-12-23")).toMatchObject({ id: "2026-12", end: "2026-12-23" });
    expect(cycleFor("2026-12-24")).toMatchObject({ id: "2027-01", start: "2026-12-24", end: "2027-01-24", pay: "2026-12-24" });
    expect(cycleFor("2026-12-25").id).toBe("2027-01");
  });

  it("covers every 2027 cycle without gaps or overlaps", () => {
    let cursor = "2026-12-24";
    for (let i = 0; i < 12; i += 1) {
      const cycle = cycleStartingOn(cursor);
      expect(cycleFor(cursor)).toMatchObject({ start: cycle.start, end: cycle.end });
      expect(cycle.id).toBe(`2027-${String(i + 1).padStart(2, "0")}`);
      cursor = new Date(Date.parse(cycle.end + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);
    }
    expect(cursor).toBe("2027-12-24");
  });

  it("keeps the list sorted and inside the covered window", () => {
    expect([...GR_HOLIDAYS].sort()).toEqual([...GR_HOLIDAYS]);
    expect(GR_HOLIDAYS.every((day) => isCovered(day))).toBe(true);
  });
});

describe("cycleSelfCheck", () => {
  it("is silent when the calendar and the Sheet agree", () => {
    expect(cycleSelfCheck({ start: "2026-11-25", end: "2026-12-23" }, "2026-11-28")).toBeNull();
  });

  it("warns, in Greek, when they differ", () => {
    expect(cycleSelfCheck({ start: "2026-11-25", end: "2026-12-24" }, "2026-11-28")).toMatch(/The Sheet applies/);
  });

  it("says nothing outside the dates the holiday list covers", () => {
    expect(cycleSelfCheck({ start: "2020-01-01", end: "2020-01-02" }, "2030-05-05")).toBeNull();
  });
});
