/**
 * The NEXT payroll cycle's obligations, as the owner will pay them.
 *
 * The Schedule tab holds only hand-written occurrences; the recurring monthly
 * lines (mortgage, instalments, family contribution, transport…) live in the
 * Budget tab, one row per cycle, and are written for a new cycle only on
 * payday by `planCycleSeed`. So the next cycle is: what `planCycleSeed` WILL
 * write (same code, same inputs, so screen and Sheet agree) + the Budget rows
 * that already exist for it + open Schedule rows due inside it that neither
 * covers. Income, suspended / optional lines and card minimums never appear.
 *
 * Pure: the caller passes the matrices `loadDailyRegister` already read
 * (no extra Sheets request).
 */
import {
  cycleFor,
  hasCyclePlan,
  matchFamily,
  planCycleSeed,
  type Cell,
  type DailyRegister,
} from "@/lib/active-register/daily-budget";
import { addDays, type Iso } from "@/lib/insights/dates";
import { num, parseSheetDate } from "@/lib/insights/obligation-buckets";
import { isIncomeLike, sumAmounts, type AmountTotal } from "@/lib/obligations-model";

export { isIncomeLike, isIncomeOrForecast } from "@/lib/obligations-model";

export type NextLineSource = "projected" | "registered";

export type NextCycleLine = {
  /** Stable key: the Budget record id (existing or as it will be written), or the Schedule id. */
  key: string;
  title: string;
  /** null when unknown (never 0). */
  amount: number | null;
  due: Iso | null;
  /** Budget tier (HARD / BILLS / TRANSPORT / EXCEPTIONAL). */
  tier: string;
  /** Schedule category when the line is a Schedule row. */
  category: string | null;
  source: NextLineSource;
  scheduleId: string | null;
  /** The Budget row that already exists for the next cycle, if any (tickable). */
  budgetId: string | null;
  paid: boolean;
};

export type NextCycleInfo = { id: string; label: string; start: Iso; end: Iso; payday: Iso };
export type NextCyclePlan = { cycle: NextCycleInfo; lines: NextCycleLine[] };

const str = (v: Cell | unknown) => (v == null ? "" : String(v));
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const AUTO_SOURCE = "Auto monthly planning";
const OPEN = ["open", "needs-review", "disputed"];

type Sched = { id: string; name: string; due: Iso | null; amount: number | null; status: string; category: string; owner: string; required: string };

function scheduleIndex(matrix: Cell[][]): Map<string, Sched> {
  const out = new Map<string, Sched>();
  for (const r of matrix.slice(1)) {
    const id = str(r[0]);
    if (!id) continue;
    out.set(id, {
      id, name: str(r[1]), due: parseSheetDate(r[2]), amount: num(r[3]), status: str(r[4]).toLowerCase(),
      category: str(r[12]), owner: str(r[13]), required: str(r[22]) === "0" ? "0" : str(r[23]),
    });
  }
  return out;
}

const tierOfCategory = (category: string) => (/tax|loan|insurance_installment/.test(category) ? "HARD" : "BILLS");

/** Budget rows of every cycle, the way `seedNextCycle` filters them before planning. */
const validRecords = (records: Cell[][]) => records.filter((r) => str(r[0]) && /^\d{4}-\d\d$/.test(str(r[1])));

export function nextCycleOf(currentCycleEnd: Iso): NextCycleInfo {
  const c = cycleFor(addDays(currentCycleEnd, 1));
  return { id: c.id, label: c.label, start: c.start, end: c.end, payday: c.pay };
}

