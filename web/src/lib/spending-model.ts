import { profile } from "@/lib/profile";
/**
 * Pure shaping for the Κινήσεις screen (plan §3.2): the raw Transactions rows
 * that `loadDailyRegister` already read -> one serialisable object.
 *
 * The daily series is built exactly as the Σύνοψη screen builds it
 * (`summaryTransactions` -> `dailySpend` -> `periodStats`), so the two screens
 * always show the same numbers. The full list keeps every row the old /finance
 * table could show (scope profile.ownerKey, every type and status, cancelled too).
 *
 * No I/O, no server-only imports: `lib/spending.ts` wires the loader and tests
 * call this directly.
 */
import { categoryTotals, groupCategory, type CategoryKey, type CategoryTotal } from "@/lib/insights/categories";
import { dailySpend, type DailyRow, type InsightTransaction } from "@/lib/insights/daily-spend";
import { addDays, isIsoDate, type Iso } from "@/lib/insights/dates";
import type { PeriodView } from "@/lib/insights/periods";
import { parseSheetDate } from "@/lib/insights/obligation-buckets";
import { periodStats, type PeriodStat } from "@/lib/insights/period-stats";
import { isObligationOrOwnTransfer } from "@/lib/insights/obligation-payments";
import { parseOperatorStamp, sheetNumber, summaryTransactions, toInsightRow, type OperatorStamp } from "@/lib/summary-model";

type Cell = string | number | boolean | null | undefined;

/** One Transactions row (A..J) with what the list shows and what `saveTransaction` needs. */
export type SpendingTransaction = {
  /** Record ID (column A): the identity `saveTransaction` updates by. */
  id: string;
  /** Effective date; `null` when the cell is empty or unreadable. */
  date: Iso | null;
  description: string;
  type: string;
  status: string;
  /** `null` when the cell is not a number (never 0). */
  amount: number | null;
  account: string;
  /** Destination account (column H), transfers only. */
  destination: string;
  category: string;
};

export type SpendingOk = {
  status: "ok";
  today: Iso;
  daily: DailyRow[];
  stats: PeriodStat[];
  /** Every the owner-scope row, newest first; undated rows last. */
  transactions: SpendingTransaction[];
  /** Source and destination accounts that appear in the rows, sorted. */
  accounts: string[];
  /** Transaction types that appear in the rows, in TYPE_ORDER. */
  types: string[];
  operator: OperatorStamp;
};

export type SpendingError = {
  status: "error";
  today: Iso;
  /** Name of the Sheet read that failed (shown in the ErrorState copy). */
  source: string;
};

export type SpendingData = SpendingOk | SpendingError;

export type SpendingInput = {
  today: Iso;
  transactionRows: Cell[][];
  todayCells: { lastUpdate: Cell; lastNote: Cell };
};

const str = (v: Cell) => (v == null ? "" : String(v));

/** Display order of the type filter; unknown types follow alphabetically. */
export const TYPE_ORDER = ["Expense", "Income", "Transfer", "Debt Payment", "Refund", "Reimbursement", "Balance Adjustment"] as const;

export const TYPE_LABELS: Record<string, string> = {
  Expense: "Expense",
  Income: "Income",
  Transfer: "Transfer",
  "Debt Payment": "Debt payment",
  Refund: "Refund",
  Reimbursement: "Reimbursement",
  "Balance Adjustment": "Balance adjustment",
};

/** Plural labels for the type filter. */
export const TYPE_FILTER_LABELS: Record<string, string> = {
  Expense: "Spending",
  Income: "Income",
  Transfer: "Transfers",
  "Debt Payment": "Debt payments",
  Refund: "Refunds",
  Reimbursement: "Reimbursements",
  "Balance Adjustment": "Balance adjustments",
};

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  food: "Food",
  move: "Transport",
  health: "Health",
  home: "Home & bills",
  self: "Personal",
  in: "Income & refunds",
  other: "Other",
};

/** Money that comes in: shown green with "+". */
export const isIncoming = (type: string) => type === "Income" || type === "Refund" || type === "Reimbursement";

/** Transactions A..J -> list rows: every the owner-scope row with a record id. */
export function spendingTransactions(rows: Cell[][]): SpendingTransaction[] {
  const out: SpendingTransaction[] = [];
  for (const r of rows) {
    if (!str(r[0]).trim() || str(r[9]) !== profile.ownerKey) continue;
    out.push({
      id: str(r[0]),
      date: parseSheetDate(r[1]),
      description: str(r[2]),
      type: str(r[3]),
      status: str(r[4]),
      amount: sheetNumber(r[5]),
      account: str(r[6]),
      destination: str(r[7]),
      category: str(r[8]),
    });
  }
  // Newest first, undated last; ties keep sheet order reversed (later rows were written later).
  return out
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      if (a.t.date === b.t.date) return b.i - a.i;
      if (!a.t.date) return 1;
      if (!b.t.date) return -1;
      return a.t.date < b.t.date ? 1 : -1;
    })
    .map(({ t }) => t);
}

/** The Σύνοψη screen's insight rows, built the same way (`buildSummary`). */
export function insightRows(rows: Cell[][]): InsightTransaction[] {
  return summaryTransactions(rows).map(toInsightRow);
}

