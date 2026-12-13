import { describe, expect, it } from "vitest";

import {
  accountsModel,
  debtLabel,
  debtModel,
  evidenceOf,
  insuranceModel,
  paymentsPerYear,
} from "@/lib/browse-model";
import { demoFinanceTables } from "@/lib/finance/fixtures";
import type { Account, InsurancePolicy } from "@/lib/finance/types";

const TODAY = "2026-11-14";

const account = (over: Partial<Account>): Account => ({
  recordId: "a", rowNumber: 2, name: "Demo Current", institution: "Demo Bank", type: "Checking", status: "Active",
  reportedBalance: 100, balanceAsOf: "2026-11-13", includeInLiquidity: true, liquidityMissing: false,
  creditCardDebt: null, availableCredit: 0, notes: null, ...over,
});

const policy = (over: Partial<InsurancePolicy>): InsurancePolicy => ({
  ...demoFinanceTables().insurancePolicies[0], recordId: "p", name: "Pol", status: "Active", paymentFrequency: "Annual",
  lastPremiumPaid: 100, renewalDate: "2027-06-01", coverageEnd: null, ...over,
});

describe("evidenceOf", () => {
  it("is fresh up to 3 days, estimate after 3, also stale after 7, undated is both", () => {
    expect(evidenceOf("2026-11-11", TODAY)).toMatchObject({ ageDays: 3, estimate: false, stale: false });
    expect(evidenceOf("2026-11-10", TODAY)).toMatchObject({ ageDays: 4, estimate: true, stale: false });
    expect(evidenceOf("2026-11-07", TODAY)).toMatchObject({ ageDays: 7, estimate: true, stale: false });
    expect(evidenceOf("2026-11-06", TODAY)).toMatchObject({ ageDays: 8, estimate: true, stale: true });
    expect(evidenceOf(null, TODAY)).toMatchObject({ ageDays: null, estimate: true, stale: true });
  });
});

describe("accountsModel", () => {
  it("gives a firm liquidity number only when every balance is ≤3 days old", () => {
    const fresh = accountsModel([account({ recordId: "1" }), account({ recordId: "2", reportedBalance: 50 })], TODAY);
    expect(fresh.liquidity).toMatchObject({ total: 150, firm: true, estimate: false });
    const old = accountsModel([account({ recordId: "1" }), account({ recordId: "2", balanceAsOf: "2026-11-01" })], TODAY);
    expect(old.liquidity).toMatchObject({ total: 200, firm: false, estimate: true, stale: true });
  });

  it("keeps unknown balances out of the sum and never turns them into 0", () => {
    const m = accountsModel([account({ recordId: "1" }), account({ recordId: "2", reportedBalance: null })], TODAY);
    expect(m.liquidity).toMatchObject({ total: 100, unknownBalances: 1, firm: false });
    expect(accountsModel([account({ reportedBalance: null })], TODAY).liquidity.total).toBeNull();
    expect(accountsModel([], TODAY).liquidity.total).toBeNull();
  });

  it("excludes credit cards, finds the current account and savings, one dot per evidence date", () => {
    const m = accountsModel(
      [
        account({ recordId: "1", name: "Main Current Account" }),
        account({ recordId: "2", name: "Rainy day", type: "Savings", includeInLiquidity: true, balanceAsOf: "2026-11-01", reportedBalance: 900 }),
        account({ recordId: "3", name: "Card", type: "Credit Card", includeInLiquidity: false, creditCardDebt: 40 }),
      ],
      TODAY,
    );
    expect(m.liquidity.accounts).toBe(2);
    expect(m.primaryAccount?.id).toBe("1");
    expect(m.savings).toMatchObject({ found: true, total: 900, stale: true });
    expect(m.dots.map((d) => d.date)).toEqual(["2026-11-01", "2026-11-13"]);
    expect(m.rows.find((r) => r.id === "1")?.edit).toMatchObject({ kind: "account", values: { recordId: "1" } });
  });
});

describe("debtModel", () => {
  it("sums known values and counts unknowns", () => {
    const m = debtModel([
      { id: "1", name: "A", currentBalance: 1000, monthlyPayment: 100 },
      { id: "2", name: "B", currentBalance: null, monthlyPayment: null },
    ]);
    expect(m).toMatchObject({ total: 1000, unknownBalances: 1, monthly: 100, unknownMonthly: 1 });
    expect(debtModel([{ id: "1", name: "A", currentBalance: null, monthlyPayment: null }]).total).toBeNull();
  });
});

describe("insuranceModel", () => {
  it("annualises premiums by payment frequency", () => {
    expect(paymentsPerYear("Annual")).toBe(1);
    expect(paymentsPerYear("Monthly")).toBe(12);
    expect(paymentsPerYear("Quarterly")).toBe(4);
    expect(paymentsPerYear("Εξαμηνιαία")).toBe(2);
    expect(paymentsPerYear("whenever")).toBeNull();
    const m = insuranceModel(
      [policy({ recordId: "1", paymentFrequency: "Monthly", lastPremiumPaid: 10 }), policy({ recordId: "2", paymentFrequency: null }), policy({ recordId: "3", status: "Cancelled" })],
      TODAY,
    );
    expect(m).toMatchObject({ annualTotal: 120, unknownPremiums: 1, activeCount: 2 });
  });

  it("highlights renewals within 30 days and picks the next one", () => {
    const m = insuranceModel(
      [
        policy({ recordId: "late", renewalDate: "2027-03-01" }),
        policy({ recordId: "soon", renewalDate: "2026-12-14" }),
        policy({ recordId: "edge", renewalDate: "2026-12-15" }),
        policy({ recordId: "past", renewalDate: "2026-11-01" }),
      ],
      TODAY,
    );
    const state = (id: string) => m.rows.find((r) => r.id === id)?.renewal;
    expect(state("soon")).toBe("soon");
    expect(state("edge")).toBe("later");
    expect(state("past")).toBe("past");
    expect(m.nextRenewal).toMatchObject({ id: "soon", days: 30, soon: true });
    expect(m.soonCount).toBe(1);
  });
});

describe("debtLabel / debtModel", () => {
  it("preserves supplied names without inferring an issuer", () => {
    expect(debtLabel("Reward World Mastercard *0001 (Closing)")).toBe("Reward World Mastercard *0001 (Closing)");
    expect(debtLabel("Demo card")).toBe("Demo card");
    expect(debtLabel("Test loan")).toBe("Test loan");
  });

  it("sums the known balances and counts the unknown ones", () => {
    const m = debtModel([
      { id: "1", name: "Reward World Mastercard *0001 (Closing)", currentBalance: 1340.64, monthlyPayment: null },
      { id: "2", name: "Test loan", currentBalance: 100, monthlyPayment: 10 },
      { id: "3", name: "Test card", currentBalance: null, monthlyPayment: null },
    ]);
    expect(m.rows[0].name).toBe("Reward World Mastercard *0001 (Closing)");
    expect(m.total).toBe(1440.64);
    expect(m.unknownBalances).toBe(1);
  });
});
