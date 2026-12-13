import { profile } from "@/lib/profile";
/**
 * Pure shaping for the Σύνοψη screen: raw register rows (already read by
 * `loadDailyRegister`) + the Drive listing -> one serialisable object.
 * No I/O, no server-only imports: `lib/summary.ts` wires the loaders and
 * tests call this directly.
 */
import type { DailyPicture } from "@/lib/active-register/daily-budget";
import { compare, type CompareRow } from "@/lib/insights/compare";
import { isObligationOrOwnTransfer } from "@/lib/insights/obligation-payments";
import { dailySpend, type DailyRow, type InsightTransaction } from "@/lib/insights/daily-spend";
import { addDays, round2, toDate, type Iso } from "@/lib/insights/dates";
import {
  bucketObligations,
  bucketTotals,
  parseSheetDate,
  scheduleRowsFromMatrix,
  type BucketedObligation,
  type BucketTotal,
} from "@/lib/insights/obligation-buckets";
import type { NextCyclePlan } from "@/lib/next-cycle";
import { isIncomeLike, sumAmounts, type AmountTotal } from "@/lib/obligations-model";
import { periodStats, type PeriodStat } from "@/lib/insights/period-stats";
import { freshness, statementDateFromName, type FreshnessResult } from "@/lib/insights/statement-freshness";

type Cell = string | number | boolean | null | undefined;


/** One transaction row as the day list needs it (artifact `tx` loader shape). */
export type SummaryTransaction = {
  id: string;
  date: Iso;
  description: string;
  type: string;
  status: string;
  amount: number | null;
  account: string;
  category: string;
};

export type StatementFile = { id: string; name: string; date: Iso; received: string | null };

export type StatementSummary =
  | { status: "ok"; latest: Iso | null; freshness: FreshnessResult; files: StatementFile[] }
  | { status: "no-access" }
  | { status: "error" };

export type OperatorStamp = {
  /** Calendar day of the last register write (Athens wall clock), when readable. */
  date: Iso | null;
  /** "HH:MM" when the cell carries a time. */
  time: string | null;
  /** The cell as written, for the footer ("14/11/2026 06:47"). */
  raw: string | null;
  note: string | null;
};

/** Evidence date behind every balance-dependent figure. */
export type BalanceEvidence = {
  account: string | null;
  date: Iso | null;
  /** Whole days between the evidence date and today; null when there is no date. */
  ageDays: number | null;
  /** Older than 3 days, or no date at all → "εκτίμηση". */
  estimate: boolean;
  /** Older than 7 days → also "παλιό". */
  stale: boolean;
};

export type StaleBalance = { account: string; date: Iso | null; ageDays: number | null };

export type SummaryData = {
  today: Iso;
  picture: DailyPicture;
  /** Payroll cycle as cos_cycle_start / cos_cycle_end state it (step 4 removes the computed fallback). */
  cycle: { start: Iso; end: Iso; fromSheet: boolean };
  daily: DailyRow[];
  stats: PeriodStat[];
  comparisons: CompareRow[];
  /** Average per day of every Monday–Sunday week, oldest first (Τάσεις chart). */
  weeks: { key: string; value: number }[];
  obligations: { items: BucketedObligation[]; totals: BucketTotal[] };
  /**
   * "Υποχρεώσεις επόμενου κύκλου": the same lines and total as the obligations
   * screen's next tab (`nextCycleLines`), open lines only, plus the undated
   * Schedule rows (listed, outside the total). null when the plan was not supplied.
   */
  nextCycle: NextCycleSummary | null;
  statements: StatementSummary;
  operator: OperatorStamp;
  evidence: BalanceEvidence;
  /** Liquidity accounts whose balance is older than 7 days or missing (first one is highlighted). */
  staleBalances: StaleBalance[];
  transactions: SummaryTransaction[];
  driveFolderUrl: string;
};

export type NextCycleSummary = {
  cycle: NextCyclePlan["cycle"];
  lines: NextCyclePlan["lines"];
  total: AmountTotal;
  undated: BucketedObligation[];
};

export type DriveListingInput =
  | { status: "ok"; files: { id: string; name: string; createdTime: string | null; modifiedTime: string | null }[] }
  | { status: "no-access" }
  | { status: "error" };

