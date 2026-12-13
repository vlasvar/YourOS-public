import { profile } from "@/lib/profile";
import type { Transaction } from "@/lib/finance/types";
import { addDays, round2, type Iso } from "./dates";

/**
 * Row shape of the artifact's `tx` loader. The app's `Transaction` maps to it
 * via `fromTransaction` (see below).
 */
export type InsightTransaction = {
  date: Iso | null;
  description: string;
  type: string;
  status: string;
  scope: string | null;
  amount: number | null;
  category: string | null;
  /** Paying account (Transactions G), when known. */
  account?: string | null;
};

/** Workbook label for the optional, information-only reference wallet. */
export const REFERENCE_WALLET_ACCOUNT = "Reference wallet";

/**
 * Mapping from the app's Transaction:
 *   effectiveDate -> date, name -> description, type -> type, status -> status,
 *   amount -> amount, category -> category.
 * `scope` does not exist on Transaction: the active-register loader only emits
 * rows whose scope column is profile.ownerKey (model.ts recordsFor), so it is set to
 * profile.ownerKey. Refunds/debt payments/transfers have other `type` values and are
 * excluded by the filter.
 */
export function fromTransaction(t: Transaction): InsightTransaction {
  return {
    date: t.effectiveDate || null, description: t.name, type: t.type, status: t.status,
    scope: profile.ownerKey, amount: Number.isFinite(t.amount) ? t.amount : null, category: t.category,
    account: t.account ?? null,
  };
}

export type DailyRow = {
  date: Iso; spent: number; count: number; maxAmount: number | null; maxWhat: string; trend7: number;
};

/** The artifact's inclusion rule for the spending picture. */
export const countsAsSpend = (r: InsightTransaction): r is InsightTransaction & { date: Iso; amount: number } =>
  r.type === "Expense" && r.status === "Confirmed" && r.scope === profile.ownerKey && r.amount != null && !!r.date &&
  (r.account ?? "").trim() !== REFERENCE_WALLET_ACCOUNT;

/** Port of the artifact's `daily` calc. `todayAthens` is an ISO day. */
export function dailySpend(transactions: InsightTransaction[], todayAthens: Iso): DailyRow[] {
  const by = new Map<Iso, { spent: number; count: number; max: InsightTransaction & { amount: number } | null }>();
  let first: Iso | null = null;
  for (const r of transactions) {
    if (!countsAsSpend(r)) continue;
    const g = by.get(r.date) ?? { spent: 0, count: 0, max: null };
    g.spent += r.amount;
    g.count += 1;
    if (!g.max || r.amount > g.max.amount) g.max = r;
    by.set(r.date, g);
    if (!first || r.date < first) first = r.date;
  }
  if (!first) return [];
  const out: DailyRow[] = [];
  for (let k = first; k <= todayAthens; k = addDays(k, 1)) {
    const g = by.get(k);
    out.push({
      date: k, spent: g ? round2(g.spent) : 0, count: g ? g.count : 0,
      maxAmount: g?.max ? g.max.amount : null,
      maxWhat: g?.max ? g.max.description.replace(/\s+[—-]\s+.*$/, "") : "",
      trend7: 0,
    });
  }
  out.forEach((r, i) => {
    const win = out.slice(Math.max(0, i - 6), i + 1);
    r.trend7 = round2(win.reduce((a, x) => a + x.spent, 0) / win.length);
  });
  return out;
}
