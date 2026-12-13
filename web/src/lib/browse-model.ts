/**
 * Pure models for Περιήγηση (/browse and its category pages). Everything here
 * takes plain data plus `today` (Athens, ISO) and returns plain, serialisable
 * data, so the same functions run on the server and in tests. Unknown values
 * stay `null` (rendered "—"); a sum that contains an unknown says so.
 */
import type {
  Account,
  FinancialGoal,
  InsurancePolicy,
} from "@/lib/finance/types";
import { toDate, type Iso } from "@/lib/insights/dates";

export type Nullable<T> = T | null;

/* ------------------------------------------------------------------ dates */

const isoDay = (value: string | null | undefined): Iso | null => {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match ? match[1] : null;
};

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function dayGap(from: Iso, to: Iso): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

/* --------------------------------------------------------------- evidence */

export const ESTIMATE_AFTER_DAYS = 3;
export const STALE_AFTER_DAYS = 7;

export type Evidence = {
  date: Iso | null;
  /** Whole days between the evidence date and today; null without a date. */
  ageDays: number | null;
  /** Older than 3 days (or undated): shown as "εκτίμηση". */
  estimate: boolean;
  /** Older than 7 days (or undated): also shown as "παλιό". */
  stale: boolean;
};

/** Evidence date → staleness. Undated evidence is both an estimate and old. */
export function evidenceOf(date: string | null | undefined, today: Iso): Evidence {
  const day = isoDay(date);
  if (!day) return { date: null, ageDays: null, estimate: true, stale: true };
  const ageDays = Math.max(0, dayGap(day, today));
  return { date: day, ageDays, estimate: ageDays > ESTIMATE_AFTER_DAYS, stale: ageDays > STALE_AFTER_DAYS };
}

/* --------------------------------------------------------------- accounts */

export type AccountRow = {
  id: string;
  name: string;
  institution: Nullable<string>;
  type: string;
  status: string;
  /** The figure shown: calculated balance when there is one, else the confirmed one. */
  balance: Nullable<number>;
  calculated: boolean;
  reportedBalance: Nullable<number>;
  evidence: Evidence;
  includeInLiquidity: boolean;
  isCreditCard: boolean;
  /** Card debt (positive), for credit cards. */
  debt: Nullable<number>;
  availableCredit: number;
  notes: Nullable<string>;
  /** The record and fields for the existing account edit form (saveAccount). */
  edit: EditSpec;
};

export type LiquidityModel = {
  total: Nullable<number>;
  accounts: number;
  unknownBalances: number;
  /** A firm number: every liquidity account has a balance whose evidence is ≤3 days old. */
  firm: boolean;
  estimate: boolean;
  stale: boolean;
  oldestAgeDays: Nullable<number>;
};

export type EvidenceDot = { date: Iso | null; names: string[]; ageDays: Nullable<number>; estimate: boolean; stale: boolean };

export type AccountsModel = {
  rows: AccountRow[];
  liquidity: LiquidityModel;
  primaryAccount: Nullable<AccountRow>;
  savings: { found: boolean; rows: AccountRow[]; total: Nullable<number>; estimate: boolean; stale: boolean };
  dots: EvidenceDot[];
};

const SAVINGS = /αποταμ|emergency|savings|saving/i;

const isCard = (account: Account) => /credit|card|κάρτα/i.test(account.type);

export function accountRow(account: Account, today: Iso): AccountRow {
  const calculated = account.calculatedBalance !== null && account.calculatedBalance !== undefined;
  const balance = calculated ? (account.calculatedBalance as number) : account.reportedBalance;
  return {
    id: account.recordId,
    name: account.name,
    institution: account.institution,
    type: account.type,
    status: account.status,
    balance,
    calculated,
    reportedBalance: account.reportedBalance,
    evidence: evidenceOf(account.balanceAsOf, today),
    includeInLiquidity: account.includeInLiquidity,
    isCreditCard: isCard(account),
    debt: account.creditCardDebt,
    availableCredit: account.availableCredit,
    notes: account.notes,
    edit: { kind: "account", values: accountEditValues(account) },
  };
}

const sumKnown = (values: Nullable<number>[]): Nullable<number> => {
  const known = values.filter((value): value is number => value !== null && Number.isFinite(value));
  return known.length ? Math.round(known.reduce((total, value) => total + value, 0) * 100) / 100 : null;
};

