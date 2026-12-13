import { profile } from "@/lib/profile";
import type { DailyLine, DailyPicture } from "@/lib/active-register/daily-budget";
import { paydayOfMonth } from "@/lib/payroll-calendar";
import type { AnnualCharge, AnnualIncomeEvent, AnnualOutlook, AnnualPeriod } from "@/lib/finance/year-outlook";
import type { Account, FinanceTables, Transaction } from "@/lib/finance/types";
import type { ReadableTableName, SheetRecord } from "@/lib/sheets/contracts";
import { dateFormat } from "@/lib/locale";

export function emptyFinanceTables(): FinanceTables {
  return {
    accounts: [],
    transactions: [],
    bills: [],
    obligations: [],
    investments: [],
    budgets: [],
    insurancePolicies: [],
    propertyLeases: [],
    goals: [],
    annualPlan: [],
    checks: [],
  };
}

export function demoFinanceTables(): FinanceTables {
  const tables = emptyFinanceTables();
  tables.bills = [
    {
      recordId: "demo-priority-bill",
      rowNumber: 2,
      name: "Electricity",
      provider: "Demo Power",
      dueDate: "2026-08-16",
      amount: 75,
      currency: profile.currency,
      status: "Upcoming",
      paymentType: "Direct debit",
      frequency: "Monthly",
      priority: "High priority",
      essentiality: "Essential",
      evidenceStatus: "Confirmed",
      paymentAccount: "Main Current Account",
      category: "Utilities",
      notes: "Demo-only browser fixture",
    },
    {
      recordId: "demo-paid-bill",
      rowNumber: 3,
      name: "Home insurance",
      provider: "Demo Insurer",
      dueDate: "2026-08-08",
      amount: 140,
      currency: profile.currency,
      status: "Paid",
      paymentType: "Card",
      frequency: "Annual",
      priority: "Medium priority",
      essentiality: "Essential",
      evidenceStatus: "Confirmed",
      paymentAccount: "Main Current Account",
      category: "Insurance",
      notes: "Demo-only browser fixture",
    },
    {
      recordId: "demo-cancelled-bill",
      rowNumber: 4,
      name: "Cancelled subscription",
      provider: "Demo Provider",
      dueDate: "2026-08-25",
      amount: 12,
      currency: profile.currency,
      status: "Cancelled",
      paymentType: "Card",
      frequency: "Monthly",
      priority: "Low priority",
      essentiality: "Optional",
      evidenceStatus: "Confirmed",
      paymentAccount: "Main Current Account",
      category: "Subscriptions",
      notes: "Demo-only browser fixture",
    },
  ];
  tables.insurancePolicies = [
    {
      recordId: "demo-home-policy",
      rowNumber: 2,
      name: "Home protection",
      insurer: "Demo Insurer",
      policyType: "Home",
      policyReference: "DEMO-001",
      status: "Active",
      paymentStatus: "Confirmed",
      evidenceStatus: "Confirmed",
      insuredSubject: "Primary residence",
      coverageStart: "2026-01-01",
      coverageEnd: "2026-12-31",
      renewalDate: "2026-12-01",
      nextPaymentDue: "2026-12-01",
      lastPaymentDate: "2026-06-01",
      lastVerified: "2026-08-13",
      paymentFrequency: "Annual",
      lastPremiumPaid: 140,
      coverageLimit: 150000,
      mainCoverage: "Building and contents",
      keyExclusions: null,
      deductibles: null,
      claimContact: "Demo claims line",
      sourceFolder: null,
      sourceEvidence: "Demo policy PDF",
      notes: "Demo-only browser fixture",
    },
  ];
  tables.propertyLeases = [
    {
      recordId: "lease-demo",
      rowNumber: 2,
      property: "Demo property",
      propertyType: "Apartment",
      areaSqm: 90,
      useStatus: "Μισθωμένο",
      leaseStatus: "Ενεργή",
      tenant: "Demo tenant",
      monthlyRent: 400,
      leaseStart: "2025-11-01",
      leaseEnd: "2027-12-31",
      annualRent: 4800,
      incomeStatus: "Included",
      incomeBeneficiary: profile.ownerKey,
      atak: "DEMO",
      evidence: "Demo lease",
      actionRisk: null,
      notionSource: "Demo",
    },
  ];
  tables.goals = [
    {
      recordId: "demo-emergency-reserve",
      rowNumber: 2,
      name: "Emergency reserve",
      type: "Reserve",
      status: "Active",
      priority: "High",
      targetAmount: 12000,
      targetDate: "2027-06-30",
      monthlyFunding: 500,
      fundingLocation: "Main Current Account",
      fundingRule: "Fund after essentials",
      activationGate: "Maintain protected liquidity",
      lastVerified: "2026-08-13",
      notes: "Demo-only browser fixture",
    },
  ];
  tables.budgets = [
    {
      recordId: "demo-budget-groceries",
      rowNumber: 2,
      period: "Aug 2026 — Groceries",
      periodStart: "2026-08-01",
      category: "Groceries",
      parentGroup: "Essentials",
      plannedAmount: 450,
      actual: 286.4,
      projectedRemaining: 163.6,
      state: "Active",
      essentiality: "Essential",
      notes: "Demo-only browser fixture",
    },
    {
      recordId: "demo-budget-dining",
      rowNumber: 3,
      period: "Aug 2026 — Dining Out",
      periodStart: "2026-08-01",
      category: "Dining Out",
      parentGroup: "Lifestyle",
      plannedAmount: 120,
      actual: 64.2,
      projectedRemaining: 55.8,
      state: "Active",
      essentiality: "Optional",
      notes: "Demo-only browser fixture",
    },
  ];
  tables.obligations = [
    { recordId: "demo-obl-card", rowNumber: 2, name: "Harbor Bank card", creditor: "Harbor Bank", type: "Credit card", status: "Active", priority: "Medium", currentBalance: 310.2, knownPayment: 35, nextDueDate: addDaysIso(athensDate(), 12), strategy: "Pay minimum, clear in 5 months", lastVerified: athensDate(), notes: "Synthetic demo obligation" },
    { recordId: "demo-obl-loan", rowNumber: 3, name: "Harbor Bank housing loan", creditor: "Harbor Bank", type: "Loan", status: "Active", priority: "High", currentBalance: 48250, knownPayment: 620, nextDueDate: addDaysIso(athensDate(), 20), strategy: "Scheduled instalments", lastVerified: athensDate(), notes: "Synthetic demo obligation" },
  ];
  tables.accounts = demoAccounts(new Date());
  tables.transactions = demoTransactions(new Date());
  tables.annualPlan = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 8 + index, 1));
    return {
      month: date.toISOString().slice(0, 7),
      income: 3115,
      commitments: 3031.54,
      baseSurplus: 83.46,
    };
  });
  return tables;
}

