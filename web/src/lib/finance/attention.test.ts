import { describe, expect, it } from "vitest";

import { buildAttention } from "@/lib/finance/attention";
import type { CommandCenterSnapshot } from "@/lib/finance/types";

const now = new Date("2026-08-12T09:00:00+03:00");

const snapshot = {
  accounts: [
    {
      recordId: "cash",
      rowNumber: 2,
      name: "Checking Account",
      institution: "Example Bank",
      type: "Current",
      status: "Active",
      reportedBalance: 1_000,
      balanceAsOf: "2026-08-01",
      includeInLiquidity: true,
      liquidityMissing: false,
      creditCardDebt: 0,
      availableCredit: 0,
      notes: null,
    },
  ],
  transactions: [],
  bills: [
    {
      recordId: "overdue",
      rowNumber: 2,
      name: "Tax installment",
      provider: "Tax Authority",
      dueDate: "2026-08-10",
      amount: 100,
      currency: "EUR",
      status: "Upcoming",
      paymentType: "Tax",
      frequency: "Monthly",
      priority: "Critical",
      essentiality: "Essential",
      evidenceStatus: "Confirmed",
      paymentAccount: null,
      category: "Tax",
      notes: null,
    },
  ],
  obligations: [],
  investments: [],
  budgets: [],
  insurancePolicies: [
    {
      recordId: "policy",
      rowNumber: 2,
      name: "Motorcycle",
      insurer: null,
      policyType: "Vehicle",
      status: "Active",
      paymentStatus: "Unknown",
      evidenceStatus: "Missing",
      insuredSubject: "Motorcycle",
      coverageStart: null,
      coverageEnd: "2026-09-01",
      renewalDate: "2026-09-01",
      nextPaymentDue: null,
      paymentFrequency: "Annual",
      lastPremiumPaid: null,
      coverageLimit: null,
      notes: null,
    },
  ],
  goals: [],
  annualPlan: [],
  checks: [],
  kpis: {
    confirmedLiquidity: 1_000,
    billsNext30Days: 100,
    totalDebt: 0,
    budgetRemaining: null,
    investments: 0,
    safeDiscretionaryCapacity: 750,
  },
  refreshedAt: now.toISOString(),
  sectionErrors: {},
} satisfies CommandCenterSnapshot;

describe("attention engine", () => {
  it("flags overdue bills, stale cash, near renewals, and missing insurance details", () => {
    const items = buildAttention(snapshot, now);

    expect(items.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "bill-overdue",
        "balance-stale",
        "insurance-renewal",
        "insurance-missing",
      ]),
    );
    expect(items[0]?.priority).toBe("Critical");
  });
});
