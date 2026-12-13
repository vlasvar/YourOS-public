/**
 * Thin wrapper over the home screen's chart model (`summary/chart-model.ts`,
 * imported, not forked) that adds the `metric=count` capability: the same
 * bars, average and trend, but for the number of purchases instead of euros.
 */
import type { ScrubBar } from "@/components/glass/scrub-chart";
import type { PeriodModel } from "@/components/summary/chart-model";
import type { DailyRow } from "@/lib/insights/daily-spend";
import { round2 } from "@/lib/insights/dates";
import { barRange, type SpendingMetric } from "@/lib/spending-model";

export type Metric = SpendingMetric;

export type MetricSeries = {
  bars: ScrubBar[];
  trend: (number | null)[];
  average: number | null;
  total: number | null;
};

const plural = (n: number) => `${n} ${n === 1 ? "transaction" : "transactions"}`;

export function metricSeries(model: PeriodModel, daily: DailyRow[], metric: Metric): MetricSeries {
  if (metric === "amount") return { bars: model.bars, trend: model.trend, average: model.average, total: model.total };

  const index = new Map(daily.map((r, i) => [r.date, i]));
  // Days with data in a range (the denominator of every "per day" figure, as periodStats uses).
  const daysIn = (start: string, end: string) => daily.filter((r) => r.date >= start && r.date <= end).length;

  const values: (number | null)[] = model.items.map((it) => {
    if (!it.live) return null;
    if (it.kind === "day") return it.count;
    const { start, end } = barRange(it.key, it.date);
    const days = daysIn(start, end);
    return days ? round2(it.count / days) : null;
  });

  let trend: (number | null)[];
  if (model.kind === "day") {
    trend = model.items.map((it) => {
      const i = index.get(it.date);
      if (!it.live || i == null) return null;
      const win = daily.slice(Math.max(0, i - 6), i + 1);
      return round2(win.reduce((a, r) => a + r.count, 0) / win.length);
    });
  } else {
    trend = values.map((v, i) => {
      if (v == null) return null;
      const win = values.slice(Math.max(0, i - 2), i + 1).filter((x): x is number => x != null);
      return win.length ? round2(win.reduce((a, x) => a + x, 0) / win.length) : null;
    });
  }

  const p = model.period;
  const inPeriod = daily.filter((r) => r.date >= p.start && r.date <= p.end);
  const total = inPeriod.length ? inPeriod.reduce((a, r) => a + r.count, 0) : null;
  const average = total != null ? round2(total / inPeriod.length) : null;

  const bars: ScrubBar[] = model.items.map((it, i) => ({
    key: it.key,
    date: it.date,
    label: it.label,
    value: values[i],
    detail: it.live ? plural(it.count) : undefined,
  }));
  return { bars, trend, average, total };
}
