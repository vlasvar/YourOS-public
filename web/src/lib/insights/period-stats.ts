import type { DailyRow } from "./daily-spend";
import { addDays, monthLong, monthShort, longDate, mondayOf, round2, toDate, type Iso } from "./dates";
import { periodKeys, type Period } from "./periods";

export type PeriodStat = { key: string; total: number; days: number; avg: number };

/** Port of the artifact's `periodStats` calc: total and per-day average per period key. */
export function periodStats(daily: DailyRow[]): PeriodStat[] {
  const acc = new Map<string, { key: string; total: number; days: number }>();
  for (const r of daily) {
    for (const k of periodKeys(r.date)) {
      const a = acc.get(k) ?? { key: k, total: 0, days: 0 };
      a.total += r.spent;
      a.days += 1;
      acc.set(k, a);
    }
  }
  return [...acc.values()].map((a) => ({ key: a.key, total: round2(a.total), days: a.days, avg: round2(a.total / a.days) }));
}

export type Bar = {
  key: string;
  label: string;
  /** Spent that day (daily bars) or average per day (weekly/monthly bars); null when there is no data. */
  value: number | null;
  date: Iso;
  /** Number of confirmed expenses behind the bar. */
  count: number;
  /** 7-day mean on daily views, 3-column mean on half/year; null when not live. */
  trend: number | null;
  live: boolean;
  kind: "day" | "week" | "month";
};

/** Port of the `items` construction in the artifact's `dailyChart` draw. */
export function periodBars(daily: DailyRow[], p: Period, todayAthens: Iso): Bar[] {
  const stats = new Map(periodStats(daily).map((r) => [r.key, r]));
  const byDate = new Map(daily.map((r) => [r.date, r]));
  const firstDay = daily.length ? daily[0].date : todayAthens;
  const countBetween = (from: Iso, to: Iso) => {
    let n = 0;
    for (let k = from; k <= to; k = addDays(k, 1)) n += byDate.get(k)?.count ?? 0;
    return n;
  };
  const items: Bar[] = [];
  if (p.view === "half") {
    for (let k = mondayOf(p.start); k <= p.end; k = addDays(k, 7)) {
      const st = stats.get("week:" + k);
      const e = addDays(k, 6);
      items.push({
        key: "week:" + k, date: k, value: st ? st.avg : null, count: countBetween(k, e), trend: null,
        live: !!st && k <= todayAthens && e >= firstDay, kind: "week",
        label: `${Number(k.slice(8))} ${monthShort.format(toDate(k))} – ${Number(e.slice(8))} ${monthShort.format(toDate(e))}`,
      });
    }
  } else if (p.view === "year") {
    for (let m = 0; m < 12; m++) {
      const k = `${p.start.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`;
      const st = stats.get("month:" + k.slice(0, 7));
      const l = monthLong.format(toDate(k));
      const last = new Date(Date.UTC(Number(k.slice(0, 4)), m + 1, 0)).toISOString().slice(0, 10);
      items.push({
        key: "month:" + k.slice(0, 7), date: k, value: st ? st.avg : null, count: countBetween(k, last), trend: null,
        live: !!st && k <= todayAthens, kind: "month", label: l.charAt(0).toUpperCase() + l.slice(1),
      });
    }
  } else {
    for (let k = p.start; k <= p.end; k = addDays(k, 1)) {
      const row = byDate.get(k);
      items.push({
        key: k, date: k, value: row ? row.spent : null, count: row ? row.count : 0, trend: row ? row.trend7 : null,
        live: !!row && k <= todayAthens, kind: "day", label: (k === todayAthens ? "Today, " : "") + longDate(k),
      });
    }
    return items;
  }
  items.forEach((it, i) => {
    const win = items.slice(Math.max(0, i - 2), i + 1).filter((x) => x.live);
    it.trend = it.live && win.length ? win.reduce((a, x) => a + (x.value ?? 0), 0) / win.length : null;
  });
  return items;
}
