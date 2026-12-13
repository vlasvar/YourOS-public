import { describe, expect, it } from "vitest";

import { matchFamily, planCycleSeed, cycleFor, type Cell } from "./daily-budget";

describe("matchFamily keeps separate tax obligations apart", () => {
  it("gives road tax, the 4611 arrangement and the monthly instalment different families", () => {
    expect(matchFamily("Road tax 2027 — DEMO123")).toBe("road-tax");
    expect(matchFamily("Τέλη κυκλοφορίας 2027")).toBe("road-tax");
    expect(matchFamily("Tax instalment — next payment")).toBe("tax");
    expect(matchFamily("Tax office instalment")).toBe("tax");
  });

  it("still seeds the monthly tax instalment when the new cycle already holds a road-tax line", () => {
    const row = (id: string, cycle: string, tier: string, item: string, amount: Cell, due: string, source: string, scheduleId = ""): Cell[] =>
      [id, cycle, tier, item, amount, due, "Active planned", source, "YourOS", "", scheduleId];
    const records = [
      row("203003-salary", "2030-03", "INCOME", "Demo salary", 2000, "2030-02-25", "Hand"),
      row("203003-tax", "2030-03", "HARD", "Tax office instalment", "€120,50", "2030-02-28", "Hand"),
      row("n-road", "2030-04", "HARD", "Road tax 2031 — DEMO123", "€90,00", "2030-04-20", "Hand", "sched-road"),
    ];
    const rows = planCycleSeed({ records, cycle: cycleFor("2030-03-26"), scheduleMatrix: [["ID"]], insuranceMatrix: [["ID"]] });
    const tax = rows.find((r) => r[3] === "Tax office instalment");
    expect(tax).toBeDefined();
    // A text amount such as "€120,50" is read as a number, never written back as unknown.
    expect(tax?.[4]).toBe(120.5);
    expect(rows.some((r) => String(r[3]).includes("road tax"))).toBe(false);
  });
});
