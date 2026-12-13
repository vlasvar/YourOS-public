import type { InsightTransaction } from "./daily-spend";

/** Hand-made rows (no real data). Today in the tests is 2026-11-26 (Thursday). */
const tx = (date: string | null, description: string, amount: number | null, over: Partial<InsightTransaction> = {}): InsightTransaction => ({
  date, description, amount, type: "Expense", status: "Confirmed", scope: "Alex", category: null, ...over,
});

export const TODAY = "2026-11-26";

export const goldenTransactions: InsightTransaction[] = [
  // Sat 24 Oct: before the 25th cycle boundary
  tx("2026-10-24", "Test Cafe — latte", 4.5, { category: "Coffee" }),
  tx("2026-10-24", "Test Grocer", 20, { category: "Groceries" }),
  // Mon 26 Oct: float-sum case, suffix with plain hyphen
  tx("2026-10-26", "Test Fuel - Station 5", 10.1, { category: "Fuel" }),
  tx("2026-10-26", "Test Kiosk", 0.2),
  // month boundary
  tx("2026-10-31", "Test Shop", 50, { category: "Shopping" }),
  tx("2026-11-01", "Test Pharmacy", 30, { category: "Pharmacy" }),
  // week boundary: Sun 22 | Mon 23
  tx("2026-11-22", "Test Dinner", 40, { category: "Restaurant" }),
  tx("2026-11-23", "Test Mart", 60, { category: "Groceries" }),
  // cycle boundary 24 | 25 Nov
  tx("2026-11-24", "Test Bus", 12, { category: "Transport" }),
  tx("2026-11-25", "Test Kiosk", 8),
  tx("2026-11-26", "Test Lunch", 20, { category: "Dining" }),
  // excluded rows
  tx("2026-10-27", "Test Refund", 100, { type: "Refund" }),
  tx("2026-11-10", "Test Pending", 500, { status: "Pending" }),
  tx("2026-11-11", "Test Other Scope", 700, { scope: "Other" }),
  tx("2026-11-12", "Test Transfer", 900, { type: "Transfer" }),
  tx(null, "Test No Date", 300),
  tx("2026-11-13", "Test No Amount", null),
  tx("2026-11-14", "Test Salary", 2000, { type: "Income" }),
  tx("2026-11-15", "Test Loan", 150, { type: "Debt Payment" }),
];
