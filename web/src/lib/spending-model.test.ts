import { describe, expect, it } from "vitest";

import type { DailyPicture } from "@/lib/active-register/daily-budget";
import { demoTransactionRows } from "@/lib/finance/fixtures";
import { buildSummary } from "@/lib/summary-model";

import {
  barRange,
  buildSpending,
  editValues,
  filterTransactions,
  groupByDay,
  parseSpendingParams,
  periodCategories,
  rangeStats,
  spendingTransactions,
} from "./spending-model";

const TODAY = "2026-11-14";
const row = (id: string, date: string, desc: string, type: string, status: string, amount: number | string, account = "Checking Account", category = "Groceries", scope = "Alex", dest = "") =>
  [id, date, desc, type, status, amount, account, dest, category, scope];

const rows = [
  row("t1", "10/11/2026", "Blue Door Bistro", "Expense", "Confirmed", 30, "Checking Account", "Dining Out"),
  row("t2", "12/11/2026", "Corner Basket — 09:12", "Expense", "Confirmed", 20),
  row("t3", "12/11/2026", "Nimbus Café", "Expense", "Confirmed", 5.5, "Harbor Card", "Dining Out"),
  row("t4", "13/11/2026", "Fern Pharmacy", "Expense", "Pending", 12.3, "Checking Account", "Health"),
  row("t5", "13/11/2026", "Salary", "Income", "Confirmed", 2000, "Checking Account", "Salary"),
  row("t6", "13/11/2026", "Move to savings", "Transfer", "Confirmed", 100, "Checking Account", "", "Alex", "Savings"),
  row("t7", "11/11/2026", "Card repayment", "Debt Payment", "Confirmed", 50),
  row("t8", "11/11/2026", "Old order", "Expense", "Cancelled", 9),
  row("t9", "", "Undated entry", "Expense", "Confirmed", "abc"),
  row("p1", "12/11/2026", "Partner rent", "Expense", "Confirmed", 300, "Checking Account", "Rent", "Partner"),
];

const input = { today: TODAY, transactionRows: rows, todayCells: { lastUpdate: "14/11/2026 06:47", lastNote: "ok" } };

describe("buildSpending", () => {
  it("keeps every Alex row of every type and status, newest first, undated last", () => {
    const data = buildSpending(input);
    expect(data.transactions.map((t) => t.id)).toEqual(["t6", "t5", "t4", "t3", "t2", "t8", "t7", "t1", "t9"]);
    expect(data.transactions.find((t) => t.id === "t9")).toMatchObject({ date: null, amount: null });
    expect(data.transactions.some((t) => t.id === "p1")).toBe(false);
    expect(data.types).toEqual(["Expense", "Income", "Transfer", "Debt Payment"]);
    expect(data.accounts).toEqual(["Checking Account", "Harbor Card", "Savings"]);
    expect(data.operator).toMatchObject({ date: TODAY, time: "06:47" });
  });

  it("counts only confirmed expenses in the daily series", () => {
    const data = buildSpending(input);
    expect(data.daily.map((d) => [d.date, d.spent, d.count])).toEqual([
      ["2026-11-10", 30, 1],
      ["2026-11-11", 0, 0],
      ["2026-11-12", 25.5, 2],
      ["2026-11-13", 0, 0],
      ["2026-11-14", 0, 0],
    ]);
  });

  it("produces the same daily series and period stats as the Summary screen (demo register)", () => {
    const now = new Date("2026-11-14T10:00:00Z");
    const transactionRows = demoTransactionRows(now);
    const spending = buildSpending({ today: TODAY, transactionRows, todayCells: { lastUpdate: "", lastNote: "" } });
    const summary = buildSummary({
      now, today: TODAY, picture: { payday: "2026-10-23", end: "2026-11-24" } as DailyPicture, scheduleMatrix: [["Record ID"]],
      transactionRows, accountRows: [], todayCells: { cycleStart: "", cycleEnd: "", lastUpdate: "", lastNote: "" }, drive: { status: "error" },
    });
    expect(spending.daily).toEqual(summary.daily);
    expect(spending.stats).toEqual(summary.stats);
  });
});

describe("list helpers", () => {
  const list = spendingTransactions(rows);

  it("filters by accent-free search, type, account (source or destination) and category", () => {
    const f = { query: "", type: "", account: "", category: null };
    expect(filterTransactions(list, { ...f, query: "cafe" }).map((t) => t.id)).toEqual(["t3"]);
    expect(filterTransactions(list, { ...f, query: "transfer" }).map((t) => t.id)).toEqual(["t6"]);
    expect(filterTransactions(list, { ...f, type: "Income" }).map((t) => t.id)).toEqual(["t5"]);
    expect(filterTransactions(list, { ...f, account: "Savings" }).map((t) => t.id)).toEqual(["t6"]);
    expect(filterTransactions(list, { ...f, category: "food" }).map((t) => t.id)).toEqual(["t3", "t2", "t8", "t7", "t1", "t9"]);
  });

  it("groups consecutive rows by day", () => {
    const groups = groupByDay(list);
    expect(groups[0]).toMatchObject({ date: "2026-11-13" });
    expect(groups[0].rows).toHaveLength(3);
    expect(groups.at(-1)).toMatchObject({ date: null });
  });

  it("totals categories of counted spending for a period", () => {
    expect(periodCategories(list, "2026-11-01", "2026-11-30", TODAY)).toEqual([
      { key: "food", mark: "F", total: 55.5, count: 3 },
    ]);
  });

  it("aggregates a bar's range", () => {
    const { daily } = buildSpending(input);
    expect(barRange("week:2026-11-09", "2026-11-09")).toEqual({ start: "2026-11-09", end: "2026-11-15" });
    expect(barRange("month:2026-02", "2026-02-01")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(rangeStats(daily, "2026-11-09", "2026-11-15")).toEqual({ spent: 55.5, count: 3, maxAmount: 30, maxWhat: "Blue Door Bistro" });
    expect(rangeStats(daily, "2026-01-01", "2026-01-31")).toEqual({ spent: null, count: 0, maxAmount: null, maxWhat: "" });
  });

  it("passes the record identity saveTransaction needs", () => {
    expect(editValues(list.find((t) => t.id === "t6")!)).toEqual({
      recordId: "t6", effectiveDate: "2026-11-13", name: "Move to savings", type: "Transfer", status: "Confirmed",
      amount: 100, currency: "EUR", account: "Checking Account", destinationAccount: "Savings", category: "",
    });
  });

  it("parses query params with safe defaults", () => {
    expect(parseSpendingParams({}, TODAY)).toEqual({ view: "month", metric: "amount", day: null });
    expect(parseSpendingParams({ view: "half", metric: "count", day: "2026-11-02" }, TODAY)).toEqual({ view: "half", metric: "count", day: "2026-11-02" });
    expect(parseSpendingParams({ view: "decade", day: "2026-12-01" }, TODAY)).toEqual({ view: "month", metric: "amount", day: null });
    expect(parseSpendingParams({ day: "2026-02-30" }, TODAY).day).toBeNull();
  });
});