export function nextCycleLines(input: {
  /** Last day of the current payroll cycle (the daily picture's `end`). */
  currentCycleEnd: Iso;
  budgetRecords: Cell[][];
  /** Including the header row. */
  scheduleMatrix: Cell[][];
  /** Including the header row. */
  insuranceMatrix: Cell[][];
}): NextCyclePlan {
  const cycle = nextCycleOf(input.currentCycleEnd);
  const seedCycle = cycleFor(cycle.start);
  const records = validRecords(input.budgetRecords);
  const schedule = scheduleIndex(input.scheduleMatrix);

  // 1. What payday will write. Once the cycle has a plan, seeding writes nothing
  //    and the real rows below are the whole story (no double counting).
  const projected = process.env.NEXT_PUBLIC_YOUROS_PAYDAY_RULE !== "greek-working-day" || hasCyclePlan(records, cycle.id)
    ? []
    : planCycleSeed({ records, cycle: seedCycle, scheduleMatrix: input.scheduleMatrix, insuranceMatrix: input.insuranceMatrix });
  // Amount fallback for baseline rows whose planned_eur is text ("€520,50"): the prior row it was copied from.
  const priorCycle = records.map((r) => str(r[1])).filter((x) => x < cycle.id).sort().at(-1);
  const priorAmount = new Map<string, number | null>();
  for (const r of records.filter((x) => str(x[1]) === priorCycle)) {
    const key = str(r[0]).replace(/^\d{6}-/, "").replace(/^nov-/, "");
    priorAmount.set(cycle.id.replace("-", "") + "-" + key, num(r[4]));
  }

  // 2. Rows that already exist for the next cycle come first: a hand-written row wins.
  const existing = records.filter((r) => str(r[1]) === cycle.id);
  const candidates = [
    ...existing.map((row) => ({ row, kind: "existing" as const })),
    ...projected.map((row) => ({ row, kind: "projected" as const })),
  ];

  const lines: NextCycleLine[] = [];
  for (const { row, kind } of candidates) {
    const tier = str(row[2]);
    const status = str(row[6]).toLowerCase();
    if (tier === "INCOME" || tier === "OPTIONAL" || status === "suspended") continue;
    const scheduleId = str(row[10]) || null;
    const linked = scheduleId ? schedule.get(scheduleId) : undefined;
    if (linked && (isIncomeLike(linked.id, linked.name) || linked.status === "cancelled" || linked.required === "0" || linked.status === "expected-income")) continue;
    if (!linked && isIncomeLike(str(row[0]), str(row[3]))) continue;
    // planCycleSeed writes "" when the source amount is text ("€520,50", "60,00"): read the source instead.
    let amount = num(row[4]);
    if (amount == null) amount = linked?.amount ?? priorAmount.get(str(row[0])) ?? null;
    const copied = kind === "projected" || str(row[7]) === AUTO_SOURCE;
    lines.push({
      key: str(row[0]),
      // The Schedule row names the actual instalment ("3/3"); the copied Budget line carries last cycle's name.
      title: linked && copied ? linked.name || str(row[3]) : str(row[3]),
      amount,
      due: parseSheetDate(row[5]) ?? linked?.due ?? null,
      tier,
      category: linked?.category || null,
      source: kind === "existing" || linked ? "registered" : "projected",
      scheduleId: linked ? linked.id : scheduleId,
      budgetId: kind === "existing" ? str(row[0]) : null,
      paid: status === "paid" || linked?.status === "paid",
    });
  }

  // 3. Safety de-dup on top of planCycleSeed's: same Schedule id, same name,
  //    or same due date + same known amount → one line (the first, which is the
  //    hand-written one when there is one), keeping any Schedule link.
  const merged: NextCycleLine[] = [];
  for (const line of lines) {
    // Two rows that both already exist in the Sheet, or that point at different
    // Schedule rows, are separate obligations even if they look alike: only a
    // projection may be folded into another line by name or by date + amount.
    const distinct = (m: NextCycleLine) =>
      (m.budgetId != null && line.budgetId != null) ||
      (!!m.scheduleId && !!line.scheduleId && m.scheduleId !== line.scheduleId);
    const twin = merged.find(
      (m) =>
        (line.scheduleId && m.scheduleId === line.scheduleId) ||
        (!distinct(m) &&
          ((norm(m.title) === norm(line.title) && m.tier === line.tier) ||
            (!!line.due && m.due === line.due && line.amount != null && m.amount === line.amount))),
    );
    if (!twin) {
      merged.push(line);
      continue;
    }
    // Prefer the Schedule-linked occurrence (real invoice amount and date) over a bare projection.
    if (!twin.scheduleId && line.scheduleId && twin.budgetId == null) {
      Object.assign(twin, { title: line.title, amount: line.amount ?? twin.amount, due: line.due ?? twin.due, category: line.category, source: line.source, paid: line.paid });
    }
    if (!twin.scheduleId && line.scheduleId) twin.scheduleId = line.scheduleId;
  }

  // 4. Open Schedule rows due inside the next cycle that nothing above represents.
  for (const s of schedule.values()) {
    if (!s.due || s.due < cycle.start || s.due > cycle.end) continue;
    if (!OPEN.includes(s.status) || s.required === "0") continue;
    if (isIncomeLike(s.id, s.name)) continue;
    const family = matchFamily(s.name);
    const twin = merged.find(
      (m) =>
        m.scheduleId === s.id ||
        m.key === s.id ||
        (family && matchFamily(m.title) === family) ||
        (s.amount != null && m.amount === s.amount && m.due === s.due),
    );
    if (twin) {
      if (!twin.scheduleId) twin.scheduleId = s.id;
      continue;
    }
    merged.push({
      key: s.id, title: s.name, amount: s.amount, due: s.due, tier: tierOfCategory(s.category), category: s.category || null,
      source: "registered", scheduleId: s.id, budgetId: null, paid: false,
    });
  }

  merged.sort((a, b) => {
    const x = a.due ?? "9999", y = b.due ?? "9999";
    return x < y ? -1 : x > y ? 1 : a.title.localeCompare(b.title, "el");
  });
  return { cycle, lines: merged };
}

/** The next-cycle total both the home row and the obligations tab show: open lines only, unknown never 0. */
export function nextCycleTotal(lines: NextCycleLine[]): AmountTotal {
  return sumAmounts(lines.filter((l) => !l.paid));
}

/** Convenience for the loaders: the plan from what `loadDailyRegister` already read. */
export function nextCycleFromRegister(register: Pick<DailyRegister, "picture" | "budgetRecords" | "scheduleMatrix" | "insuranceMatrix">): NextCyclePlan {
  return nextCycleLines({
    currentCycleEnd: register.picture.end,
    budgetRecords: register.budgetRecords,
    scheduleMatrix: register.scheduleMatrix,
    insuranceMatrix: register.insuranceMatrix,
  });
}
