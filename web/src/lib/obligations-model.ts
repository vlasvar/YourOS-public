/**
 * Pure shaping for the Υποχρεώσεις screen: the Schedule matrix and the daily
 * lines `loadDailyRegister` already read -> serialisable obligation items,
 * plus the per-tab derivation (groups, totals, paid history) the client
 * recomputes without a server read when a row is ticked.
 * No I/O: `lib/obligations.ts` wires the loaders, tests call this directly.
 */
import { addDaysIso } from "@/lib/payroll-calendar";
import { addDays, athensToday, type Iso } from "@/lib/insights/dates";
import {
  BUCKET_NEXT,
  BUCKET_NONE,
  BUCKET_THIS,
  bucketObligations,
  parseSheetDate,
  scheduleRowsFromMatrix,
} from "@/lib/insights/obligation-buckets";
import type { NextCycleInfo, NextCycleLine, NextCyclePlan, NextLineSource } from "@/lib/next-cycle";
import { dateFormat } from "@/lib/locale";

type Cell = string | number | boolean | null | undefined;

export type ObligationTab = "this" | "next" | "paid";
export const OBLIGATION_TABS: readonly ObligationTab[] = ["this", "next", "paid"];

export function parseTab(value: string | string[] | undefined | null): ObligationTab {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "next" || v === "paid" ? v : "this";
}

/** Where an item sits relative to the payroll cycle. */
export type ItemBucket = "past" | "this" | "next" | "later" | "none";

export type ObligationStatus = "open" | "needs-review" | "disputed" | "paid";

/**
 * How the tick is wired:
 *  - `daily`: a Budget/Schedule line the home screen's pay list also shows;
 *    `acknowledgeDailyItem(lineId)` behind a confirm sheet.
 *  - `bill`: everything else (needs-review, disputed, unknown amount, no daily
 *    line): the `markBillPaid` sheet asks for account, date and amount.
 */
export type TickPlan = { kind: "daily"; lineId: string } | { kind: "bill" } | { kind: "none" };

export type ObligationItem = {
  id: string;
  name: string;
  due: Iso | null;
  amount: number | null;
  status: ObligationStatus;
  bucket: ItemBucket;
  /** Passes the same filters as the home screen's buckets (required and countable). */
  counted: boolean;
  category: string;
  owner: string;
  paymentAccount: string | null;
  /** Column O. */
  evidence: string | null;
  /** Column J. */
  sourceEvidence: string | null;
  notes: string | null;
  obligationId: string | null;
  /** Column G: the day the payment was recorded (paid rows only). */
  paidOn: Iso | null;
  /** The amount is a forecast, not an invoice. */
  estimate: boolean;
  tick: TickPlan;
  /** The Schedule row behind the item (the id `markBillPaid` takes), if any. */
  scheduleId: string | null;
  /** Next-cycle lines only: projected from the current cycle, or already in the Sheet. */
  source: NextLineSource | null;
  /** Budget tier for next-cycle lines. */
  tier: string | null;
};

export type CycleInfo = {
  start: Iso; end: Iso; payday: Iso; nextPayday: Iso; fromSheet: boolean; label: string;
  /** The next payroll cycle (present when the next-cycle plan was supplied). */
  next: NextCycleInfo | null;
};

export type ObligationsModel = {
  today: Iso;
  cycle: CycleInfo;
  items: ObligationItem[];
};

/** The daily lines the tick can reach (subset of `DailyLine`). */
export type DailyLineRef = {
  id: string;
  paymentId: string | null;
  name: string;
  dueDate: Iso | null;
  amount: number | null;
  paid: boolean;
  type: string;
};

export type ObligationsInput = {
  today: Iso;
  scheduleMatrix: Cell[][];
  todayCells: { cycleStart: Cell; cycleEnd: Cell };
  picture: { payday: Iso; start: Iso; end: Iso; cycleLabel: string };
  lines: DailyLineRef[];
  /** The next cycle's lines (`nextCycleLines`). Without it the next tab falls back to Schedule rows only. */
  next?: NextCyclePlan;
};

