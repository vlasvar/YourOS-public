import { describe, expect, it } from "vitest";

import { syntheticOutlook } from "@/lib/finance/year-fixture.test-data";
import { defaultScenarioInput, projectYear, resolveScenario, yearTotals } from "@/lib/finance/year-projection";

import { incomeCycleName, incomeEventAmount, yearModel } from "./year2027";

describe("yearModel", () => {
  const data = syntheticOutlook();
  const model = yearModel(data, defaultScenarioInput(data));

  it("passes the year-projection totals through unchanged", () => {
    const s = resolveScenario(data, defaultScenarioInput(data));
    expect(model.totals).toEqual(yearTotals(projectYear(data, s), s.monthlyTarget));
    expect(model.totals).toEqual({ income: 40000, fixed: 14560, spending: 25440, leftover: 17640 });
  });

  it("derives per-period obligations, room and the old chart flows", () => {
    expect(model.periods.map((p) => p.room)).toEqual([1890, 1800, 1830, 1430, 1740, 4830, 1830, 1740, 1830, 1830, 1800, 2890]);
    // income with extras − room = fixed + bills + enfia + charges + pending tax
    expect(model.periods[3].obligations).toBe(3000 - 1430);
    expect(model.periods.reduce((s, p) => s + p.obligations, 0)).toBeCloseTo(model.totals.fixed, 6);
    expect(model.periods[0].afterTarget).toBe(1890 - 650);
    expect(model.flowTotals.income).toBe(40000);
    expect(model.flowTotals.delta).toBe(17640);
    expect(model.roomPerMonth).toBe(2120);
    expect(model.extrasAnnual).toBe(4000);
    expect(model.taxMonths).toBe(8);
    expect(model.enfiaInstallment).toBe(60);
    expect(model.hasActual).toBe(false);
  });

  it("recalculates for another scenario", () => {
    const m = yearModel(data, { ...defaultScenarioInput(data), bonusEnabled: false, target: "" });
    expect(m.totals.income).toBe(37000);
    expect(m.totals.leftover).toBeNull();
    expect(m.periods[0].afterTarget).toBeNull();
  });

  it("represents negative room honestly", () => {
    const m = yearModel(data, { ...defaultScenarioInput(data), electricity: "2500" });
    expect(m.periods[0].room).toBeLessThan(0);
  });

  it("flags recorded actuals", () => {
    const d = syntheticOutlook();
    d.periods[0].actual = { income: 3100, expenses: 2900, delta: 200 };
    const m = yearModel(d, defaultScenarioInput(d));
    expect(m.hasActual).toBe(true);
    expect(m.periods[0].flow.actualDelta).toBe(200);
  });
});

describe("income helpers", () => {
  it("names the payroll cycle (25th onwards = next month)", () => {
    expect(incomeCycleName("2027-04-28")).toBe("May");
    expect(incomeCycleName("2027-07-15")).toBe("July");
    expect(incomeCycleName("2027-12-26")).toBe("January");
  });
  it("the bonus follows the toggle", () => {
    const data = syntheticOutlook();
    const bonus = { id: "b", name: "b", date: "2027-06-15", amount: 1, kind: "performance" as const, basis: "" };
    const on = resolveScenario(data, defaultScenarioInput(data));
    const off = resolveScenario(data, { ...defaultScenarioInput(data), bonusEnabled: false });
    expect(incomeEventAmount(bonus, on)).toBe(3000);
    expect(incomeEventAmount(bonus, off)).toBe(0);
    expect(incomeEventAmount({ ...bonus, kind: "statutory", amount: 700 }, off)).toBe(700);
  });
});
