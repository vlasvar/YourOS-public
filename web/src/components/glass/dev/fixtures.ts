/**
 * Synthetic data for /dev/glass. Nothing here is real: amounts come from a
 * seeded generator, merchants are invented.
 */
import { addDays } from "../scrub-geometry";
import { formatLongDate, formatMonthShort } from "../format";
import type { ScrubBar } from "../scrub-chart";
import { dateFormat } from "@/lib/locale";

export const FIXTURE_TODAY = "2026-11-14";
const FIRST_DAY = "2026-01-05";

export type FixtureDay = { date: string; spent: number; count: number; maxAmount: number | null; maxWhat: string; trend7: number };

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const SHOPS = ["Corner Bakery", "Supermarket A", "Square Café", "Roadside Fuel", "Central Pharmacy", "Bookshop", "Harbour Taverna"];

export const DAILY: FixtureDay[] = (() => {
  const rnd = seeded(42);
  const out: FixtureDay[] = [];
  for (let d = FIRST_DAY; d <= FIXTURE_TODAY; d = addDays(d, 1)) {
    const quiet = rnd() < 0.18;
    const count = quiet ? 0 : 1 + Math.floor(rnd() * 5);
    let spent = 0;
    let max = 0;
    let what = "";
    for (let k = 0; k < count; k++) {
      const amount = Math.round((3 + rnd() * rnd() * 70) * 100) / 100;
      spent += amount;
      if (amount > max) {
        max = amount;
        what = SHOPS[Math.floor(rnd() * SHOPS.length)];
      }
    }
    out.push({ date: d, spent: Math.round(spent * 100) / 100, count, maxAmount: count ? max : null, maxWhat: what, trend7: 0 });
  }
  out.forEach((r, i) => {
    const win = out.slice(Math.max(0, i - 6), i + 1);
    r.trend7 = Math.round((win.reduce((a, x) => a + x.spent, 0) / win.length) * 100) / 100;
  });
  return out;
})();

const byDate = new Map(DAILY.map((r) => [r.date, r]));

export type View = "week" | "month" | "cycle" | "half" | "year";

export const VIEW_OPTIONS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "cycle", label: "Cycle" },
  { value: "half", label: "6 Months" },
  { value: "year", label: "Year" },
] as const satisfies readonly { value: View; label: string }[];

export const NOW_LABEL: Record<View, string> = {
  week: "Current week",
  month: "Current month",
  cycle: "Current cycle",
  half: "Current half-year",
  year: "This year",
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const monLong = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type Period = { view: View; start: string; end: string; label: string };

/** The artifact's vd.period. */
export function period(view: View, anchor: string): Period {
  const d = utc(anchor);
  if (view === "week") {
    const s = addDays(anchor, -((d.getUTCDay() + 6) % 7));
    const e = addDays(s, 6);
    return { view, start: s, end: e, label: `${Number(s.slice(8))} ${formatMonthShort(s)} – ${Number(e.slice(8))} ${formatMonthShort(e)}` };
  }
  if (view === "month") {
    const s = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
    const e = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
    return { view, start: iso(s), end: iso(e), label: cap(monLong.format(s)) };
  }
  if (view === "half") {
    const h = d.getUTCMonth() < 6 ? 0 : 6;
    const s = iso(new Date(Date.UTC(d.getUTCFullYear(), h, 1)));
    const e = iso(new Date(Date.UTC(d.getUTCFullYear(), h + 6, 0)));
    return { view, start: s, end: e, label: `${formatMonthShort(s)} – ${formatMonthShort(e)} ${d.getUTCFullYear()}` };
  }
  if (view === "year") {
    const y = d.getUTCFullYear();
    return { view, start: `${y}-01-01`, end: `${y}-12-31`, label: String(y) };
  }
  const s = iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - (d.getUTCDate() < 25 ? 1 : 0), 25)));
  const sd = utc(s);
  const e = iso(new Date(Date.UTC(sd.getUTCFullYear(), sd.getUTCMonth() + 1, 24)));
  return { view: "cycle", start: s, end: e, label: `25 ${formatMonthShort(s)} – 24 ${formatMonthShort(e)}` };
}

/** The artifact's vd.shift. */
export function shift(view: View, anchor: string, n: number): string {
  const d = utc(anchor);
  if (view === "week") d.setUTCDate(d.getUTCDate() + 7 * n);
  else if (view === "month") {
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + n);
  } else if (view === "half") {
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 6 * n);
  } else if (view === "year") {
    d.setUTCDate(1);
    d.setUTCFullYear(d.getUTCFullYear() + n);
  } else {
    d.setUTCDate(25);
    d.setUTCMonth(d.getUTCMonth() + n);
  }
  return iso(d);
}

function avgOver(from: string, to: string): { total: number; days: number; avg: number } | null {
  let total = 0;
  let days = 0;
  for (let k = from; k <= to; k = addDays(k, 1)) {
    const r = byDate.get(k);
    if (r) {
      total += r.spent;
      days += 1;
    }
  }
  return days ? { total: Math.round(total * 100) / 100, days, avg: Math.round((total / days) * 100) / 100 } : null;
}