export function demoRepositorySeed(): Partial<Record<ReadableTableName, SheetRecord[]>> {
  const tables = demoFinanceTables();
  return {
    Accounts: tables.accounts.map((account) => ({
      "Record ID": account.recordId,
      "Source Row ID": account.rowNumber,
      Account: account.name,
      Institution: account.institution,
      Type: account.type,
      Status: account.status,
      "Reported Balance": account.reportedBalance,
      "Balance As Of": account.balanceAsOf,
      "Include in Liquidity": account.includeInLiquidity,
      "Liquidity Missing": account.liquidityMissing,
      "Credit Card Debt": account.creditCardDebt,
      "Available Credit": account.availableCredit,
      Notes: account.notes,
    })),
    Transactions: tables.transactions.map((tx) => ({
      "Record ID": tx.recordId,
      "Source Row ID": tx.rowNumber,
      "Effective Date": tx.effectiveDate,
      Transaction: tx.name,
      Type: tx.type,
      Status: tx.status,
      Amount: tx.amount,
      Currency: tx.currency,
      Account: tx.account,
      "Destination Account": tx.destinationAccount,
      Category: tx.category,
      Counterparty: tx.counterparty,
      Notes: tx.notes,
    })),
    Obligations: tables.obligations.map((o) => ({
      "Record ID": o.recordId, "Source Row ID": o.rowNumber, Obligation: o.name, Creditor: o.creditor,
      Type: o.type, Status: o.status, Priority: o.priority, "Current Balance": o.currentBalance,
      "Known Payment": o.knownPayment, "Next Due Date": o.nextDueDate, Strategy: o.strategy,
      "Last Verified": o.lastVerified, Notes: o.notes,
    })),
    Bills: [...tables.bills.map((bill) => ({
      "Record ID": bill.recordId,
      "Source Row ID": bill.rowNumber,
      Bill: bill.name,
      Provider: bill.provider,
      "Due Date": bill.dueDate,
      Amount: bill.amount,
      Currency: bill.currency,
      Status: bill.status,
      "Payment Type": bill.paymentType,
      Frequency: bill.frequency,
      Priority: bill.priority,
      Essentiality: bill.essentiality,
      "Evidence Status": bill.evidenceStatus,
      "Payment Account": bill.paymentAccount,
      Category: bill.category,
      Notes: bill.notes,
    })), ...demoScheduleBills()],
    "Insurance Policies": tables.insurancePolicies.map((policy) => ({
      "Record ID": policy.recordId,
      "Source Row ID": policy.rowNumber,
      Policy: policy.name,
      Insurer: policy.insurer,
      "Policy Type": policy.policyType,
      "Policy Reference": policy.policyReference,
      Status: policy.status,
      "Payment Status": policy.paymentStatus,
      "Evidence Status": policy.evidenceStatus,
      "Insured Subject": policy.insuredSubject,
      "Coverage Start": policy.coverageStart,
      "Coverage End": policy.coverageEnd,
      "Renewal Date": policy.renewalDate,
      "Next Payment Due": policy.nextPaymentDue,
      "Last Payment Date": policy.lastPaymentDate,
      "Last Verified": policy.lastVerified,
      "Payment Frequency": policy.paymentFrequency,
      "Last Premium Paid": policy.lastPremiumPaid,
      "Coverage Limit": policy.coverageLimit,
      "Main Coverage": policy.mainCoverage,
      "Key Exclusions": policy.keyExclusions,
      Deductibles: policy.deductibles,
      "Claim Contact": policy.claimContact,
      "Source Folder": policy.sourceFolder,
      "Source Evidence": policy.sourceEvidence,
      Notes: policy.notes,
    })),
    "Properties & Leases": (tables.propertyLeases ?? []).map((lease) => ({
      Property: lease.property,
      Type: lease.propertyType,
      "Area sqm": lease.areaSqm,
      "Use Status": lease.useStatus,
      "Lease Status": lease.leaseStatus,
      Tenant: lease.tenant,
      "Monthly Rent": lease.monthlyRent,
      "Lease Start": lease.leaseStart,
      "Lease End": lease.leaseEnd,
      "Annual Rent": lease.annualRent,
      "Income Status": lease.incomeStatus,
      "Income Beneficiary": lease.incomeBeneficiary,
      "ATΑΚ": lease.atak,
      Evidence: lease.evidence,
      "Action / Risk": lease.actionRisk,
      "Notion Source": lease.notionSource,
    })),
    "Financial Goals": tables.goals.map((goal) => ({
      "Record ID": goal.recordId,
      "Source Row ID": goal.rowNumber,
      Goal: goal.name,
      Type: goal.type,
      Status: goal.status,
      Priority: goal.priority,
      "Target Amount": goal.targetAmount,
      "Target Date": goal.targetDate,
      "Monthly Funding": goal.monthlyFunding,
      "Funding Location": goal.fundingLocation,
      "Funding Rule": goal.fundingRule,
      "Activation Gate": goal.activationGate,
      Notes: goal.notes,
    })),
  };
}

