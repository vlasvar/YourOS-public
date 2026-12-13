import { isIsoDate, type Iso } from "./dates";

/** Row shape of the artifact's `schedule` loader (Schedule tab, A1:Y140). */
export type ScheduleRow = {
  id: string;
  item: string;
  due: Iso | null;
  amount: number | null;
  status: string;
  category: string;
  owner: string;
  /** Column X as text ("0"/"1"). Only "0" excludes a row. */
  required: string;
};

export const BUCKET_NONE = "No date";
export const BUCKET_THIS = "This cycle";
export const BUCKET_NEXT = "Next cycle";
export type BucketName = typeof BUCKET_NONE | typeof BUCKET_THIS | typeof BUCKET_NEXT;

export type BucketedObligation = {
  id: string; item: string; due: Iso | null; amount: number | null; bucket: BucketName;
};

const OPEN = ["open", "needs-review", "disputed"];

/** Port of the artifact's `upcoming` calc. `cycleEndIso` comes from cos_cycle_end. */
export function bucketObligations(rows: ScheduleRow[], cycleEndIso: Iso | null): BucketedObligation[] {
  return rows
    .filter((r) => OPEN.includes(r.status) && r.required !== "0")
    .map((r) => ({
      id: r.id, item: r.item, due: r.due, amount: r.amount,
      bucket: (!r.due ? BUCKET_NONE : cycleEndIso && r.due <= cycleEndIso ? BUCKET_THIS : BUCKET_NEXT) as BucketName,
    }))
    .sort((a, b) => {
      const x = a.due || "9999", y = b.due || "9999";
      return x < y ? -1 : x > y ? 1 : 0;
    });
}

export type BucketTotal = {
  bucket: BucketName;
  count: number;
  /** Sum of the amounts that are known. Never counts an unknown amount as 0. */
  knownTotal: number;
  unknownCount: number;
  /** false when at least one amount is unknown, i.e. knownTotal is a lower bound. */
  complete: boolean;
};

export function bucketTotals(items: BucketedObligation[]): BucketTotal[] {
  return ([BUCKET_THIS, BUCKET_NEXT, BUCKET_NONE] as BucketName[]).map((bucket) => {
    const rows = items.filter((i) => i.bucket === bucket);
    const known = rows.filter((i) => i.amount != null);
    return {
      bucket, count: rows.length,
      knownTotal: Math.round(known.reduce((s, i) => s + (i.amount as number), 0) * 100) / 100,
      unknownCount: rows.length - known.length, complete: known.length === rows.length,
    };
  });
}

const serialToIso = (n: number): Iso | null =>
  n > 35000 && n < 95000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000).toISOString().slice(0, 10) : null;

/** dd/mm/yyyy, ISO or a Sheets serial number -> ISO; anything else -> null. */
export function parseSheetDate(v: unknown): Iso | null {
  if (typeof v === "number") return serialToIso(v);
  const s = String(v ?? "").trim();
  if (isIsoDate(s)) return s;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

/** Number or Greek text ("1.234,56", "€ 12,5") -> number; anything else -> null. Shared with the Portfolio reader. */
export const num = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v ?? "").replace(/[€\s]/g, "");
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const n = parseFloat(s.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/**
 * Parse the raw Schedule matrix (header in row 0, as read from 'Schedule'!A1:Y140)
 * into the artifact's rows. Columns: A id, B item, C due, D amount, E status,
 * M category, N owner, X required.
 */
export function scheduleRowsFromMatrix(values: unknown[][]): ScheduleRow[] {
  return values.slice(1).filter((r) => r[0]).map((r) => ({
    id: String(r[0]), item: String(r[1] ?? ""), due: parseSheetDate(r[2]), amount: num(r[3]),
    status: String(r[4] ?? ""), category: String(r[12] ?? ""), owner: String(r[13] ?? ""), required: String(r[22]) === "0" ? "0" : String(r[23] ?? ""),
  }));
}
