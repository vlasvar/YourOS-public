import { profile } from "@/lib/profile";
import type { Cell } from "@/lib/active-register/daily-budget";
import { REFERENCE_WALLET_ACCOUNT } from "@/lib/insights/daily-spend";
import type { Iso } from "@/lib/insights/dates";
import { parseSheetDate } from "@/lib/insights/obligation-buckets";
import { sheetNumber } from "@/lib/summary-model";

/** Confirmed reference-wallet payments for the configured owner, for display only. */

export const REFERENCE_WALLET_CATEGORIES = [
  { key: "delivery", label: "Delivery" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "digital", label: "Digital Services" },
  { key: "shopping", label: "Shopping" },
  { key: "gaming", label: "Gaming" },
  { key: "other", label: "Other" },
] as const;

export type ReferenceWalletCategoryKey = (typeof REFERENCE_WALLET_CATEGORIES)[number]["key"];

export type ReferenceWalletPayment = {
  id: string;
  date: Iso;
  merchant: string;
  /** Positive for a payment, negative for a refund. */
  amount: number;
  refund: boolean;
  category: ReferenceWalletCategoryKey;
};

export type ReferenceWalletMonth = {
  /** YYYY-MM */
  key: string;
  /** Net total: payments minus refunds, rounded to cents. */
  total: number;
  /** Set for the current month: the last day included so far. */
  until: Iso | null;
  categories: { key: ReferenceWalletCategoryKey; label: string; total: number; count: number }[];
  /** Newest first. */
  payments: ReferenceWalletPayment[];
};

const str = (v: Cell) => (v == null ? "" : String(v));
const cents = (n: number) => Math.round(n * 100) / 100;

export function referenceWalletCategory(raw: string): ReferenceWalletCategoryKey {
  const c = raw.replace(/^wallet\s*[—–-]\s*/i, "").trim().toLowerCase();
  if (c.startsWith("delivery")) return "delivery";
  if (c.startsWith("subscription")) return "subscriptions";
  if (c.startsWith("digital")) return "digital";
  if (c.startsWith("shopping")) return "shopping";
  if (c.startsWith("gaming")) return "gaming";
  return "other";
}

/** "Wallet — Example Delivery" → "Example Delivery". */
export function referenceWalletMerchant(raw: string): string {
  return raw.replace(/^wallet\s*[—–-]\s*/i, "").trim() || raw.trim();
}

export function referenceWalletPayments(rows: Cell[][]): ReferenceWalletPayment[] {
  const out: ReferenceWalletPayment[] = [];
  for (const r of rows) {
    if (str(r[6]).trim() !== REFERENCE_WALLET_ACCOUNT || str(r[4]).trim() !== "Confirmed" || str(r[9]).trim() !== profile.ownerKey) continue;
    const date = parseSheetDate(r[1]);
    const amount = sheetNumber(r[5]);
    if (!date || amount == null) continue;
    // Only payments and their refunds; income, transfers or reimbursements on the
    // Reference wallet are not Reference payments.
    const type = str(r[3]).trim();
    if (type !== "Expense" && type !== "Refund") continue;
    const refund = type === "Refund";
    out.push({
      id: str(r[0]),
      date,
      merchant: referenceWalletMerchant(str(r[2])),
      amount: refund ? -Math.abs(amount) : Math.abs(amount),
      refund,
      category: referenceWalletCategory(str(r[8])),
    });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

const monthKey = (iso: Iso) => iso.slice(0, 7);
function previousMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/**
 * The last `count` calendar months up to `today`, current month first. Months with no
 * reference wallet row before the first recorded one are left out; a month inside the range with
 * no rows shows 0.
 */
export function referenceWalletMonths(rows: Cell[][], today: Iso, count = 6): ReferenceWalletMonth[] {
  const payments = referenceWalletPayments(rows).filter((p) => p.date <= today);
  if (!payments.length) return [];
  const first = monthKey(payments[payments.length - 1].date);
  const out: ReferenceWalletMonth[] = [];
  let key = monthKey(today);
  for (let i = 0; i < count && key >= first; i += 1, key = previousMonth(key)) {
    const inMonth = payments.filter((p) => monthKey(p.date) === key);
    const categories = REFERENCE_WALLET_CATEGORIES.map((c) => {
      const rowsIn = inMonth.filter((p) => p.category === c.key);
      return { key: c.key, label: c.label, total: cents(rowsIn.reduce((s, p) => s + p.amount, 0)), count: rowsIn.filter((p) => !p.refund).length };
    }).filter((c) => c.count > 0 || c.total !== 0);
    out.push({
      key,
      total: cents(inMonth.reduce((s, p) => s + p.amount, 0)),
      until: i === 0 ? today : null,
      categories,
      payments: inMonth,
    });
  }
  return out;
}