/* -------------------------------------------------------------------------
 * Fully synthetic demo data. Every merchant, creditor and amount below is
 * invented; nothing here is derived from a real sheet. Dates are generated
 * relative to the current Athens date so charts always have recent data.
 * ----------------------------------------------------------------------- */

type Cell = string | number | null | undefined;
export type DemoCycle = { id: string; label: string; start: string; end: string; pay: string };

/** Today's date in Europe/Athens as YYYY-MM-DD. */
export function athensDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: profile.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Small deterministic PRNG (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_ACCOUNTS = {
  current: "Demo Current",
  savings: "Demo Savings",
  card: "Demo Card",
  referenceWallet: "Reference wallet",
} as const;

export function demoAccounts(now: Date = new Date()): Account[] {
  const asOf = athensDate(now);
  const base = { institution: "Demo Bank", status: "Active", balanceAsOf: asOf, liquidityMissing: false, notes: "Synthetic demo account" };
  return [
    { ...base, recordId: "demo-acc-current", rowNumber: 2, name: DEMO_ACCOUNTS.current, type: "Checking", reportedBalance: 1840.55, includeInLiquidity: true, creditCardDebt: null, availableCredit: 0 },
    { ...base, recordId: "demo-acc-savings", rowNumber: 3, name: DEMO_ACCOUNTS.savings, type: "Savings", reportedBalance: 2450, includeInLiquidity: true, creditCardDebt: null, availableCredit: 0 },
    { ...base, recordId: "demo-acc-referenceWallet", rowNumber: 5, name: DEMO_ACCOUNTS.referenceWallet, type: "Statistical", reportedBalance: null, includeInLiquidity: false, creditCardDebt: null, availableCredit: 0, notes: "Synthetic: reference wallet is funded from an account that is not tracked; information only." },
    { ...base, recordId: "demo-acc-card", rowNumber: 4, name: DEMO_ACCOUNTS.card, type: "Credit Card", reportedBalance: -310.2, includeInLiquidity: false, creditCardDebt: 310.2, availableCredit: 1689.8 },
  ];
}

type DemoTxRow = {
  id: string; date: string; name: string; type: string; status: string;
  amount: number; account: string; destination: string | null;
  category: string | null; scope: string;
};

const CATEGORIES = [
  { category: "Groceries", merchants: ["Example Fresh Market", "Olive Grove Grocer", "Corner Basket"], min: 9, max: 62, perWeek: 2.4 },
  { category: "Dining Out", merchants: ["Nimbus Cafe", "Example Lunch Counter", "Blue Door Bistro"], min: 6, max: 38, perWeek: 1.5 },
  { category: "Transportation — Fuel", merchants: ["Orbit Fuel"], min: 25, max: 55, perWeek: 0.6 },
  { category: "Health", merchants: ["Fern Pharmacy"], min: 7, max: 45, perWeek: 0.3 },
  { category: "Shopping", merchants: ["Pixel Outlet", "Paper & Pine Books"], min: 12, max: 90, perWeek: 0.5 },
  { category: "Leisure", merchants: ["Lantern Cinema", "Summit Climbing Gym"], min: 8, max: 28, perWeek: 0.4 },
] as const;

const MONTHLY = [
  { day: 3, name: "Streamly subscription", category: "Subscriptions", amount: 15 },
  { day: 6, name: "Lumen Power bill", category: "Utilities — Electricity", amount: 75 },
  { day: 12, name: "Nimbus Mobile plan", category: "Utilities — Mobile", amount: 25 },
  { day: 15, name: "Harbor Bank housing loan", category: "Housing", amount: 780 },
] as const;

/** ~120 days of synthetic transactions ending today (Athens). Deterministic per date. */
function demoTxRows(now: Date): DemoTxRow[] {
  const today = athensDate(now);
  const start = addDaysIso(today, -119);
  const rand = seededRandom(Number(start.replaceAll("-", "")));
  const rows: DemoTxRow[] = [];
  const push = (date: string, row: Omit<DemoTxRow, "id" | "date" | "scope"> & { scope?: string }) =>
    rows.push({ scope: profile.ownerKey, ...row, id: `demo-tx-${String(rows.length + 1).padStart(3, "0")}`, date });

  for (let offset = 0; offset < 120; offset += 1) {
    const date = addDaysIso(start, offset);
    const day = Number(date.slice(8, 10));
    for (const spec of CATEGORIES) {
      if (rand() < spec.perWeek / 7) {
        const merchant = spec.merchants[Math.floor(rand() * spec.merchants.length)];
        push(date, {
          name: merchant, type: "Expense", status: "Confirmed",
          amount: round2(spec.min + rand() * (spec.max - spec.min)),
          account: rand() < 0.35 ? DEMO_ACCOUNTS.card : DEMO_ACCOUNTS.current,
          destination: null, category: spec.category,
        });
      }
    }
    for (const monthly of MONTHLY) {
      if (day === monthly.day) {
        push(date, {
          name: monthly.name, type: "Expense", status: "Confirmed", amount: monthly.amount,
          account: DEMO_ACCOUNTS.current, destination: null, category: monthly.category,
        });
      }
    }
    if (day === 25) {
      push(date, {
        name: "Synthetic Payroll Ltd — salary", type: "Income", status: "Confirmed", amount: 2800,
        account: DEMO_ACCOUNTS.current, destination: null, category: "Salary",
      });
    }
    if (day === 28) {
      push(date, {
        name: "Move to savings", type: "Transfer", status: "Confirmed", amount: 250,
        account: DEMO_ACCOUNTS.current, destination: DEMO_ACCOUNTS.savings, category: null,
      });
    }
  }
  // Refunds on fixed offsets so there are always a few.
  for (const [offset, name, amount] of [[-95, "Pixel Outlet refund", 34.5], [-52, "Example Fresh Market refund", 8.2], [-14, "Paper & Pine Books refund", 19.9]] as const) {
    push(addDaysIso(today, offset), {
      name, type: "Reimbursement", status: "Confirmed", amount,
      account: DEMO_ACCOUNTS.current, destination: null, category: "Refund",
    });
  }
  // A non-confirmed row and a row belonging to another scope.
  push(addDaysIso(today, -1), {
    name: "Lantern Cinema (pending)", type: "Expense", status: "Pending", amount: 14,
    account: DEMO_ACCOUNTS.card, destination: null, category: "Leisure",
  });
  push(addDaysIso(today, -3), {
    name: "Shared flat deposit", type: "Expense", status: "Confirmed", amount: 150,
    account: DEMO_ACCOUNTS.current, destination: null, category: "Housing", scope: "Partner",
  });
  // Reference payments (information only), including rows scoped to a different owner for testing.
  const referenceWallet: [number, string, string, number, string?][] = [
    [-2, "Wallet — Demo Delivery", "Wallet — Delivery", 18.4, "external-reference"],
    [-6, "Wallet — Demo Stream", "Wallet — Subscriptions", 9.99],
    [-33, "Wallet — Demo Delivery", "Wallet — Delivery", 22.1, "external-reference"],
    [-40, "Wallet — Demo Hosting", "Wallet — Digital Services", 12.3],
    [-64, "Wallet — Demo Game Store", "Wallet — Gaming", 14.99],
    [-70, "Wallet — Demo Course", "Wallet — Subscriptions", 49],
  ];
  for (const [offset, name, category, amount, scope] of referenceWallet) {
    push(addDaysIso(today, offset), { name, type: "Expense", status: "Confirmed", amount, account: DEMO_ACCOUNTS.referenceWallet, destination: null, category, ...(scope ? { scope } : {}) });
  }
  push(addDaysIso(today, -70), {
    name: "Wallet — Demo Course refund", type: "Refund", status: "Confirmed", amount: 49,
    account: DEMO_ACCOUNTS.referenceWallet, destination: null, category: "Wallet — Subscriptions",
  });
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/** Transactions as the app's typed records (scope profile.ownerKey only, like the live read). */
export function demoTransactions(now: Date = new Date()): Transaction[] {
  return demoTxRows(now)
    .filter((row) => row.scope === profile.ownerKey)
    .map((row, index) => ({
      recordId: row.id, rowNumber: index + 2, effectiveDate: row.date, name: row.name,
      type: row.type, status: row.status, amount: row.amount, currency: profile.currency,
      account: row.account, destinationAccount: row.destination, category: row.category,
      counterparty: row.name, notes: "Synthetic demo transaction",
    }));
}

/** Transactions in raw sheet layout (data rows, columns A..J; J is the scope). */
export function demoTransactionRows(now: Date = new Date()): Cell[][] {
  return demoTxRows(now).map((row) => [
    row.id, row.date, row.name, row.type, row.status, row.amount,
    row.account, row.destination, row.category, row.scope,
  ]);
}

/** The cycle after `cycle` (ids are the month in which the 25th→24th cycle ends). */
export function demoNextCycle(cycle: DemoCycle): DemoCycle {
  const start = addDaysIso(cycle.end, 1);
  const [y, m] = cycle.id.split("-").map(Number);
  const id = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { id, label: "", start, end: `${id}-24`, pay: start };
}

type DemoLineSpec = {
  id: string; type: DailyLine["type"]; name: string; amount: number; offset: number;
  paid?: boolean; received?: boolean;
};

/**
 * This cycle's plan: the same lines feed the synthetic Today picture and the
 * synthetic Budget rows, so the next-cycle projection (planCycleSeed over the
 * Budget rows) repeats exactly the recurring lines the home screen shows.
 */
const DEMO_CYCLE_LINES: DemoLineSpec[] = [
  { id: "salary", type: "INCOME", name: "Synthetic Payroll Ltd — salary", amount: 2800, offset: 0, received: true },
  { id: "rent", type: "INCOME", name: "Synthetic household reimbursement", amount: 250, offset: 1, received: true },
  { id: "side-payout", type: "INCOME", name: "Side project payout", amount: 300, offset: 12 },
  { id: "mortgage", type: "HARD", name: "Harbor Bank mortgage", amount: 780, offset: 14, paid: true },
  { id: "arrangement-a", type: "HARD", name: "Social insurance arrangement A", amount: 165, offset: 7, paid: true },
  { id: "arrangement-b", type: "HARD", name: "Social insurance arrangement B", amount: 45, offset: 8, paid: true },
  { id: "tax", type: "HARD", name: "Tax office instalment", amount: 110, offset: 10, paid: true },
  { id: "family", type: "HARD", name: "Family contribution", amount: 200, offset: 3, paid: true },
  { id: "instalment", type: "HARD", name: "Appliance instalment 1/2", amount: 70, offset: 16 },
  { id: "home-insurance", type: "HARD", name: "Aegis Home Insurance instalment", amount: 95, offset: 20 },
  { id: "power", type: "BILLS", name: "Lumen Power bill", amount: 75, offset: 11 },
  { id: "mobile", type: "BILLS", name: "Nimbus Mobile plan", amount: 25, offset: 5, paid: true },
  { id: "water", type: "BILLS", name: "City Water co-op", amount: 38, offset: 18 },
  { id: "stream", type: "BILLS", name: "Streamly subscription", amount: 15, offset: 3, paid: true },
  { id: "bike-repair", type: "EXCEPTIONAL", name: "Orbit Cycles repair", amount: 140, offset: 15 },
  { id: "metro", type: "TRANSPORT", name: "Metro monthly pass", amount: 30, offset: 1, paid: true },
  { id: "fuel", type: "TRANSPORT", name: "Orbit Fuel budget", amount: 80, offset: 8 },
  { id: "tolls", type: "TRANSPORT", name: "Motorway tolls", amount: 25, offset: 6 },
];

const clampTo = (cycle: DemoCycle, offset: number) => {
  const date = addDaysIso(cycle.start, offset);
  return date > cycle.end ? cycle.end : date;
};

/**
 * Budget rows ('Budget'!A5:K, header removed) in raw sheet layout:
 * record_id | cycle | tier | item | planned_eur | due_date | status | source | owner | notes | schedule_id.
 * Reproduces the live situation: this cycle holds the full plan (income and
 * recurring lines); the next cycle holds only two hand-entered rows, each
 * linked to a Schedule row.
 */
export function demoBudgetRecords(cycle: DemoCycle): Cell[][] {
  const key = cycle.id.replace("-", "");
  const current: Cell[][] = DEMO_CYCLE_LINES.map((l) => [
    `${key}-${l.id}`, cycle.id, l.type, l.name, l.amount, clampTo(cycle, l.offset),
    l.type === "INCOME" ? (l.received ? "Received" : "Planned") : l.paid ? "Paid" : "Active planned",
    "Manual plan", "Demo", "Synthetic demo line", "",
  ]);
  const next = demoNextCycle(cycle);
  const nextKey = next.id.replace("-", "");
  return [
    ...current,
    [`${nextKey}-road-tax`, next.id, "HARD", "Road tax (synthetic)", 180, next.end, "Active planned", "Manual entry", "Demo", "Entered in advance", "sch-road-tax"],
    [`${nextKey}-home-insurance`, next.id, "HARD", "Aegis Home Insurance instalment", 95, addDaysIso(next.start, 20), "Active planned", "Manual entry", "Demo", "Entered in advance", "sch-insurance-next"],
  ];
}

/** 'Insurance'!A1:K with a header row: A id, B policy, J next payment due, K premium. */
export function demoInsuranceMatrix(cycle: DemoCycle): Cell[][] {
  const next = demoNextCycle(cycle);
  const policy = (id: string, name: string, due: string, premium: number | string): Cell[] => {
    const cells: Cell[] = new Array(11).fill("");
    cells[0] = id; cells[1] = name; cells[9] = due; cells[10] = premium;
    return cells;
  };
  return [
    ["Record ID", "Policy"],
    policy("pol-moto", "Orbit Moto cover", addDaysIso(next.start, 4), 45.3),
    policy("pol-home", "Aegis Home", addDaysIso(next.start, 20), 95),
    // premium not recorded yet: the projection shows it with an unknown amount
    policy("pol-auto", "Orbit Auto cover", addDaysIso(next.start, 10), ""),
  ];
}

/**
 * Schedule rows in raw sheet layout (data rows). Columns used by the app:
 * 0 id, 1 name, 2 due, 3 amount, 4 status, 11 obligation id, 12 category,
 * 13 owner, 22 countable, 23 required, 24 identity status.
 * Like the live tab it holds hand-written occurrences only (not the recurring
 * monthly lines of the next cycle) and income forecasts stored as `bills`.
 */
export function demoScheduleRows(cycle: DemoCycle): Cell[][] {
  const within = (offset: number) => clampTo(cycle, offset);
  const nextStart = addDaysIso(cycle.end, 1);
  const next = demoNextCycle(cycle);
  const row = (
    id: string, name: string, due: string | null, amount: number | null, status: string,
    category: string, owner = "self", obligationId = "",
  ): Cell[] => {
    const cells: Cell[] = new Array(25).fill("");
    cells[0] = id; cells[1] = name; cells[2] = due ?? ""; cells[3] = amount ?? "";
    cells[4] = status; cells[11] = obligationId; cells[12] = category; cells[13] = owner;
    cells[22] = owner === "external-reference" || category === "card_minimum" ? 0 : 1; cells[23] = cells[22]; cells[24] = "verified";
    return cells;
  };
  return [
    // this cycle
    row("sch-power-now", "Lumen Power bill", within(11), 75, "open", "utility"),
    row("sch-mobile-now", "Nimbus Mobile plan", within(5), 25, "paid", "utility"),
    row("sch-water-now", "City Water co-op", within(18), 38, "open", "utility"),
    row("sch-insurance-now", "Aegis Home Insurance instalment", within(20), 95, "open", "insurance_installment"),
    row("sch-loan-now", "Harbor Bank mortgage", within(14), 780, "paid", "loan"),
    row("sch-instalment-now", "Appliance instalment 1/2", within(16), 70, "open", "loan_installment"),
    // income forecasts, stored as "bills" like the live tab (never obligations)
    row(`forecast-salary-${cycle.start}`, "Synthetic Payroll Ltd — μισθοδοσία", cycle.start, 2800, "paid", "bills"),
    row(`forecast-rent-${addDaysIso(cycle.start, 1)}`, "Synthetic household reimbursement", addDaysIso(cycle.start, 1), 250, "paid", "bills"),
    // card minimum (kept out of the monthly picture)
    row("sch-card-min", "Harbor Bank card minimum", within(14), 35, "open", "card_minimum", "self", "obl-card"),
    // disputed
    row("sch-gym-disputed", "Summit Gym annual fee", within(7), 120, "disputed", "membership"),
    // owner external-reference (reference only)
    row("sch-external-reference", "Other household expense (reference only)", within(10), 400, "open", "loan", "external-reference"),
    // no date
    row("sch-no-date", "Quarterly accountant invoice", null, 180, "open", "services"),
    // next cycle: hand-written occurrences only
    row("sch-power-next", "Lumen Power bill", addDaysIso(nextStart, 11), 80, "open", "utility"),
    row("sch-loan-next", "Harbor Bank mortgage", addDaysIso(nextStart, 14), 780, "open", "loan"),
    row("sch-insurance-next", "Aegis Home Insurance instalment", addDaysIso(nextStart, 20), 95, "open", "insurance_installment"),
    row("sch-instalment-next", "Appliance instalment 2/2", addDaysIso(nextStart, 16), 70, "open", "loan_installment"),
    row("sch-moto-next", "Orbit Moto cover instalment", addDaysIso(nextStart, 4), 45.3, "open", "insurance_installment"),
    row("sch-card-min-next", "Harbor Bank card minimum", addDaysIso(nextStart, 14), 35, "open", "card_minimum", "self", "obl-card"),
    row(`forecast-salary-${nextStart}`, "Synthetic Payroll Ltd — μισθοδοσία", nextStart, 2800, "open", "bills"),
    row(`forecast-rent-${addDaysIso(nextStart, 1)}`, "Synthetic household reimbursement", addDaysIso(nextStart, 1), 250, "open", "bills"),
    // planned by the Budget for the next cycle's last day; Schedule says a week later
    row("sch-road-tax", "Road tax (synthetic)", addDaysIso(next.end, 7), 180, "open", "tax_installment"),
    // previous cycle, already settled
    row("sch-stream-prev", "Streamly subscription", addDaysIso(cycle.start, -18), 15, "paid", "subscription"),
  ];
}

/** A complete synthetic Today picture for the given payroll cycle. */
export function demoDailyPicture(now: Date, cycle: DemoCycle): DailyPicture {
  const today = athensDate(now);
  const items: DailyLine[] = DEMO_CYCLE_LINES.map((l) => ({
    id: l.id, type: l.type, name: l.name, amount: l.amount, plannedAmount: l.amount, dueDate: clampTo(cycle, l.offset),
    paymentId: l.type === "INCOME" ? null : `sch-${l.id}`, paid: l.paid ?? false,
    received: l.received ?? false, source: "schedule",
  }));
  const sum = (list: DailyLine[]) => round2(list.reduce((total, item) => total + (item.amount ?? 0), 0));
  const income = sum(items.filter((i) => i.type === "INCOME"));
  const incomeReceived = sum(items.filter((i) => i.type === "INCOME" && i.received));
  const essentialItems = items.filter((i) => i.type !== "INCOME");
  const essential = sum(essentialItems);
  const payables = essentialItems.filter((i) => i.type !== "TRANSPORT" && i.type !== "OPTIONAL");
  const livingBudget = round2(income - essential);
  const livingSpent = 412.35;
  const daysLeft = Math.max(1, Math.floor((Date.parse(`${cycle.end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000) + 1);
  const livingRemaining = round2(livingBudget - livingSpent);
  const monthlyEssentials = essential;
  const target = round2(monthlyEssentials * 3);
  const saved = 2450;
  return {
    cycle: cycle.id, cycleLabel: cycle.label, start: cycle.start, end: cycle.end, payday: cycle.pay, asOf: today,
    income, incomeReceived, incomeExpected: round2(income - incomeReceived),
    essential, livingBudget, livingSpent, livingRemaining, budgetRemaining: livingRemaining,
    dailyAllowance: round2(livingRemaining / daysLeft), availableCash: 1840.55,
    obligationsToPayroll: sum(payables.filter((i) => !i.paid)),
    daysLeft,
    dueRemaining: sum(payables.filter((i) => !i.paid)), duePaid: sum(payables.filter((i) => i.paid)),
    items, refreshedAt: now.toISOString(),
    level2: {
      monthlyEssentials, target, saved, savingsAccountFound: true,
      remaining: round2(Math.max(0, target - saved)),
      percent: Math.min(100, Math.round((saved / target) * 100)),
      nextDebt: { name: "Harbor Bank card", ends: addDaysIso(today, 150), monthly: 35 },
    },
  };
}

/** A synthetic 2027 annual outlook. No real figures. */
export function demoAnnualOutlook(now: Date = new Date()): AnnualOutlook {
  const salary = 2400, receipt27 = 300, allowance = 200;
  const monthlyIncome = salary + receipt27 + allowance;
  const monthlyFixed = 2150;
  const incomeEvents: AnnualIncomeEvent[] = [
    { id: "easter-2027", name: "Spring bonus", date: "2027-04-28", amount: round2(salary * 0.5), kind: "statutory", basis: "Synthetic demo figure" },
    { id: "holiday-2027", name: "Summer allowance", date: "2027-07-15", amount: round2(salary * 0.5), kind: "statutory", basis: "Synthetic demo figure" },
    { id: "christmas-2027", name: "Winter bonus", date: "2027-12-20", amount: salary, kind: "statutory", basis: "Synthetic demo figure" },
    { id: "bonus-june-2027", name: "Performance bonus · estimate", date: "2027-06-15", amount: 1500, kind: "performance", basis: "Synthetic estimate, not guaranteed" },
  ];
  const knownCharges: AnnualCharge[] = [
    { name: "Aegis Home Insurance", amount: 280, date: "2027-02-10", recordId: "demo-ins-1", basis: "Synthetic recorded date" },
    { name: "Aegis Home Insurance", amount: 280, date: "2027-08-10", recordId: "demo-ins-1", basis: "Synthetic estimate (half-year)" },
    { name: "Orbit Auto cover", amount: 410, date: "2027-05-05", recordId: "demo-ins-2", basis: "Synthetic estimate (annual)" },
  ];
  const cycleMonth = (d: string) => { const m = Number(d.slice(5, 7)); return Number(d.slice(8, 10)) >= 25 ? (m % 12) + 1 : m; };
  const periods: AnnualPeriod[] = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const charges = knownCharges.filter((c) => cycleMonth(c.date) === month);
    return {
      month,
      label: dateFormat( { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2027, i, 1))),
      start: paydayOfMonth(2027, i), end: addDaysIso(paydayOfMonth(2027, i + 1), -1),
      income: monthlyIncome, incomeEvents: incomeEvents.filter((e) => cycleMonth(e.date) === month),
      fixed: monthlyFixed, charges, actual: null,
      baseRoom: round2(monthlyIncome - monthlyFixed - charges.reduce((s, c) => s + c.amount, 0)),
    };
  });
  return {
    year: 2027, updatedAt: now.toISOString(), salary, receipt27, allowance,
    monthlyIncome, monthlyFixed, monthlyRoom: monthlyIncome - monthlyFixed,
    utilityEstimates: { electricity: 80, mobile: 30, landline: 25, water: 40, waterMonths: [2, 5, 8, 11] },
    propertyTaxEstimate: { annual: 400, installments: 8, startMonth: 2 },
    periods, knownCharges, incomeEvents,
    unpriced: ["Insurance premiums without a recorded amount (synthetic)", "Unplanned spending"],
    notes: ["Synthetic demo data. Not real figures.", "12 payroll cycles, 25th of the preceding month to the 24th."],
    potentialTax114: 100,
  };
}

/**
 * The demo Schedule rows (`demoScheduleRows`) as records of the fake
 * repository's Bills table, under the same Record IDs, so the Server Actions
 * in demo mode (e.g. `markBillPaid("sch-gym-disputed")` from /obligations)
 * find the row the screen shows. Mapped the way the live register maps its
 * Schedule tab onto Bills (active-register/model.ts): status open → Upcoming,
 * needs-review / disputed → Payment Pending, card minimum / loan / tax →
 * "Debt / Obligation". Only the write layer sees these; no screen reads them.
 */
export function demoScheduleBills(now: Date = new Date()): SheetRecord[] {
  const today = athensDate(now);
  const day = Number(today.slice(8, 10));
  const startMonth = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  if (day < 25) startMonth.setUTCMonth(startMonth.getUTCMonth() - 1);
  const start = `${startMonth.toISOString().slice(0, 7)}-25`;
  const endMonth = new Date(startMonth);
  endMonth.setUTCMonth(endMonth.getUTCMonth() + 1);
  const end = `${endMonth.toISOString().slice(0, 7)}-24`;
  const status: Record<string, string> = {
    paid: "Paid", cancelled: "Cancelled", open: "Upcoming", "needs-review": "Payment Pending", disputed: "Payment Pending",
  };
  return demoScheduleRows({ id: start.slice(0, 7), label: "", start, end, pay: start }).map((cells, index) => {
    const category = String(cells[12] ?? "");
    return {
      "Record ID": String(cells[0]),
      "Source Row ID": 100 + index,
      Bill: String(cells[1]),
      "Due Date": cells[2] || null,
      Amount: cells[3] === "" ? null : cells[3],
      Currency: "EUR",
      Status: status[String(cells[4])] ?? String(cells[4]),
      "Payment Type": /card_minimum|loan|tax/.test(category) ? "Debt / Obligation" : "Expense",
      "Evidence Status": null,
      "Payment Account": null,
      Category: category,
      Notes: "Synthetic demo Schedule row",
    };
  });
}