/** Insight row of a list row (for category totals over the visible period). */
export const toInsight = (t: SpendingTransaction): InsightTransaction => ({
  date: t.date, description: t.description,
  type: isObligationOrOwnTransfer(t.description, t.category ?? "", "", t.type) ? "Obligation" : t.type,
  status: t.status, scope: profile.ownerKey, amount: t.amount, category: t.category, account: t.account,
});

export function buildSpending(input: SpendingInput): SpendingOk {
  const { today } = input;
  const daily = dailySpend(insightRows(input.transactionRows), today);
  const transactions = spendingTransactions(input.transactionRows);
  const accounts = [...new Set(transactions.flatMap((t) => [t.account, t.destination]).map((a) => a.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "el"),
  );
  const present = new Set(transactions.map((t) => t.type).filter(Boolean));
  const known = TYPE_ORDER.filter((t) => present.has(t));
  const other = [...present].filter((t) => !(TYPE_ORDER as readonly string[]).includes(t)).sort();
  return {
    status: "ok",
    today,
    daily,
    stats: periodStats(daily),
    transactions,
    accounts,
    types: [...known, ...other],
    operator: parseOperatorStamp(input.todayCells.lastUpdate, input.todayCells.lastNote),
  };
}

/* ---------- Client-side helpers (pure; used by the screen and its tests) ---------- */

export type RangeStats = { spent: number | null; count: number; maxAmount: number | null; maxWhat: string };

/** Totals of the daily series over `start..end` (inclusive); `spent` is null when no day in range is recorded. */
export function rangeStats(daily: DailyRow[], start: Iso, end: Iso): RangeStats {
  let spent: number | null = null;
  let count = 0;
  let maxAmount: number | null = null;
  let maxWhat = "";
  for (const r of daily) {
    if (r.date < start || r.date > end) continue;
    spent = (spent ?? 0) + r.spent;
    count += r.count;
    if (r.maxAmount != null && (maxAmount == null || r.maxAmount > maxAmount)) {
      maxAmount = r.maxAmount;
      maxWhat = r.maxWhat;
    }
  }
  return { spent: spent == null ? null : Math.round(spent * 100) / 100, count, maxAmount, maxWhat };
}

/** Day range a chart bar covers: a day, a Monday–Sunday week, or a calendar month. */
export function barRange(key: string, date: Iso): { start: Iso; end: Iso } {
  if (key.startsWith("week:")) return { start: date, end: addDays(date, 6) };
  if (key.startsWith("month:")) {
    const [y, m] = date.split("-").map(Number);
    return { start: date, end: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
  }
  return { start: date, end: date };
}

/** Lower-case, accent-free text for search ("Καφές" matches "καφες"). */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("el");

export type ListFilter = {
  query: string;
  /** "" = every type. */
  type: string;
  /** "" = every account; matches source or destination. */
  account: string;
  category: CategoryKey | null;
};

export function filterTransactions(rows: SpendingTransaction[], f: ListFilter): SpendingTransaction[] {
  const q = fold(f.query.trim());
  return rows.filter((t) => {
    if (f.type && t.type !== f.type) return false;
    if (f.account && t.account !== f.account && t.destination !== f.account) return false;
    if (f.category && groupCategory(t.category, t.type).key !== f.category) return false;
    if (!q) return true;
    const typeLabel = TYPE_LABELS[t.type] ?? t.type;
    return fold(`${t.description} ${t.category} ${t.account} ${t.destination} ${typeLabel} ${t.type}`).includes(q);
  });
}

export type DayGroup = { date: Iso | null; rows: SpendingTransaction[] };

/** Consecutive rows of the same day (input is already newest first). */
export function groupByDay(rows: SpendingTransaction[]): DayGroup[] {
  const out: DayGroup[] = [];
  for (const t of rows) {
    const last = out.at(-1);
    if (last && last.date === t.date) last.rows.push(t);
    else out.push({ date: t.date, rows: [t] });
  }
  return out;
}

/** Category totals of counted spending for a period, clipped to today. */
export function periodCategories(rows: SpendingTransaction[], start: Iso, end: Iso, today: Iso): CategoryTotal[] {
  return categoryTotals(rows.map(toInsight), start, end < today ? end : today);
}

/** The edit form's values, as the old /finance table passed them to `EditRecord`. */
export function editValues(t: SpendingTransaction): Record<string, string | number | null> {
  return {
    recordId: t.id,
    effectiveDate: t.date,
    name: t.description,
    type: t.type,
    status: t.status,
    amount: t.amount,
    currency: profile.currency,
    account: t.account,
    destinationAccount: t.destination,
    category: t.category,
  };
}

/* ---------- Query params ---------- */

export type SpendingMetric = "amount" | "count";
export type SpendingParams = { view: PeriodView; metric: SpendingMetric; day: Iso | null };

const VIEWS: readonly PeriodView[] = ["week", "month", "cycle", "half", "year"];

/** `?view=…&metric=count&day=YYYY-MM-DD` -> screen params; anything unreadable falls back to the default. */
export function parseSpendingParams(sp: Record<string, string | string[] | undefined>, today: Iso): SpendingParams {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const view = one(sp.view);
  const day = one(sp.day);
  return {
    view: VIEWS.includes(view as PeriodView) ? (view as PeriodView) : "month",
    metric: one(sp.metric) === "count" ? "count" : "amount",
    day: day && isIsoDate(day) && day <= today ? day : null,
  };
}