const str = (v: Cell) => (v == null ? "" : String(v));
const nz = (v: Cell) => str(v).trim() || null;

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const INCOME_NAME = /salary|payroll|μισθ|υποστηριξ|εσοδ|income|allowance|εξοδολογ/;

/**
 * A Schedule row that is money coming IN (stored as `bills` on the live tab):
 * the `forecast-salary-…` / `forecast-rent-…` rows, or a payroll / support /
 * income name.
 */
export function isIncomeLike(id: string, name: string): boolean {
  if (/^forecast-(salary|rent|income|support|allowance)/i.test(id)) return true;
  return INCOME_NAME.test(fold(name));
}

/** The paid history never lists a forecast row (it is a projection, not a payment) nor income. */
export function isIncomeOrForecast(id: string, name: string): boolean {
  return /^forecast-/i.test(id) || isIncomeLike(id, name);
}

/** Chip text of a next-cycle line's origin. */
export const NEXT_SOURCE_LABEL: Record<NextLineSource, string> = {
  projected: "Projected from the current cycle",
  registered: "Registered",
};

const ESTIMATE = /estimate|εκτίμ|projected|forecast|unverified/i;
const norm = (s: string) => s.trim().toLowerCase();

/** The daily line a Schedule row is the same payment as, if any. Ids first, then identical name + due date. */
function matchLine(row: { id: string; name: string; due: Iso | null }, lines: DailyLineRef[]): DailyLineRef | null {
  const byId = lines.find((l) => l.id === row.id || l.paymentId === row.id);
  if (byId) return byId;
  if (!row.due) return null;
  return lines.find((l) => l.dueDate === row.due && norm(l.name) === norm(row.name)) ?? null;
}

function paidBucket(due: Iso | null, cycle: { start: Iso; end: Iso }): ItemBucket {
  if (!due) return "none";
  if (due < cycle.start) return "past";
  return due <= cycle.end ? "this" : "next";
}

