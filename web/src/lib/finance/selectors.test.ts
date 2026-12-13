import { describe, expect, it } from "vitest";

import { buildSnapshot, selectActiveBudgets } from "@/lib/finance/selectors";
import type { FinanceTables } from "@/lib/finance/types";

const now = new Date("2026-08-12T09:00:00+03:00");

const tables: FinanceTables = {
  accounts: [
    {
      recordId: "cash",
      rowNumber: 2,
      name: "Checking Account",
      institution: "Example Bank",
      type: "Current",
      status: "Active",
      reportedBalance: 1_000,
      calculatedBalance: 1_250,
      balanceAsOf: "2026-08-11",
      includeInLiquidity: true,
      liquidityMissing: false,
      creditCardDebt: 0,
      availableCredit: 0,
      notes: null,
    },
    {
      recordId: "card",
      rowNumber: 3,
      name: "Example Credit Card",
      institution: "Example Card Issuer",
      type: "Credit Card",
      status: "Active",
      reportedBalance: 0,
      calculatedBalance: 0,
      balanceAsOf: "2026-08-10",
      includeInLiquidity: false,
      liquidityMissing: false,
      creditCardDebt: 50,
      availableCredit: 950,
      notes: null,
    },
  ],
  transactions: [
    {
      recordId: "pending-income",
      rowNumber: 2,
      effectiveDate: "2026-08-20",
      name: "Expected salary",
      type: "Income",
      status: "Pending",
      amount: 2_700,
      currency: "EUR",
      account: "Checking Account",
      destinationAccount: null,
      category: "Salary Income",
      counterparty: "Employer",
      notes: null,
    },
  ],
  bills: [
    {
      recordId: "bill",
      rowNumber: 2,
      name: "Electricity",
      provider: "Example Power",
      dueDate: "2026-08-20",
      amount: 80,
      currency: "EUR",
      status: "Upcoming",
      paymentType: "Utility",
      frequency: "Monthly",
      priority: "High",
      essentiality: "Essential",
      evidenceStatus: "Confirmed",
      paymentAccount: "Checking Account",
      category: "Utilities",
      notes: null,
    },
  ],
  obligations: [
    {
      recordId: "debt",
      rowNumber: 2,
      name: "Tax arrangement",
      creditor: "Tax Authority",
      type: "Tax",
      status: "Active",
      priority: "High",
      currentBalance: 200,
      knownPayment: 40,
      nextDueDate: "2026-08-31",
      strategy: "Pay monthly",
      lastVerified: "2026-08-10",
      notes: null,
    },
    {
      recordId: "stale-card-debt",
      rowNumber: 3,
      name: "Example Credit Card",
      creditor: "Example Card Issuer",
      type: "Credit Card",
      status: "Active",
      priority: "High",
      currentBalance: 45,
      knownPayment: 20,
      nextDueDate: null,
      strategy: null,
      lastVerified: "2026-08-01",
      notes: "Older than the Accounts card balance",
    },
  ],
  investments: [
    {
      recordId: "investment",
      rowNumber: 2,
      name: "Example ETF",
      status: "Holding",
      currentValue: 500,
      currency: "EUR",
      lastVerified: "2026-08-10",
      notes: null,
    },
  ],
  budgets: [
    {
      recordId: "budget",
      rowNumber: 2,
      period: "Aug 2026 — Groceries",
      periodStart: "2026-08-01",
      category: "Groceries",
      parentGroup: "Food",
      plannedAmount: 300,
      actual: 100,
      projectedRemaining: 200,
      state: "OK",
      essentiality: "Essential",
      notes: null,
    },
  ],
  insurancePolicies: [],
  goals: [],
  annualPlan: [],
  checks: [],
};

describe("command center selectors", () => {
  it("uses the current Accounts card debt instead of a duplicated stale obligation balance", () => {
    const snapshot = buildSnapshot(tables, now);

    expect(snapshot.kpis.confirmedLiquidity).toBe(1_250);
    expect(snapshot.kpis.investments).toBe(500);
    expect(snapshot.kpis.totalDebt).toBe(250);
  });

  it("retains a credit-card obligation when no matching Accounts card exists", () => {
    const withUnmatchedCard = structuredClone(tables);
    withUnmatchedCard.obligations.push({
      ...withUnmatchedCard.obligations[1],
      recordId: "unmatched-card",
      name: "Other Credit Card",
      currentBalance: 75,
    });

    expect(buildSnapshot(withUnmatchedCard, now).kpis.totalDebt).toBe(325);
  });

  it("does not collapse distinct non-Latin card names during duplicate matching", () => {
    const nonLatinCards = structuredClone(tables);
    nonLatinCards.accounts[1].name = "Κάρτα Α-Δοκιμή";
    nonLatinCards.obligations[1].name = "Κάρτα Δοκιμής";

    expect(buildSnapshot(nonLatinCards, now).kpis.totalDebt).toBe(295);
  });

  it("calculates upcoming bills, current budget, and protected discretionary capacity", () => {
    const snapshot = buildSnapshot(tables, now);

    expect(snapshot.kpis.billsNext30Days).toBe(80);
    expect(snapshot.kpis.budgetRemaining).toBe(200);
    expect(snapshot.kpis.safeDiscretionaryCapacity).toBe(1_045);
  });

  it("caps the protected living envelope at EUR 150", () => {
    const highLiquidity = structuredClone(tables);
    highLiquidity.accounts[0].reportedBalance = 3_000;
    highLiquidity.accounts[0].calculatedBalance = 3_000;
    expect(buildSnapshot(highLiquidity, now).kpis.safeDiscretionaryCapacity).toBe(2_770);
  });

  it("keeps discretionary capacity Missing when any included liquidity is unknown", () => {
    const incomplete = structuredClone(tables);
    incomplete.accounts[0].reportedBalance = null;
    incomplete.accounts[0].calculatedBalance = null;
    incomplete.accounts[0].liquidityMissing = true;
    expect(buildSnapshot(incomplete, now).kpis.safeDiscretionaryCapacity).toBeNull();
  });

  it("keeps budget remaining Missing when any current-period amount is unknown", () => {
    const incomplete = structuredClone(tables);
    incomplete.budgets.push({ ...incomplete.budgets[0], recordId: "unknown-budget", projectedRemaining: null });
    expect(buildSnapshot(incomplete, now).kpis.budgetRemaining).toBeNull();
  });

  it("selects only the budget period matching the refreshed month", () => {
    const july = {
      ...tables.budgets[0],
      recordId: "july-budget",
      period: "Jul 2026 — Groceries",
      periodStart: "2026-07-01",
      actual: 250,
    };
    const august = {
      ...tables.budgets[0],
      recordId: "august-budget",
      period: "Aug 2026 — Groceries",
      periodStart: "2026-08-01",
      actual: 100,
    };

    expect(selectActiveBudgets([july, august], "2026-08-14T06:00:00.000Z")).toEqual([
      august,
    ]);
    expect(selectActiveBudgets([july, august], "2026-07-31T21:30:00.000Z")).toEqual([
      august,
    ]);
  });
});
