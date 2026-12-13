import { describe, expect, it } from "vitest";

import { compare } from "./compare";
import { dailySpend } from "./daily-spend";
import { periodBars, periodStats } from "./period-stats";
import { period } from "./periods";
import { goldenTransactions, TODAY } from "./golden-fixture";

const daily = dailySpend(goldenTransactions, TODAY);
const at = (d: string) => daily.find((r) => r.date === d)!;

describe("golden: daily", () => {
  it("zero-fills from the first counted expense to today", () => {
    expect(daily).toHaveLength(34); // 24 Oct .. 26 Nov
    expect(daily[0].date).toBe("2026-10-24");
    expect(daily.at(-1)!.date).toBe(TODAY);
    expect(at("2026-11-13")).toMatchObject({ spent: 0, count: 0, maxAmount: null, maxWhat: "" });
  });
  it("totals, counts and biggest purchase per day", () => {
    expect(at("2026-10-24")).toMatchObject({ spent: 24.5, count: 2, maxAmount: 20, maxWhat: "Test Grocer" });
    expect(at("2026-10-26")).toMatchObject({ spent: 10.3, count: 2, maxAmount: 10.1, maxWhat: "Test Fuel" });
    expect(at("2026-10-31")).toMatchObject({ spent: 50, count: 1 });
    expect(at("2026-11-01")).toMatchObject({ spent: 30, count: 1, maxWhat: "Test Pharmacy" });
    expect(at("2026-11-23")).toMatchObject({ spent: 60 });
    expect(daily.reduce((s, r) => s + r.spent, 0)).toBeCloseTo(254.8, 6);
  });
  it("excludes refund, pending, other scope, transfer, no date, no amount, income, debt payment", () => {
    for (const d of ["2026-10-27", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"]) {
      expect(at(d).spent).toBe(0);
      expect(at(d).count).toBe(0);
    }
    expect(daily.reduce((s, r) => s + r.count, 0)).toBe(11);
  });
  it("trend7 is the mean of the trailing up-to-7 days", () => {
    expect(at("2026-10-24").trend7).toBe(24.5); // 1 day
    expect(at("2026-10-26").trend7).toBe(11.6); // (24.5+0+10.3)/3
    expect(at("2026-11-01").trend7).toBe(12.9); // (10.3+0+0+0+0+50+30)/7
    expect(at("2026-11-25").trend7).toBe(17.14); // 120/7
    expect(at("2026-11-26").trend7).toBe(20); // (0+0+40+60+12+8+20)/7
  });
  it("returns [] with nothing countable", () => {
    expect(dailySpend([], TODAY)).toEqual([]);
  });
});

describe("golden: period stats", () => {
  const stats = periodStats(daily);
  const get = (k: string) => stats.find((s) => s.key === k);
  it("splits at week, month and cycle boundaries", () => {
    expect(get("week:2026-11-23")).toEqual({ key: "week:2026-11-23", total: 100, days: 4, avg: 25 });
    expect(get("week:2026-11-16")).toEqual({ key: "week:2026-11-16", total: 40, days: 7, avg: 5.71 });
    expect(get("week:2026-10-19")).toEqual({ key: "week:2026-10-19", total: 24.5, days: 2, avg: 12.25 });
    expect(get("week:2026-10-26")).toEqual({ key: "week:2026-10-26", total: 90.3, days: 7, avg: 12.9 });
    expect(get("month:2026-11")).toEqual({ key: "month:2026-11", total: 170, days: 26, avg: 6.54 });
    expect(get("month:2026-10")).toEqual({ key: "month:2026-10", total: 84.8, days: 8, avg: 10.6 });
    // Saturday 24 Oct is already inside the cycle that began on payday, Friday 23 Oct.
    expect(get("cycle:2026-10-23")).toEqual({ key: "cycle:2026-10-23", total: 226.8, days: 32, avg: 7.09 });
    expect(get("cycle:2026-11-25")).toEqual({ key: "cycle:2026-11-25", total: 28, days: 2, avg: 14 });
    expect(get("half:2026-H2")).toEqual({ key: "half:2026-H2", total: 254.8, days: 34, avg: 7.49 });
    expect(get("year:2026")).toEqual({ key: "year:2026", total: 254.8, days: 34, avg: 7.49 });
  });
});

describe("golden: compare", () => {
  const stats = periodStats(daily);
  it("trend similar, month lower, week higher", () => {
    const rows = compare(daily, stats, TODAY);
    expect(rows.map((r) => r.id)).toEqual(["trend", "month", "week"]);
    expect(rows[0]).toMatchObject({ a: 7.86, b: 7.49, dir: "similar", bLabel: "All 5 weeks" }); // 220/28 vs 254.8/34
    expect(rows[1]).toMatchObject({ a: 6.54, b: 10.6, dir: "lower" });
    expect(rows[2]).toMatchObject({ a: 25, b: 5.71, dir: "higher" });
  });
  it("is null when a side is missing or the base is 0", () => {
    const only = dailySpend([goldenTransactions[10]], TODAY); // today only
    const rows = compare(only, periodStats(only), TODAY);
    expect(rows[1]).toMatchObject({ a: 20, b: null, dir: null });
    expect(rows[2]).toMatchObject({ a: 20, b: null, dir: null });
    const zero = compare([], [{ key: "month:2026-11", total: 5, days: 1, avg: 5 }, { key: "month:2026-10", total: 0, days: 1, avg: 0 }], TODAY);
    expect(zero.map((r) => r.id)).toEqual(["month", "week"]); // no trend row without data
    expect(zero[0].dir).toBeNull();
  });
});

describe("golden: bars", () => {
  it("daily bars for the current cycle, live only up to today", () => {
    const bars = periodBars(daily, period("cycle", TODAY), TODAY);
    expect(bars).toHaveLength(29); // 25 Nov .. 23 Dec
    expect(bars[0]).toMatchObject({ key: "2026-11-25", value: 8, count: 1, trend: 17.14, live: true, kind: "day" });
    expect(bars[1]).toMatchObject({ value: 20, trend: 20, live: true });
    expect(bars[1].label.startsWith("Today, ")).toBe(true);
    expect(bars[2]).toMatchObject({ value: null, count: 0, trend: null, live: false });
  });
  it("month view has one bar per day", () => {
    const bars = periodBars(daily, period("month", "2026-11-10"), TODAY);
    expect(bars).toHaveLength(30);
    expect(bars[0]).toMatchObject({ key: "2026-11-01", value: 30, count: 1 });
  });
  it("weekly bars for the half-year with a 3-column trend", () => {
    const bars = periodBars(daily, period("half", TODAY), TODAY);
    const byKey = new Map(bars.map((b) => [b.key, b]));
    expect(bars[0].key).toBe("week:2026-06-29");
    expect(byKey.get("week:2026-10-19")).toMatchObject({ value: 12.25, count: 2, live: true, kind: "week" });
    expect(byKey.get("week:2026-10-26")).toMatchObject({ value: 12.9, count: 4, live: true, trend: 12.575 });
    expect(byKey.get("week:2026-10-12")).toMatchObject({ value: null, live: false, trend: null });
    expect(byKey.get("week:2026-11-30")).toMatchObject({ live: false });
  });
  it("monthly bars for the year", () => {
    const bars = periodBars(daily, period("year", TODAY), TODAY);
    expect(bars).toHaveLength(12);
    expect(bars[9]).toMatchObject({ key: "month:2026-10", value: 10.6, count: 5, live: true, kind: "month" });
    expect(bars[10]).toMatchObject({ key: "month:2026-11", value: 6.54, count: 6, live: true });
    expect(bars[10].trend).toBeCloseTo((10.6 + 6.54) / 2, 10);
    expect(bars[11]).toMatchObject({ value: null, live: false });
  });
});
