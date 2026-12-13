import type { DailyRow } from "./daily-spend";
import { addDays, mondayOf, round2, toDate, type Iso } from "./dates";
import type { PeriodStat } from "./period-stats";

export type Direction = "lower" | "higher" | "similar" | null;
export type CompareRow = {
  id: "trend" | "month" | "week";
  a: number | null;
  b: number | null;
  dir: Direction;
  aLabel: string;
  bLabel: string;
};

/** ±10% band; null when either side is missing or the base is 0. */
export const direction = (a: number | null, b: number | null): Direction =>
  a == null || b == null || b === 0 ? null : a < b * 0.9 ? "lower" : a > b * 1.1 ? "higher" : "similar";

/** Port of the artifact's `compare` calc. The trend row is omitted when there is no daily data. */
export function compare(daily: DailyRow[], stats: PeriodStat[], todayAthens: Iso): CompareRow[] {
  const out: CompareRow[] = [];
  if (daily.length) {
    const last = daily.slice(-28);
    const a = round2(last.reduce((s, r) => s + r.spent, 0) / last.length);
    const b = round2(daily.reduce((s, r) => s + r.spent, 0) / daily.length);
    out.push({ id: "trend", a, b, dir: direction(a, b), aLabel: "Last 4 weeks", bLabel: `All ${Math.ceil(daily.length / 7)} weeks` });
  }
  const avg = (k: string) => stats.find((x) => x.key === k)?.avg ?? null;
  const t = toDate(todayAthens);
  const m0 = "month:" + todayAthens.slice(0, 7);
  const m1 = "month:" + new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
  out.push({ id: "month", a: avg(m0), b: avg(m1), dir: direction(avg(m0), avg(m1)), aLabel: "This month", bLabel: "Previous month" });
  const w0 = "week:" + mondayOf(todayAthens);
  const w1 = "week:" + addDays(mondayOf(todayAthens), -7);
  out.push({ id: "week", a: avg(w0), b: avg(w1), dir: direction(avg(w0), avg(w1)), aLabel: "This week", bLabel: "Previous week" });
  return out;
}
