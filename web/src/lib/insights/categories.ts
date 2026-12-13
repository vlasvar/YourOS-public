import { countsAsSpend, type InsightTransaction } from "./daily-spend";
import { round2, type Iso } from "./dates";

export type CategoryKey = "food" | "move" | "health" | "home" | "in" | "self" | "other";
export type CategoryGroup = { key: CategoryKey; mark: string };

const groups: [RegExp, CategoryKey, string][] = [
  [/food|dining|grocer|coffee|restaurant/i, "food", "F"],
  [/transport|fuel|toll|parking|maintenance/i, "move", "T"],
  [/health|medical|pharm/i, "health", "H"],
  [/utilit|electric|water|telecom|mobile|internet|rent|home/i, "home", "U"],
  [/income|salary|reimburs|refund/i, "in", "+"],
  [/personal|shopping|cloth/i, "self", "P"],
];

/** Port of `vd.group`. */
export function groupCategory(category: string | null | undefined, type?: string | null): CategoryGroup {
  if (type === "Income" || type === "Refund") return { key: "in", mark: "+" };
  for (const [re, key, mark] of groups) if (re.test(category || "")) return { key, mark };
  return { key: "other", mark: "•" };
}

export type CategoryTotal = { key: CategoryKey; mark: string; total: number; count: number };

/**
 * Per-category totals of counted spending (same filter as `dailySpend`) for
 * days `start..end` inclusive, largest first (ties by key for stability).
 */
export function categoryTotals(transactions: InsightTransaction[], start: Iso, end: Iso): CategoryTotal[] {
  const acc = new Map<CategoryKey, CategoryTotal>();
  for (const r of transactions) {
    if (!countsAsSpend(r) || r.date < start || r.date > end) continue;
    const g = groupCategory(r.category, r.type);
    const a = acc.get(g.key) ?? { key: g.key, mark: g.mark, total: 0, count: 0 };
    a.total += r.amount;
    a.count += 1;
    acc.set(g.key, a);
  }
  return [...acc.values()]
    .map((a) => ({ ...a, total: round2(a.total) }))
    .sort((x, y) => y.total - x.total || (x.key < y.key ? -1 : 1));
}