export function accountsModel(accounts: Account[], today: Iso): AccountsModel {
  const rows = accounts.map((account) => accountRow(account, today));
  const liquid = rows.filter((row) => row.includeInLiquidity && !row.isCreditCard);
  const unknownBalances = liquid.filter((row) => row.balance === null).length;
  const total = sumKnown(liquid.map((row) => row.balance));
  const ages = liquid.map((row) => row.evidence.ageDays).filter((age): age is number => age !== null);
  const firm = liquid.length > 0 && unknownBalances === 0 && liquid.every((row) => !row.evidence.estimate);
  const liquidity: LiquidityModel = {
    total,
    accounts: liquid.length,
    unknownBalances,
    firm,
    estimate: !firm,
    stale: liquid.some((row) => row.evidence.stale),
    oldestAgeDays: liquid.some((row) => row.evidence.ageDays === null) ? null : ages.length ? Math.max(...ages) : null,
  };

  const primaryAccount = liquid[0] ?? null;

  const savingsRows = rows.filter((row) => !row.isCreditCard && SAVINGS.test(`${row.type} ${row.name}`));
  const savings = {
    found: savingsRows.length > 0,
    rows: savingsRows,
    total: savingsRows.some((row) => row.balance === null) ? null : sumKnown(savingsRows.map((row) => row.balance)),
    estimate: savingsRows.some((row) => row.evidence.estimate),
    stale: savingsRows.some((row) => row.evidence.stale),
  };

  const byDate = new Map<string, EvidenceDot>();
  for (const row of rows.filter((r) => !r.isCreditCard)) {
    const key = row.evidence.date ?? "";
    const dot = byDate.get(key) ?? { date: row.evidence.date, names: [], ageDays: row.evidence.ageDays, estimate: row.evidence.estimate, stale: row.evidence.stale };
    dot.names.push(row.name);
    byDate.set(key, dot);
  }
  const dots = [...byDate.values()].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  return { rows, liquidity, primaryAccount, savings, dots };
}

/* ------------------------------------------------------------------- debt */

export type DebtInput = { id: string; name: string; currentBalance: Nullable<number>; monthlyPayment: Nullable<number> };

export type DebtModel = {
  rows: DebtInput[];
  /** Sum of the known balances; null when none is known. */
  total: Nullable<number>;
  unknownBalances: number;
  /** Sum of the recorded instalments; null when none is recorded. */
  monthly: Nullable<number>;
  unknownMonthly: number;
};

export function debtLabel(name: string): string { return name; }

export function debtModel(input: DebtInput[]): DebtModel {
  const rows = input.map((row) => ({ ...row, name: debtLabel(row.name) }));
  return {
    rows,
    total: sumKnown(rows.map((row) => row.currentBalance)),
    unknownBalances: rows.filter((row) => row.currentBalance === null).length,
    monthly: sumKnown(rows.map((row) => row.monthlyPayment)),
    unknownMonthly: rows.filter((row) => row.monthlyPayment === null).length,
  };
}

/* -------------------------------------------------------------- insurance */

export const RENEWAL_WINDOW_DAYS = 30;

/** Payments per year for a payment-frequency label (English or Greek); null when not recognised. */
export function paymentsPerYear(frequency: string | null | undefined): Nullable<number> {
  const text = (frequency ?? "").toLowerCase();
  if (!text.trim()) return null;
  if (/semi|half|εξάμην|εξαμην/.test(text)) return 2;
  if (/annual|yearly|ετήσ|ετησ/.test(text)) return 1;
  if (/quarter|τρίμην|τριμην/.test(text)) return 4;
  if (/month|μηνια/.test(text)) return 12;
  return null;
}

export type RenewalState = "none" | "past" | "soon" | "later";

export type PolicyRow = {
  id: string;
  name: string;
  insurer: Nullable<string>;
  policyType: Nullable<string>;
  status: string;
  active: boolean;
  /** Last premium × payments per year; null when either is unknown. */
  annualPremium: Nullable<number>;
  renewalDate: Nullable<Iso>;
  daysToRenewal: Nullable<number>;
  renewal: RenewalState;
  evidence: Nullable<string>;
  policy: InsurancePolicy;
};

export type InsuranceModel = {
  rows: PolicyRow[];
  activeCount: number;
  annualTotal: Nullable<number>;
  /** Active policies whose annual premium cannot be worked out. */
  unknownPremiums: number;
  nextRenewal: Nullable<{ id: string; name: string; date: Iso; days: number; soon: boolean }>;
  soonCount: number;
};

export function policyRow(policy: InsurancePolicy, today: Iso): PolicyRow {
  const multiplier = paymentsPerYear(policy.paymentFrequency);
  const annualPremium = policy.lastPremiumPaid !== null && multiplier !== null ? Math.round(policy.lastPremiumPaid * multiplier * 100) / 100 : null;
  const renewalDate = isoDay(policy.renewalDate ?? policy.coverageEnd);
  const daysToRenewal = renewalDate ? dayGap(today, renewalDate) : null;
  const renewal: RenewalState =
    daysToRenewal === null ? "none" : daysToRenewal < 0 ? "past" : daysToRenewal <= RENEWAL_WINDOW_DAYS ? "soon" : "later";
  return {
    id: policy.recordId,
    name: policy.name,
    insurer: policy.insurer,
    policyType: policy.policyType,
    status: policy.status,
    active: policy.status.toLowerCase() === "active",
    annualPremium,
    renewalDate,
    daysToRenewal,
    renewal,
    evidence: policy.evidenceStatus,
    policy,
  };
}