export function buildObligations(input: ObligationsInput): ObligationsModel {
  const { today, scheduleMatrix, picture } = input;
  const sheetStart = parseSheetDate(input.todayCells.cycleStart);
  const sheetEnd = parseSheetDate(input.todayCells.cycleEnd);
  const start = sheetStart ?? picture.payday;
  const end = sheetEnd ?? picture.end;
  const cycle: CycleInfo = {
    start,
    end,
    payday: picture.payday,
    // The next payday is the day after the cycle end (cos_next_payday; readCos checks they agree).
    nextPayday: addDaysIso(end, 1),
    fromSheet: sheetStart != null && sheetEnd != null,
    label: picture.cycleLabel,
    next: input.next?.cycle ?? null,
  };
  const next = input.next ?? null;
  const nextScheduleIds = new Set((next?.lines ?? []).map((l) => l.scheduleId).filter((x): x is string => Boolean(x)));

  const rows = scheduleRowsFromMatrix(scheduleMatrix as unknown[][]);
  const raw = new Map<string, Cell[]>();
  for (const r of scheduleMatrix.slice(1)) if (r[0]) raw.set(str(r[0]), r);

  const extras = (id: string) => {
    const r = raw.get(id) ?? [];
    const evidence = nz(r[14]);
    return {
      paymentAccount: nz(r[7]),
      evidence,
      sourceEvidence: nz(r[9]),
      notes: nz(r[10]),
      obligationId: nz(r[11]),
      paidOn: parseSheetDate(r[6]),
      estimate: evidence != null && ESTIMATE.test(evidence),
    };
  };

  const items: ObligationItem[] = [];

  // Open ones: exactly the home screen's buckets (same function, same cycle end),
  // minus income rows stored as "bills" (salary / support forecasts).
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const b of bucketObligations(rows, end)) {
    const r = byId.get(b.id)!;
    if (isIncomeLike(r.id, r.item)) continue;
    // A next-cycle line already carries this Schedule row (the Budget date wins).
    if (next && nextScheduleIds.has(r.id)) continue;
    let bucket: ItemBucket = b.bucket === BUCKET_THIS ? "this" : b.bucket === BUCKET_NEXT ? "next" : "none";
    if (next && bucket === "next" && r.due && r.due > next.cycle.end) bucket = "later";
    const status = (["needs-review", "disputed"].includes(r.status) ? r.status : "open") as ObligationStatus;
    const line = matchLine({ id: r.id, name: r.item, due: r.due }, input.lines);
    const daily = status === "open" && r.amount != null && line != null && !line.paid;
    items.push({
      id: r.id,
      name: r.item,
      due: r.due,
      amount: r.amount,
      status,
      bucket,
      counted: true,
      category: r.category,
      owner: r.owner,
      ...extras(r.id),
      paidOn: null,
      tick: daily ? { kind: "daily", lineId: line.id } : { kind: "bill" },
      scheduleId: r.id,
      source: null,
      tier: null,
    });
  }

  // Paid ones: the old /bills history (every Schedule row whose status is "paid"),
  // never income, forecasts or excluded rows.
  const paidScheduleIds = new Set<string>();
  for (const r of rows) {
    if (r.status !== "paid") continue;
    if (isIncomeOrForecast(r.id, r.item) || r.required === "0") continue;
    paidScheduleIds.add(r.id);
    items.push({
      id: r.id,
      name: r.item,
      due: r.due,
      amount: r.amount,
      status: "paid",
      bucket: paidBucket(r.due, { start, end }),
      counted: r.required !== "0",
      category: r.category,
      owner: r.owner,
      ...extras(r.id),
      tick: { kind: "bill" },
      scheduleId: r.id,
      source: null,
      tier: null,
    });
  }

  // The next cycle: every line it will hold (projected + already in the Sheet).
  for (const line of next?.lines ?? []) {
    if (line.paid && line.scheduleId && paidScheduleIds.has(line.scheduleId)) continue;
    items.push(nextItem(line, extras));
  }

  return { today, cycle, items };
}

/**
 * One next-cycle line as an obligation item. Tick: a Schedule row → the
 * mark-paid form; a Budget row that already exists → the daily confirm
 * (`acknowledgeDailyItem` takes any Budget record id); a projection that is
 * not in the Sheet yet → no tick (it is written on payday).
 */
/** Tiers `acknowledgeDailyItem` accepts for a payment; other Budget lines (e.g. TRANSPORT) get no tick. */
const DAILY_TICK_TIERS = ["HARD", "BILLS", "EXCEPTIONAL"];

function nextItem(line: NextCycleLine, extras: (id: string) => Omit<ObligationItem, "id" | "name" | "due" | "amount" | "status" | "bucket" | "counted" | "category" | "owner" | "tick" | "scheduleId" | "source" | "tier">): ObligationItem {
  const info = line.scheduleId ? extras(line.scheduleId) : null;
  const tick: TickPlan = line.paid
    ? { kind: "none" }
    : line.scheduleId
      ? { kind: "bill" }
      : line.budgetId && DAILY_TICK_TIERS.includes(line.tier)
        ? { kind: "daily", lineId: line.budgetId }
        : { kind: "none" };
  return {
    id: line.scheduleId ?? line.key,
    name: line.title,
    due: line.due,
    amount: line.amount,
    status: line.paid ? "paid" : "open",
    bucket: "next",
    counted: true,
    category: line.category ?? "",
    owner: "",
    paymentAccount: info?.paymentAccount ?? null,
    evidence: info?.evidence ?? null,
    sourceEvidence: info?.sourceEvidence ?? null,
    notes: info?.notes ?? null,
    obligationId: info?.obligationId ?? null,
    paidOn: info?.paidOn ?? null,
    estimate: line.source === "projected" || (info?.estimate ?? false),
    tick,
    scheduleId: line.scheduleId,
    source: line.source,
    tier: line.tier,
  };
}

