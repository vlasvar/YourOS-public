import { describe, expect, it } from "vitest";

import { categoryTotals, groupCategory } from "./categories";
import { goldenTransactions } from "./golden-fixture";

describe("groupCategory", () => {
  it.each([
    ["Groceries", "food", "F"], ["Fuel", "move", "T"], ["Pharmacy", "health", "H"], ["Electricity", "home", "U"],
    ["Shopping", "self", "P"], ["Misc", "other", "•"], [null, "other", "•"],
  ])("%s", (cat, key, mark) => expect(groupCategory(cat, "Expense")).toEqual({ key, mark }));
  it("income and refunds are always 'in'", () => {
    expect(groupCategory("Groceries", "Income")).toEqual({ key: "in", mark: "+" });
    expect(groupCategory("Groceries", "Refund")).toEqual({ key: "in", mark: "+" });
  });
});

describe("categoryTotals", () => {
  it("sums counted spending per group in a period, largest first", () => {
    // 1 Nov .. 26 Nov: pharmacy 30 (health); dinner 40 + lunch 20 (food); mart 60 (food); bus 12 (move); kiosk 8 (other)
    expect(categoryTotals(goldenTransactions, "2026-11-01", "2026-11-26")).toEqual([
      { key: "food", mark: "F", total: 120, count: 3 },
      { key: "health", mark: "H", total: 30, count: 1 },
      { key: "move", mark: "T", total: 12, count: 1 },
      { key: "other", mark: "•", total: 8, count: 1 },
    ]);
  });
  it("respects the period bounds and exclusions", () => {
    expect(categoryTotals(goldenTransactions, "2026-10-24", "2026-10-24")).toEqual([
      { key: "food", mark: "F", total: 24.5, count: 2 },
    ]);
    expect(categoryTotals(goldenTransactions, "2027-01-01", "2027-01-31")).toEqual([]);
  });
});