export type SummaryInput = {
  now: Date;
  today: Iso;
  picture: DailyPicture;
  scheduleMatrix: Cell[][];
  transactionRows: Cell[][];
  accountRows: Cell[][];
  todayCells: { cycleStart: Cell; cycleEnd: Cell; lastUpdate: Cell; lastNote: Cell };
  drive: DriveListingInput;
  driveFolderUrl?: string;
  next?: NextCyclePlan;
};

const str = (v: Cell) => (v == null ? "" : String(v));

/** Sheet money: numbers as-is, "1.234,56 €" text parsed; anything else null (never 0). */
export function sheetNumber(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = str(v).replace(/[€\s]/g, "");
  if (!/^-?[\d.,]+$/.test(s)) return null;
  const n = parseFloat(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) ? n : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * cos_last_update → date + time. A serial number is the spreadsheet's wall clock
 * (Europe/Athens), so it is converted without a time-zone shift; an ISO
 * instant with an offset is converted to Athens time.
 */
export function parseOperatorStamp(value: Cell, note: Cell): OperatorStamp {
  const out: OperatorStamp = { date: null, time: null, raw: null, note: str(note).trim() || null };
  if (typeof value === "number" && value > 35000 && value < 95000) {
    const ms = Math.round((value - 25569) * 86400000);
    const d = new Date(ms);
    out.date = d.toISOString().slice(0, 10);
    const hasTime = value % 1 !== 0;
    out.time = hasTime ? `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` : null;
    out.raw = `${out.date.slice(8, 10)}/${out.date.slice(5, 7)}/${out.date.slice(0, 4)}${out.time ? " " + out.time : ""}`;
    return out;
  }
  const s = str(value).trim();
  if (!s) return out;
  out.raw = s;
  const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(s) ? new Date(s) : null;
  if (instant && !Number.isNaN(instant.getTime())) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: profile.timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(instant);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    out.date = `${get("year")}-${get("month")}-${get("day")}`;
    out.time = `${get("hour")}:${get("minute")}`;
    return out;
  }
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\s,T]+(\d{1,2}):(\d{2}))?/.exec(s) ?? null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[\sT]+(\d{1,2}):(\d{2}))?/.exec(s);
  if (m) {
    out.date = parseSheetDate(`${m[1]}/${m[2]}/${m[3]}`);
    out.time = m[4] ? `${pad(Number(m[4]))}:${m[5]}` : null;
  } else if (iso) {
    out.date = parseSheetDate(`${iso[1]}-${iso[2]}-${iso[3]}`);
    out.time = iso[4] ? `${pad(Number(iso[4]))}:${iso[5]}` : null;
  }
  return out;
}

const dayGap = (from: Iso, to: Iso) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86400000);

const truthy = (v: Cell) => v === true || v === 1 || ["1", "true", "yes", "yes"].includes(str(v).trim().toLowerCase());

/** Liquidity accounts (column F) with their balance date (column X). */
function liquidityAccounts(rows: Cell[][]) {
  return rows
    .filter((r) => str(r[1]).trim() && truthy(r[5]))
    .map((r) => ({ name: str(r[1]).trim(), type: str(r[2]), balance: sheetNumber(r[10]), date: parseSheetDate(r[23]) }));
}

/** Use the oldest included balance. An undated balance makes freshness unknown. */
export function balanceEvidence(accountRows: Cell[][], today: Iso): BalanceEvidence {
  const pick = liquidityAccounts(accountRows).sort((a,b) => (a.date ?? "").localeCompare(b.date ?? ""))[0];
  const date = pick?.date ?? null;
  const ageDays = date ? Math.max(0, dayGap(date, today)) : null;
  return {
    account: pick?.name ?? null,
    date,
    ageDays,
    estimate: ageDays == null || ageDays > 3,
    stale: ageDays == null || ageDays > 7,
  };
}

export function staleBalances(accountRows: Cell[][], today: Iso): StaleBalance[] {
  return liquidityAccounts(accountRows)
    .map((a) => ({ account: a.name, date: a.date, ageDays: a.date ? Math.max(0, dayGap(a.date, today)) : null, missing: a.balance == null }))
    .filter((a) => a.missing || a.ageDays == null || a.ageDays > 7)
    .sort((a, b) => (b.ageDays ?? Infinity) - (a.ageDays ?? Infinity))
    .map(({ account, date, ageDays }) => ({ account, date, ageDays }));
}

