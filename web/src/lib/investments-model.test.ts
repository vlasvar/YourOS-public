import { describe, expect, it } from "vitest";

import { chartPoints, investmentsModel, parseLogRows, parsePortfolioRows, type PortfolioLogRow, type PortfolioPosition } from "./investments-model";

const pos = (ticker: string, extra: Partial<PortfolioPosition> = {}): PortfolioPosition => ({
  ticker, name: ticker, type: "ETF", platform: "Test", currency: "EUR", quantity: 1, avgCost: 10, costBasisEur: 10,
  opened: null, status: "Open", lastUpdated: null, notes: null, ...extra,
});
const row = (date: string, ticker: string, valueEur: number | null, costBasisEur: number | null = 100): PortfolioLogRow => ({
  date, ticker, quantity: 1, price: valueEur, currency: "EUR", fxToEur: 1, valueEur, costBasisEur, source: null, note: null,
});

describe("parsing through the shared helpers", () => {
  it("reads Greek text numbers and dd/mm/yyyy, ISO and serial dates", () => {
    const log = parseLogRows([
      ["Date"],
      ["14/11/2026", "aaa", "1.234,5", "2,5", "EUR", "1", "1.234,56", "1.000", "x", ""],
      ["2026-11-15", "AAA", 2, 3, "EUR", 1, 10, 9, null, null],
      [46341, "BBB", 2, 3, "EUR", 1, 11, 9, null, null],
      ["garbage", "AAA"],
      ["14/11/2026", ""],
    ]);
    expect(log).toHaveLength(3);
    expect(log[0]).toMatchObject({ date: "2026-11-14", ticker: "AAA", quantity: 1234.5, valueEur: 1234.56, costBasisEur: 1000 });
    expect(log[1].date).toBe("2026-11-15");
    expect(log[2].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("keeps unreadable numbers null, not 0, and skips rows without a ticker", () => {
    const [p] = parsePortfolioRows([["Ticker"], ["xyz", "Name", "ETF", "R", "EUR", "n/a", "", "1.000,00", "01/02/2026", "Open", "", ""], [""]]);
    expect(p).toMatchObject({ ticker: "XYZ", quantity: null, avgCost: null, costBasisEur: 1000, opened: "2026-02-01" });
  });

  it("the last row of a date+ticker pair wins", () => {
    const log = parseLogRows([["h"], ["2026-11-01", "A", 1, 1, "EUR", 1, 5, 5], ["2026-11-01", "A", 1, 1, "EUR", 1, 7, 5]]);
    expect(log).toHaveLength(1);
    expect(log[0].valueEur).toBe(7);
  });
});

describe("investmentsModel", () => {
  const positions = [pos("A"), pos("B", { opened: "2026-11-03" })];
  const log = [
    row("2026-11-01", "A", 100), // B not open yet: complete
    row("2026-11-02", "A", 110),
    row("2026-11-03", "A", 120), // B open, no row: incomplete
    row("2026-11-04", "A", 130), row("2026-11-04", "B", 50, 40),
    row("2026-11-05", "A", 140), row("2026-11-05", "B", null, 40), // B without a value: incomplete
  ];
  const m = investmentsModel(positions, log, "2026-11-06");

  it("totals value and cost per day and gains only on complete days", () => {
    expect(m.series.map((d) => [d.date, d.value, d.cost, d.complete])).toEqual([
      ["2026-11-01", 100, 100, true],
      ["2026-11-02", 110, 100, true],
      ["2026-11-03", 120, 100, false],
      ["2026-11-04", 180, 140, true],
      ["2026-11-05", 140, 140, false],
    ]);
    expect(m.series[3]).toMatchObject({ gain: 40, gainPct: 28.57 });
    expect(m.series[2]).toMatchObject({ gain: null, missing: ["B"] });
    expect(m.series[4].missing).toEqual(["B"]);
    expect(m.incompleteDays).toBe(2);
  });

  it("the headline is the latest complete day, as-of is the latest log day", () => {
    expect(m.headline?.date).toBe("2026-11-04");
    expect(m.asOf).toBe("2026-11-05");
  });

  it("positions: latest quantity / value / cost / gain, null when unknown", () => {
    const a = m.positions.find((p) => p.ticker === "A")!;
    const b = m.positions.find((p) => p.ticker === "B")!;
    expect(a).toMatchObject({ latestValue: 140, cost: 100, gain: 40, gainPct: 40, valueDate: "2026-11-05" });
    expect(b.latestValue).toBeNull();
    expect(b.gain).toBeNull();
    expect(b.gainPct).toBeNull();
    expect(a.recent[0].date).toBe("2026-11-05");
  });

  it("a position without any log keeps value and gain null and falls back to the Portfolio cost", () => {
    const only = investmentsModel([pos("C", { costBasisEur: null })], [], "2026-11-06");
    expect(only.positions[0]).toMatchObject({ latestValue: null, cost: null, gain: null });
    expect(only.headline).toBeNull();
    expect(only.evidence).toBeNull();
  });

  it("an unknown cost makes the day's cost and gain unknown, never 0", () => {
    const x = investmentsModel([pos("A")], [row("2026-11-01", "A", 10, null)], "2026-11-01");
    expect(x.series[0]).toMatchObject({ value: 10, cost: null, gain: null, complete: true });
  });

  it("staleness: >3 days estimate, >7 days also stale", () => {
    const at = (today: string) => investmentsModel([pos("A")], [row("2026-11-01", "A", 1)], today).evidence!;
    expect(at("2026-11-04")).toMatchObject({ estimate: false, stale: false });
    expect(at("2026-11-05")).toMatchObject({ estimate: true, stale: false });
    expect(at("2026-11-09")).toMatchObject({ estimate: true, stale: true });
  });

  it("empty tabs: no positions, no log, nothing invented", () => {
    const e = investmentsModel([], [], "2026-11-06");
    expect(e).toMatchObject({ hasPositions: false, hasLog: false, headline: null, asOf: null, series: [] });
  });
});

describe("chartPoints", () => {
  const series = investmentsModel([pos("A"), pos("B")], [
    row("2026-11-02", "A", 10), row("2026-11-02", "B", 10),
    row("2026-11-03", "A", 12), // incomplete
    row("2026-11-09", "A", 20), row("2026-11-09", "B", 20),
  ], "2026-11-10").series;
  const label = (k: string) => k;

  it("draws an incomplete day as a gap (null value), flagged, not as a dip", () => {
    const pts = chartPoints(series, "month", "2026-11-01", "2026-11-30", "2026-11-10", label);
    const d3 = pts.find((p) => p.key === "2026-11-03")!;
    expect(d3).toMatchObject({ value: null, incomplete: true });
    expect(pts.find((p) => p.key === "2026-11-02")!.value).toBe(20);
    expect(pts.find((p) => p.key === "2026-11-11")).toMatchObject({ value: null, future: true });
  });

  it("weekly buckets use their last complete day", () => {
    const pts = chartPoints(series, "half", "2026-07-01", "2026-12-31", "2026-11-10", label);
    const w = pts.find((p) => p.key === "week:2026-11-02")!;
    expect(w).toMatchObject({ value: 20, day: "2026-11-02" });
    expect(pts.find((p) => p.key === "week:2026-11-09")!.value).toBe(40);
  });
});