export function insuranceModel(policies: InsurancePolicy[], today: Iso): InsuranceModel {
  const rows = policies.map((policy) => policyRow(policy, today));
  const active = rows.filter((row) => row.active);
  const upcoming = active
    .filter((row) => row.renewalDate !== null && row.daysToRenewal !== null && row.daysToRenewal >= 0)
    .sort((a, b) => (a.renewalDate as string).localeCompare(b.renewalDate as string));
  const next = upcoming[0];
  return {
    rows,
    activeCount: active.length,
    annualTotal: sumKnown(active.map((row) => row.annualPremium)),
    unknownPremiums: active.filter((row) => row.annualPremium === null).length,
    nextRenewal: next
      ? { id: next.id, name: next.name, date: next.renewalDate as Iso, days: next.daysToRenewal as number, soon: next.renewal === "soon" }
      : null,
    soonCount: active.filter((row) => row.renewal === "soon").length,
  };
}

/* ------------------------------------------------------------------ goals */

export type GoalRow = {
  id: string;
  name: string;
  type: Nullable<string>;
  status: string;
  targetAmount: Nullable<number>;
  targetDate: Nullable<Iso>;
  monthlyFunding: Nullable<number>;
  goal: FinancialGoal;
};

export function goalRows(goals: FinancialGoal[]): GoalRow[] {
  return goals.map((goal) => ({
    id: goal.recordId,
    name: goal.name,
    type: goal.type,
    status: goal.status,
    targetAmount: goal.targetAmount,
    targetDate: isoDay(goal.targetDate),
    monthlyFunding: goal.monthlyFunding,
    goal,
  }));
}

/* ------------------------------------------------------------- edit specs */

export type EditKind = "account" | "bill" | "obligation" | "insurance" | "goal";
export type EditValues = Record<string, string | number | boolean | null | undefined>;
export type EditSpec = { kind: EditKind; values: EditValues };

/** The fields the insurance edit form takes (as the old policy grid passed them). */
export function insuranceEditValues(record: InsurancePolicy): EditValues {
  return {
    recordId: record.recordId, name: record.name, insurer: record.insurer, policyType: record.policyType,
    status: record.status, evidenceStatus: record.evidenceStatus, insuredSubject: record.insuredSubject,
    coverageStart: record.coverageStart, coverageEnd: record.coverageEnd, renewalDate: record.renewalDate,
    nextPaymentDue: record.nextPaymentDue, paymentFrequency: record.paymentFrequency,
    lastPremiumPaid: record.lastPremiumPaid, notes: record.notes,
  };
}

/** The fields the goal edit form takes (as the old goals grid passed them). */
export function goalEditValues(record: FinancialGoal): EditValues {
  return {
    recordId: record.recordId, name: record.name, type: record.type, status: record.status,
    priority: record.priority, targetAmount: record.targetAmount, targetDate: record.targetDate,
    monthlyFunding: record.monthlyFunding, fundingLocation: record.fundingLocation,
    fundingRule: record.fundingRule, activationGate: record.activationGate, notes: record.notes,
  };
}

/** The fields the account edit form takes (as the old attention centre passed them). */
export function accountEditValues(account: Account): EditValues {
  return {
    recordId: account.recordId, name: account.name, status: account.status,
    reportedBalance: account.reportedBalance, balanceAsOf: account.balanceAsOf,
    includeInLiquidity: account.includeInLiquidity, notes: account.notes,
  };
}

/* ------------------------------------------------------------ index page */

export const BROWSE_CATEGORIES = [
  { id: "accounts", href: "/browse/accounts", title: "Money & accounts" },
  { id: "debt", href: "/browse/debt", title: "Loans & cards" },
  { id: "insurance", href: "/browse/insurance", title: "Insurance" },
  { id: "goals", href: "/browse/goals", title: "Goals · Level 2" },
  { id: "investments", href: "/browse/investments", title: "Investments" },
  { id: "nutrition", href: "/browse/nutrition", title: "Nutrition" },
  { id: "leases", href: "/browse/leases", title: "Property & leases" },
  { id: "documents", href: "/browse/documents", title: "Documents & statements" },
] as const;

export type BrowseCategoryId = (typeof BROWSE_CATEGORIES)[number]["id"];

/** `lead` is the grey line under the title; `value` the one-line live figure on the right ("—" when unknown). */
export type CategorySummary = { lead: string; value: string };