/** Transactions A..J → day-list rows (scope profile.ownerKey, dated, not cancelled), like the artifact's `tx` loader. */
/**
 * A list row as a spending-picture row. Obligation payments (insurance, bills, taxes, loans)
 * and own-account top-ups are not day-to-day spending: they already sit in “Υποχρεώσεις”,
 * so they get type "Obligation" and stay out of “Έξοδα” and the per-day comparison.
 */
export function toInsightRow(t: SummaryTransaction): InsightTransaction {
  return {
    date: t.date, description: t.description,
    type: isObligationOrOwnTransfer(t.description, t.category ?? "", "", t.type) ? "Obligation" : t.type,
    status: t.status, scope: profile.ownerKey, amount: t.amount, category: t.category, account: t.account,
  };
}

export function summaryTransactions(rows: Cell[][]): SummaryTransaction[] {
  const out: SummaryTransaction[] = [];
  for (const r of rows) {
    if (!str(r[0]) || str(r[9]) !== profile.ownerKey) continue;
    const date = parseSheetDate(r[1]);
    if (!date || str(r[4]) === "Cancelled") continue;
    out.push({
      id: str(r[0]), date, description: str(r[2]), type: str(r[3]), status: str(r[4]),
      amount: sheetNumber(r[5]), account: str(r[6]), category: str(r[8]),
    });
  }
  return out;
}

export function statementSummary(drive: DriveListingInput, today: Iso): StatementSummary {
  if (drive.status !== "ok") return drive.status === "no-access" ? { status: "no-access" } : { status: "error" };
  const files = drive.files
    .map((f) => ({ id: f.id, name: f.name, date: statementDateFromName(f.name), received: f.createdTime ?? f.modifiedTime ?? null }))
    .filter((f): f is StatementFile => f.date != null)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const latest = files[0]?.date ?? null;
  return { status: "ok", latest, freshness: freshness(latest, today), files: files.slice(0, 6) };
}

export function buildSummary(input: SummaryInput): SummaryData {
  const { today, picture } = input;
  const transactions = summaryTransactions(input.transactionRows);
  // Obligation payments (insurance, bills, taxes, loans) and own-account top-ups are not day-to-day
  // spending: they are already in “Obligations”, so they must not inflate “Spending” or trip the per-day warning.
  const insight: InsightTransaction[] = transactions.map(toInsightRow);
  const daily = dailySpend(insight, today);
  const stats = periodStats(daily);
  const comparisons = compare(daily, stats, today);
  const weeks = stats
    .filter((s) => s.key.startsWith("week:"))
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((s) => ({ key: s.key, value: s.avg }));

  const sheetStart = parseSheetDate(input.todayCells.cycleStart);
  const sheetEnd = parseSheetDate(input.todayCells.cycleEnd);
  const cycle = {
    start: sheetStart ?? picture.payday,
    end: sheetEnd ?? picture.end,
    fromSheet: sheetStart != null && sheetEnd != null,
  };

  const items = bucketObligations(scheduleRowsFromMatrix(input.scheduleMatrix as unknown[][]), cycle.end);

  // Only transactions from the first counted day onwards are ever shown in the day list.
  const firstDay = daily[0]?.date ?? today;
  const listed = transactions.filter((t) => t.date >= addDays(firstDay, -7) && t.date <= today);

  return {
    today,
    picture,
    cycle,
    daily,
    stats,
    comparisons,
    weeks: weeks.map((w) => ({ ...w, value: round2(w.value) })),
    obligations: { items, totals: bucketTotals(items) },
    nextCycle: input.next
      ? (() => {
          const open = input.next.lines.filter((l) => !l.paid);
          return { cycle: input.next.cycle, lines: open, total: sumAmounts(open), undated: items.filter((i) => !i.due && !isIncomeLike(i.id, i.item)) };
        })()
      : null,
    statements: statementSummary(input.drive, today),
    operator: parseOperatorStamp(input.todayCells.lastUpdate, input.todayCells.lastNote),
    evidence: balanceEvidence(input.accountRows, today),
    staleBalances: staleBalances(input.accountRows, today),
    transactions: listed,
    driveFolderUrl: input.driveFolderUrl ?? "https://drive.google.com/",
  };
}
