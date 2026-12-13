/**
 * Pure layout maths for <ScrubChart/>, ported from the artifact's d3 code
 * (scaleLinear().nice().ticks(3), scaleBand with paddingInner .25/.32 and
 * paddingOuter .15). Horizontal positions are fractions of the plot width so
 * the chart can be server-rendered with percentage coordinates and never
 * measured.
 */

import { formatMonthShort, formatWeekdayShort } from "./format";

export type ChartView = "week" | "month" | "cycle" | "half" | "year" | "day";

export const CHART_HEIGHT = 250;
export const MARGIN = { top: 10, bottom: 26 } as const;

const e10 = Math.sqrt(50);
const e5 = Math.sqrt(10);
const e2 = Math.sqrt(2);

/** d3-array tickIncrement. Negative values encode 1/x for steps below 1. */
export function tickIncrement(start: number, stop: number, count: number): number {
  const step = (stop - start) / Math.max(0, count);
  const power = Math.floor(Math.log10(step));
  const error = step / 10 ** power;
  const factor = error >= e10 ? 10 : error >= e5 ? 5 : error >= e2 ? 2 : 1;
  return power >= 0 ? factor * 10 ** power : -(10 ** -power) / factor;
}

/** d3 scaleLinear().domain([0, max]).nice() (default count 10). */
export function niceMax(max: number): number {
  let start = 0;
  let stop = max;
  let prestep: number | undefined;
  for (let iter = 0; iter < 10; iter++) {
    const step = tickIncrement(start, stop, 10);
    if (step === prestep) break;
    if (step > 0) {
      start = Math.floor(start / step) * step;
      stop = Math.ceil(stop / step) * step;
    } else if (step < 0) {
      start = Math.ceil(start * step) / step;
      stop = Math.floor(stop * step) / step;
    } else break;
    prestep = step;
  }
  return stop;
}

/** d3 ticks(0, max, count). */
export function ticks(max: number, count = 3): number[] {
  if (!(max > 0)) return [0];
  const inc = tickIncrement(0, max, count);
  const out: number[] = [];
  if (inc > 0) {
    const i1 = Math.floor(max / inc);
    for (let i = 0; i <= i1; i++) out.push(round(i * inc));
  } else if (inc < 0) {
    const i1 = Math.floor(max * -inc);
    for (let i = 0; i <= i1; i++) out.push(round(i / -inc));
  }
  return out;
}

function round(n: number) {
  return Math.round(n * 1e9) / 1e9;
}

/** The y domain top: max live value × 1.1, niced; 10 when there is nothing above 0. */
export function yDomainMax(values: readonly (number | null)[]): number {
  const max = Math.max(0, ...values.map((v) => (v != null && Number.isFinite(v) ? v : 0)));
  return niceMax(max * 1.1 || 10);
}

export function yScale(domainMax: number) {
  const y0 = CHART_HEIGHT - MARGIN.bottom;
  const span = y0 - MARGIN.top;
  return (v: number) => y0 - (Math.max(v, 0) / domainMax) * span;
}

export type BandLayout = {
  step: number;
  bandwidth: number;
  paddingInner: number;
  paddingOuter: number;
  /** Left edge of bar i, as a fraction of the plot width. */
  x: (i: number) => number;
  /** The gap centre before bar i (where the artifact draws dotted boundaries). */
  boundary: (i: number) => number;
  /** Nearest band index for a fractional pointer position. */
  indexAt: (fraction: number) => number;
};

/** d3 scaleBand().range([0, 1]).paddingInner(n > 12 ? .25 : .32).paddingOuter(.15). */
export function bandLayout(n: number): BandLayout {
  const paddingInner = n > 12 ? 0.25 : 0.32;
  const paddingOuter = 0.15;
  const step = 1 / Math.max(1, n - paddingInner + paddingOuter * 2);
  const bandwidth = step * (1 - paddingInner);
  const offset = (1 - step * (n - paddingInner)) / 2; // align .5
  const x = (i: number) => offset + i * step;
  return {
    step,
    bandwidth,
    paddingInner,
    paddingOuter,
    x,
    boundary: (i) => x(i) - (step * paddingInner) / 2,
    indexAt: (fraction) => Math.min(Math.max(Math.round((fraction - offset - bandwidth / 2) / step), 0), Math.max(n - 1, 0)),
  };
}

/** Snap to `index` if it is live, else to the nearest live index (ties go left). */
export function nearestLive(index: number, live: readonly number[]): number | null {
  if (!live.length) return null;
  let best = live[0];
  for (const candidate of live) {
    if (candidate === index) return candidate;
    if (Math.abs(candidate - index) < Math.abs(best - index)) best = candidate;
  }
  return best;
}

export type Mark = { index: number; text: string };

type MarkBar = { date: string; tick?: string | null };

/**
 * X labels and dotted verticals, placed as the artifact places them:
 * week → every weekday; year → every month; half → the first week of each
 * month (labelled with the month its Sunday falls in); otherwise Mondays and
 * the first bar, labelled with the day number. A bar's own `tick` wins
 * (`null` suppresses it).
 */
export function chartMarks(bars: readonly MarkBar[], view: ChartView = "day"): Mark[] {
  const out: Mark[] = [];
  bars.forEach((bar, i) => {
    if (bar.tick !== undefined) {
      if (bar.tick !== null) out.push({ index: i, text: bar.tick });
      return;
    }
    const date = bar.date;
    if (view === "week") {
      out.push({ index: i, text: formatWeekdayShort(date) });
    } else if (view === "year") {
      out.push({ index: i, text: formatMonthShort(date).slice(0, 3) });
    } else if (view === "half") {
      const prev = bars[i - 1];
      if (!prev || prev.date.slice(5, 7) !== date.slice(5, 7)) out.push({ index: i, text: formatMonthShort(addDays(date, 6)) });
    } else {
      const day = new Date(`${date}T00:00:00Z`);
      if (i === 0 || day.getUTCDay() === 1) out.push({ index: i, text: String(Number(date.slice(8, 10))) });
    }
  });
  return out;
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Percentage string for SVG attributes. */
export function pct(fraction: number): string {
  return `${(fraction * 100).toFixed(4)}%`;
}