export type ChartModel = {
  bars: ScrubBar[];
  trend: (number | null)[];
  average: number | null;
  total: number | null;
  kind: "day" | "week" | "month";
};

/** Builds the bars for a period like the artifact's dailyChart. */
export function chartModel(p: Period): ChartModel {
  const stats = avgOver(p.start, p.end);
  if (p.view === "half" || p.view === "year") {
    const bars: ScrubBar[] = [];
    if (p.view === "half") {
      const s0 = addDays(p.start, -((utc(p.start).getUTCDay() + 6) % 7));
      for (let k = s0; k <= p.end; k = addDays(k, 7)) {
        const st = avgOver(k, addDays(k, 6));
        const e = addDays(k, 6);
        bars.push({ key: `week:${k}`, date: k, value: st && k <= FIXTURE_TODAY ? st.avg : null, label: `${Number(k.slice(8))} ${formatMonthShort(k)} – ${Number(e.slice(8))} ${formatMonthShort(e)}` });
      }
    } else {
      for (let m = 0; m < 12; m++) {
        const k = `${p.start.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`;
        const e = iso(new Date(Date.UTC(Number(k.slice(0, 4)), m + 1, 0)));
        const st = avgOver(k, e);
        bars.push({ key: `month:${k.slice(0, 7)}`, date: k, value: st && k <= FIXTURE_TODAY ? st.avg : null, label: cap(monLong.format(utc(k))) });
      }
    }
    const trend = bars.map((b, i) => {
      if (b.value == null) return null;
      const win = bars.slice(Math.max(0, i - 2), i + 1).filter((x) => x.value != null);
      return win.reduce((a, x) => a + (x.value as number), 0) / win.length;
    });
    return { bars, trend, average: stats?.avg ?? null, total: stats?.total ?? null, kind: p.view === "half" ? "week" : "month" };
  }
  const bars: ScrubBar[] = [];
  const trend: (number | null)[] = [];
  for (let k = p.start; k <= p.end; k = addDays(k, 1)) {
    const r = byDate.get(k);
    bars.push({
      key: k,
      date: k,
      value: r ? r.spent : null,
      label: (k === FIXTURE_TODAY ? "Today, " : "") + formatLongDate(k),
      detail: r ? `${r.count} ${r.count === 1 ? "transaction" : "transactions"}` : undefined,
    });
    trend.push(r ? r.trend7 : null);
  }
  return { bars, trend, average: stats?.avg ?? null, total: stats?.total ?? null, kind: "day" };
}

export function dayRow(date: string): FixtureDay | undefined {
  return byDate.get(date);
}

/** Weekly averages for the Τάσεις card. */
export const WEEKS = (() => {
  const out: { key: string; value: number }[] = [];
  for (let k = FIRST_DAY; k <= FIXTURE_TODAY; k = addDays(k, 7)) {
    const st = avgOver(k, addDays(k, 6));
    if (st) out.push({ key: `week:${k}`, value: st.avg });
  }
  return out;
})();

export const TREND_COMPARE = (() => {
  const last = DAILY.slice(-28);
  const a = Math.round((last.reduce((s, r) => s + r.spent, 0) / last.length) * 100) / 100;
  const b = Math.round((DAILY.reduce((s, r) => s + r.spent, 0) / DAILY.length) * 100) / 100;
  return { a, b, dir: a < b * 0.9 ? ("lower" as const) : a > b * 1.1 ? ("higher" as const) : ("similar" as const) };
})();

export const MONTH_COMPARE = { current: avgOver("2026-11-01", FIXTURE_TODAY)?.avg ?? null, previous: avgOver("2026-10-01", "2026-10-31")?.avg ?? null };
export const WEEK_COMPARE = { current: avgOver("2026-11-09", FIXTURE_TODAY)?.avg ?? null, previous: avgOver("2026-11-02", "2026-11-08")?.avg ?? null };

export function direction(a: number | null, b: number | null) {
  if (a == null || b == null || b === 0) return null;
  return a < b * 0.9 ? ("lower" as const) : a > b * 1.1 ? ("higher" as const) : ("similar" as const);
}

/** Edge-case bar sets for the stress section. */
export function edgeBars(kind: "single" | "zero" | "year"): ScrubBar[] {
  if (kind === "single") return [{ key: FIXTURE_TODAY, date: FIXTURE_TODAY, value: 18.4, label: formatLongDate(FIXTURE_TODAY) }];
  if (kind === "zero") {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays("2026-11-09", i);
      return { key: d, date: d, value: 0, label: formatLongDate(d) };
    });
  }
  const rnd = seeded(7);
  return Array.from({ length: 365 }, (_, i) => {
    const d = addDays("2025-11-15", i);
    return { key: d, date: d, value: Math.round(rnd() * rnd() * 9000) / 100, label: formatLongDate(d) };
  });
}