// ---------------------------------------------------------------------------
// Per-tab derivation. Pure, so the client can re-run it after a tick.
// ---------------------------------------------------------------------------

/** What the user just settled on this device before the server data catches up. */
export type Settled = Record<string, { amount: number | null; paidOn: Iso }>;

export type AmountTotal = {
  count: number;
  /** Sum of the known amounts only. */
  known: number;
  unknownCount: number;
  /** Every amount is unknown (or there are none): show "—", never 0. */
  allUnknown: boolean;
};

export function sumAmounts(items: readonly { amount: number | null }[]): AmountTotal {
  const known = items.filter((i) => i.amount != null);
  return {
    count: items.length,
    known: Math.round(known.reduce((s, i) => s + (i.amount as number), 0) * 100) / 100,
    unknownCount: items.length - known.length,
    allUnknown: items.length > 0 && known.length === 0,
  };
}

export type DateGroup = { key: string; date: Iso | null; items: ObligationItem[]; total: AmountTotal; overdue: boolean };
export type MonthGroup = { key: string; label: string | null; items: ObligationItem[]; total: AmountTotal };

export type TabView = {
  tab: ObligationTab;
  /** Open items with a due date, grouped by day (this / next tabs). */
  groups: DateGroup[];
  /** Open items without a due date (next tab only). */
  undated: ObligationItem[];
  /** Open Schedule rows due after the next cycle (next tab only; outside every total). */
  later: ObligationItem[];
  open: AmountTotal;
  /** Paid items belonging to this cycle (this / next tabs) or all history (paid tab). */
  paid: ObligationItem[];
  paidTotal: AmountTotal;
  /** Paid share of the cycle by count, 0..1; null when nothing is counted. */
  paidShare: number | null;
  /** Paid history grouped by month, newest first (paid tab). */
  months: MonthGroup[];
  payday: Iso;
};

export function applySettled(items: ObligationItem[], settled: Settled): ObligationItem[] {
  return items.map((i) => {
    const s = settled[i.id];
    if (!s || i.status === "paid") return i;
    return { ...i, status: "paid", paidOn: s.paidOn, amount: s.amount ?? i.amount, tick: { kind: "bill" } };
  });
}

const effectiveDate = (i: ObligationItem) => i.paidOn ?? i.due;

const MONTH = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function monthGroups(paid: ObligationItem[]): MonthGroup[] {
  const sorted = [...paid].sort((a, b) => {
    const x = effectiveDate(a) ?? "", y = effectiveDate(b) ?? "";
    return x < y ? 1 : x > y ? -1 : a.name.localeCompare(b.name);
  });
  const out: MonthGroup[] = [];
  for (const item of sorted) {
    const d = effectiveDate(item);
    const key = d ? d.slice(0, 7) : "none";
    let group = out.find((g) => g.key === key);
    if (!group) {
      group = { key, label: d ? cap(MONTH.format(new Date(`${key}-01T00:00:00Z`))) : null, items: [], total: sumAmounts([]) };
      out.push(group);
    }
    group.items.push(item);
  }
  for (const g of out) g.total = sumAmounts(g.items);
  // "none" always last, months newest first (already by sort).
  return [...out.filter((g) => g.key !== "none"), ...out.filter((g) => g.key === "none")];
}

function dateGroups(open: ObligationItem[], today: Iso): DateGroup[] {
  const dated = open.filter((i) => i.due).sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : a.name.localeCompare(b.name)));
  const out: DateGroup[] = [];
  for (const item of dated) {
    let g = out.find((x) => x.key === item.due);
    if (!g) {
      g = { key: item.due!, date: item.due, items: [], total: sumAmounts([]), overdue: item.due! < today };
      out.push(g);
    }
    g.items.push(item);
  }
  for (const g of out) g.total = sumAmounts(g.items);
  return out;
}

