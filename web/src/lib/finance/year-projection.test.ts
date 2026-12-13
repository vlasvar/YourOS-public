import { describe, expect, it } from "vitest";

import { syntheticOutlook } from "./year-fixture.test-data";
import { defaultScenarioInput, projectYear, resolveScenario, yearFlows, yearTotals } from "./year-projection";

describe("year projection (default scenario)", () => {
  const data = syntheticOutlook();
  const scenario = resolveScenario(data, defaultScenarioInput(data));
  const projection = projectYear(data, scenario);

  it("matches the totals pinned in year-view.test.tsx", () => {
    expect(yearTotals(projection, scenario.monthlyTarget)).toEqual({ income: 40000, fixed: 14560, spending: 25440, leftover: 17640 });
  });
  it("computes months by hand", () => {
    expect(projection.map(p => p.spendable)).toEqual([1890, 1800, 1830, 1430, 1740, 4830, 1830, 1740, 1830, 1830, 1800, 2890]);
    expect(projection[2].enfia).toBe(60);
    expect(projection[10].enfia).toBe(0);
    expect(projection[5].extraIncome.map(e => e.amount)).toEqual([3000]);
  });
  it("tax scenario and disabled bonus", () => {
    const s = resolveScenario(data, { ...defaultScenarioInput(data), tax: true, bonusEnabled: false, target: "" });
    const p = projectYear(data, s);
    expect(p[1].pendingTax).toBe(0);
    expect(p[2].pendingTax).toBe(100);
    expect(p[5].spendable).toBe(1830 - 100);
    expect(yearTotals(p, s.monthlyTarget).leftover).toBeNull();
    expect(yearFlows(p, null)[0].delta).toBe(1890);
  });
  it("falls back to baseline for blank or invalid input", () => {
    const s = resolveScenario(data, { ...defaultScenarioInput(data), electricity: "", mobile: "abc" });
    expect(s.monthlyElectricity).toBe(60);
    expect(s.monthlyMobile).toBe(30);
  });
});
