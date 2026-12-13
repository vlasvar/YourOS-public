/**
 * Client-side period maths for the Έξοδα card: the artifact's `curPeriod`,
 * `selectedDay` and `dailyChart` item construction, on top of the pure
 * insights functions (no server-only code).
 */
import type { ScrubBar } from "@/components/glass/scrub-chart";
import type { DailyRow } from "@/lib/insights/daily-spend";
import type { Iso } from "@/lib/insights/dates";
import { periodBars, type Bar, type PeriodStat } from "@/lib/insights/period-stats";
import { period, type Period, type PeriodView } from "@/lib/insights/periods";

export const VIEW_OPTIONS = [
  { value: "week", label: "Week", shortLabel: "Wk" },
  { value: "month", label: "Month", shortLabel: "Month" },
  { value: "cycle", label: "Cycle", shortLabel: "Cycle" },
  { value: "half", label: "6 Months", shortLabel: "6M" },
  { value: "year", label: "Year", shortLabel: "Year" },
] as const satisfies readonly { value: PeriodView; label: string; shortLabel: string }[];

export const NOW_LABEL: Record<PeriodView, string> = {
  week: "Current week",
  month: "Current month",
  cycle: "Current cycle",
  half: "Current half-year",
  year: "This year",
};

export const trendLegend = (view: PeriodView) =>
  view === "half" || view === "year" ? "Trend: average of the last 3 columns" : "Trend: average of the last 7 days";

export type PeriodModel = {
  period: Period;
  current: Period;
  isCurrent: boolean;
  /** Raw insight bars (count, kind, live). */
  items: Bar[];
  /** What ScrubChart draws: only live bars carry a value. */
  bars: ScrubBar[];
  trend: (number | null)[];
  average: number | null;
  total: number | null;
  kind: "day" | "week" | "month";
};

const plural = (n: number) => `${n} ${n === 1 ? "transaction" : "transactions"}`;

export function periodModel(daily: DailyRow[], stats: PeriodStat[], view: PeriodView, anchor: Iso | null, today: Iso): PeriodModel {
  const p = period(view, anchor ?? today);
  const current = period(view, today);
  const items = periodBars(daily, p, today);
  const stat = stats.find((s) => s.key === p.key) ?? null;
  const bars: ScrubBar[] = items.map((it) => ({
    key: it.key,
    date: it.date,
    label: it.label,
    value: it.live && it.value != null ? it.value : null,
    detail: it.live ? plural(it.count) : undefined,
  }));
  return {
    period: p,
    current,
    isCurrent: p.key === current.key,
    items,
    bars,
    trend: items.map((it) => (it.live ? it.trend : null)),
    average: stat?.avg ?? null,
    total: stat?.total ?? null,
    kind: view === "half" ? "week" : view === "year" ? "month" : "day",
  };
}

/**
 * The artifact's `selectedDay()`: the chosen day if it is inside the period,
 * elapsed and recorded; otherwise the latest day of the period with spending;
 * otherwise its last elapsed day.
 */
export function selectedDay(daily: DailyRow[], p: Period, today: Iso, chosen: Iso | null): Iso {
  const inPeriod = (iso: Iso) => iso >= p.start && iso <= p.end && iso <= today;
  if (chosen && inPeriod(chosen) && daily.some((r) => r.date === chosen)) return chosen;
  const candidates = daily.filter((r) => inPeriod(r.date));
  const withSpend = [...candidates].reverse().find((r) => r.count > 0);
  if (withSpend) return withSpend.date;
  return candidates.length ? candidates[candidates.length - 1].date : p.end < today ? p.end : today;
}