export function deriveTab(model: ObligationsModel, tab: ObligationTab, settled: Settled = {}): TabView {
  const items = applySettled(model.items, settled);
  const allPaid = items.filter((i) => i.status === "paid");

  if (tab === "paid") {
    return {
      tab,
      groups: [],
      undated: [],
      later: [],
      open: sumAmounts([]),
      paid: allPaid,
      paidTotal: sumAmounts(allPaid),
      paidShare: shareOf(items, "this"),
      months: monthGroups(allPaid),
      payday: model.cycle.payday,
    };
  }
  const open = items.filter((i) => i.status !== "paid" && i.bucket === tab);
  const undated = tab === "next" ? items.filter((i) => i.status !== "paid" && i.bucket === "none") : [];
  const later = tab === "next" ? items.filter((i) => i.status !== "paid" && i.bucket === "later").sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : 0)) : [];
  const paid = allPaid.filter((i) => i.bucket === tab && i.counted);
  return {
    tab,
    groups: dateGroups(open, model.today),
    undated,
    later,
    open: sumAmounts(open),
    paid,
    paidTotal: sumAmounts(paid),
    paidShare: shareOf(items, tab),
    months: [],
    payday: tab === "this" ? model.cycle.payday : model.cycle.next?.payday ?? model.cycle.nextPayday,
  };
}

function shareOf(items: ObligationItem[], bucket: "this" | "next"): number | null {
  const inCycle = items.filter((i) => i.bucket === bucket && i.counted);
  if (inCycle.length === 0) return null;
  return inCycle.filter((i) => i.status === "paid").length / inCycle.length;
}

/** Kept here so the screen and the tests share one definition of "next cycle ends". */
export const nextCycleStart = (cycle: CycleInfo): Iso => addDays(cycle.end, 1);

export { BUCKET_NEXT, BUCKET_NONE, BUCKET_THIS };

// ---------------------------------------------------------------------------
// "From e-mail": which candidates are still worth a look.
// ---------------------------------------------------------------------------

/** How long a received e-mail candidate stays on screen without a future due date. */
export const CANDIDATE_RECENT_DAYS = 21;

type CandidateLike = {
  scanStatus: string;
  receivedAt: string;
  dueDate: string | null;
  amount: number | null;
  provider: string;
  bill: string;
  linkedBillRecordId: string | null;
};

const words = (s: string) =>
  new Set(fold(s).split(/[^a-z0-9α-ω]+/).filter((w) => w.length >= 4 && !["bill", "invoice", "λογαριασμος"].includes(w)));

/**
 * Only candidates still `Pending review` that were received in the last 21
 * days or fall due today or later; never one whose linked Schedule row (or a
 * paid Schedule row with the same due date and the same amount or provider)
 * is already paid. `today` is the Athens calendar day.
 */
export function visibleCandidates<C extends CandidateLike>(candidates: C[], today: Iso, scheduleMatrix: Cell[][]): C[] {
  const rows = scheduleRowsFromMatrix(scheduleMatrix as unknown[][]);
  const paid = rows.filter((r) => r.status.toLowerCase() === "paid");
  const paidIds = new Set(paid.map((r) => r.id));
  const since = addDays(today, -CANDIDATE_RECENT_DAYS);
  return candidates.filter((c) => {
    if (c.scanStatus !== "Pending review") return false;
    const instant = new Date(c.receivedAt);
    const received = Number.isNaN(instant.getTime()) ? parseSheetDate(String(c.receivedAt ?? "").slice(0, 10)) : athensToday(instant);
    const due = c.dueDate ? parseSheetDate(c.dueDate) : null;
    if (!((received && received >= since) || (due && due >= today))) return false;
    if (c.linkedBillRecordId && paidIds.has(c.linkedBillRecordId)) return false;
    if (due) {
      const mine = words(`${c.provider} ${c.bill}`);
      const settled = paid.some(
        (r) => r.due === due && ((c.amount != null && r.amount === c.amount) || [...words(r.item)].some((w) => mine.has(w))),
      );
      if (settled) return false;
    }
    return true;
  });
}
