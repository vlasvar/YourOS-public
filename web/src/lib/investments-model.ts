/**
 * Pure model of the Επενδύσεις screen. Input is the two raw Sheet matrices
 * (`Portfolio`, `Portfolio_Log`, header in row 0) or the typed rows they parse
 * to; output is plain, serialisable data. Unknown stays `null` and renders "—";
 * an unknown is never counted as 0.
 */
import { evidenceOf, type Evidence } from "@/lib/browse-model";
import { addDays, round2, type Iso } from "@/lib/insights/dates";
import { num, parseSheetDate } from "@/lib/insights/obligation-buckets";

/* ------------------------------------------------------------------ rows */

export type PortfolioPosition = {
  ticker: string;
  name: string | null;
  type: string | null;
  platform: string | null;
  currency: string | null;
  quantity: number | null;
  avgCost: number | null;
  costBasisEur: number | null;
  opened: Iso | null;
  status: string | null;
  lastUpdated: Iso | null;
  notes: string | null;
};

export type PortfolioLogRow = {
  date: Iso;
  ticker: string;
  quantity: number | null;
  price: number | null;
  currency: string | null;
  fxToEur: number | null;
  valueEur: number | null;
  costBasisEur: number | null;
  source: string | null;
  note: string | null;
};

const text = (v: unknown): string | null => {
  const s = String(v ?? "").trim();
  return s ? s : null;
};
const tickerOf = (v: unknown): string | null => text(v)?.toUpperCase() ?? null;

/** `Portfolio`!A1:L200, header in row 0. Rows without a ticker are skipped. */
export function parsePortfolioRows(values: readonly (readonly unknown[])[]): PortfolioPosition[] {
  const seen = new Set<string>();
  const out: PortfolioPosition[] = [];
  for (const r of values.slice(1)) {
    const ticker = tickerOf(r[0]);
    if (!ticker || seen.has(ticker)) continue;
    seen.add(ticker);
    out.push({
      ticker,
      name: text(r[1]),
      type: text(r[2]),
      platform: text(r[3]),
      currency: text(r[4]),
      quantity: num(r[5]),
      avgCost: num(r[6]),
      costBasisEur: num(r[7]),
      opened: parseSheetDate(r[8]),
      status: text(r[9]),
      lastUpdated: parseSheetDate(r[10]),
      notes: text(r[11]),
    });
  }
  return out;
}

/** `Portfolio_Log`!A1:J5000, header in row 0. Rows without a ticker or a readable date are skipped; the last row of a (date, ticker) pair wins. */
export function parseLogRows(values: readonly (readonly unknown[])[]): PortfolioLogRow[] {
  const byKey = new Map<string, PortfolioLogRow>();
  for (const r of values.slice(1)) {
    const date = parseSheetDate(r[0]);
    const ticker = tickerOf(r[1]);
    if (!date || !ticker) continue;
    byKey.set(`${date}|${ticker}`, {
      date,
      ticker,
      quantity: num(r[2]),
      price: num(r[3]),
      currency: text(r[4]),
      fxToEur: num(r[5]),
      valueEur: num(r[6]),
      costBasisEur: num(r[7]),
      source: text(r[8]),
      note: text(r[9]),
    });
  }
  return [...byKey.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ticker < b.ticker ? -1 : 1));
}

/* ----------------------------------------------------------------- model */

const CLOSED = /closed|sold|κλειστ|πουλ|εξοφλ/i;
export const isClosed = (status: string | null): boolean => (status ? CLOSED.test(status) : false);

export type DayPoint = {
  date: Iso;
  /** Sum of the Value EUR of the rows logged that day; null when none has a value. Only comparable when `complete`. */
  value: number | null;
  /** Sum of the Cost Basis EUR; null when any logged row has none (a partial sum is not a cost). */
  cost: number | null;
  gain: number | null;
  gainPct: number | null;
  /** Every position that is open that day has a row with a value. An incomplete day is a gap, not a dip. */
  complete: boolean;
  /** Tickers that were open but missing, or logged without a value. */
  missing: string[];
};

export type PositionRow = PortfolioPosition & {
  open: boolean;
  /** Latest logged quantity, else the Portfolio quantity. */
  latestQuantity: number | null;
  latestValue: number | null;
  /** Day of the latest log row of this position. */
  valueDate: Iso | null;
  cost: number | null;
  gain: number | null;
  gainPct: number | null;
  /** Last ≤30 log rows of this position, newest first. */
  recent: PortfolioLogRow[];
};

export type InvestmentsModel = {
  positions: PositionRow[];
  series: DayPoint[];
  /** Day of the latest log row of any position. */
  asOf: Iso | null;
  /** Staleness of `asOf` (3 days → εκτίμηση, 7 → παλιό); null without a log. */
  evidence: Evidence | null;
  /** Latest COMPLETE day: the headline. */
  headline: DayPoint | null;
  incompleteDays: number;
  /** Open positions listed in Portfolio. */
  openCount: number;
  hasPositions: boolean;
  hasLog: boolean;
};

const gainOf = (value: number | null, cost: number | null): { gain: number | null; gainPct: number | null } => {
  if (value === null || cost === null) return { gain: null, gainPct: null };
  const gain = round2(value - cost);
  return { gain, gainPct: cost > 0 ? Math.round(((value - cost) / cost) * 10_000) / 100 : null };
};

const sum = (values: number[]): number => round2(values.reduce((a, v) => a + v, 0));

export function investmentsModel(positions: PortfolioPosition[], log: PortfolioLogRow[], today: Iso): InvestmentsModel {
  const byDate = new Map<Iso, PortfolioLogRow[]>();
  for (const row of log) byDate.set(row.date, [...(byDate.get(row.date) ?? []), row]);

  const required = (date: Iso) =>
    positions.filter((p) => !isClosed(p.status) && (p.opened === null || p.opened <= date)).map((p) => p.ticker);

  const series: DayPoint[] = [...byDate.keys()]
    .sort()
    .map((date) => {
      const rows = byDate.get(date) as PortfolioLogRow[];
      const withValue = rows.filter((r) => r.valueEur !== null);
      const missing = [
        ...required(date).filter((t) => !withValue.some((r) => r.ticker === t)),
        ...rows.filter((r) => r.valueEur === null && !required(date).includes(r.ticker)).map((r) => r.ticker),
      ];
      const value = withValue.length ? sum(withValue.map((r) => r.valueEur as number)) : null;
      const cost = rows.every((r) => r.costBasisEur !== null) ? sum(rows.map((r) => r.costBasisEur as number)) : null;
      const complete = missing.length === 0 && withValue.length > 0;
      return { date, value, cost, ...(complete ? gainOf(value, cost) : { gain: null, gainPct: null }), complete, missing };
    });

  const latestBy = new Map<string, PortfolioLogRow>();
  for (const row of log) latestBy.set(row.ticker, row);

  const rows: PositionRow[] = positions.map((p) => {
    const latest = latestBy.get(p.ticker) ?? null;
    const value = latest ? latest.valueEur : null;
    const cost = latest ? (latest.costBasisEur ?? p.costBasisEur) : p.costBasisEur;
    return {
      ...p,
      open: !isClosed(p.status),
      latestQuantity: latest?.quantity ?? p.quantity,
      latestValue: value,
      valueDate: latest?.date ?? null,
      cost,
      ...gainOf(value, cost),
      recent: log.filter((r) => r.ticker === p.ticker).slice(-30).reverse(),
    };
  });

  const asOf = series.length ? series[series.length - 1].date : null;
  const headline = [...series].reverse().find((d) => d.complete) ?? null;
  return {
    positions: rows,
    series,
    asOf,
    evidence: asOf ? evidenceOf(asOf, today) : null,
    headline,
    incompleteDays: series.filter((d) => !d.complete).length,
    openCount: rows.filter((r) => r.open).length,
    hasPositions: positions.length > 0,
    hasLog: log.length > 0,
  };
}

/* ----------------------------------------------------------------- chart */

export type ChartPoint = {
  key: string;
  date: Iso;
  label: string;
  /** Value of the last complete day in the bucket; null = gap (no complete day, or no data). */
  value: number | null;
  cost: number | null;
  gain: number | null;
  /** The day the figures belong to (the last complete day in a weekly / monthly bucket). */
  day: Iso | null;
  /** A day (or bucket) exists in the log but is incomplete. */
  incomplete: boolean;
  /** The bucket lies after today. */
  future: boolean;
};

/**
 * One bar per day (week / month views) or per week / month (half / year), from
 * the daily series. A bucket's figure is its last COMPLETE day; a bucket whose
 * logged days are all incomplete is a gap flagged `incomplete`.
 */
export function chartPoints(
  series: DayPoint[],
  view: "week" | "month" | "half" | "year",
  start: Iso,
  end: Iso,
  today: Iso,
  labelOf: (key: string, date: Iso) => string,
): ChartPoint[] {
  const byDate = new Map(series.map((d) => [d.date, d]));
  const make = (key: string, date: Iso, from: Iso, to: Iso): ChartPoint => {
    const days = series.filter((d) => d.date >= from && d.date <= to && d.date <= today);
    const last = [...days].reverse().find((d) => d.complete) ?? null;
    return {
      key,
      date,
      label: labelOf(key, date),
      value: last?.value ?? null,
      cost: last?.cost ?? null,
      gain: last?.gain ?? null,
      day: last?.date ?? null,
      incomplete: !last && days.length > 0,
      future: from > today,
    };
  };
  const out: ChartPoint[] = [];
  if (view === "half") {
    const monday = (iso: Iso) => addDays(iso, -((new Date(iso + "T00:00:00Z").getUTCDay() + 6) % 7));
    for (let k = monday(start); k <= end; k = addDays(k, 7)) out.push(make(`week:${k}`, k, k, addDays(k, 6)));
  } else if (view === "year") {
    for (let m = 0; m < 12; m++) {
      const k = `${start.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`;
      const last = new Date(Date.UTC(Number(k.slice(0, 4)), m + 1, 0)).toISOString().slice(0, 10);
      out.push(make(`month:${k.slice(0, 7)}`, k, k, last));
    }
  } else {
    for (let k = start; k <= end; k = addDays(k, 1)) {
      const d = byDate.get(k);
      out.push({
        key: k,
        date: k,
        label: labelOf(k, k),
        value: d?.complete && k <= today ? d.value : null,
        cost: d?.complete && k <= today ? d.cost : null,
        gain: d?.complete && k <= today ? d.gain : null,
        day: d?.complete && k <= today ? k : null,
        incomplete: !!d && !d.complete && k <= today,
        future: k > today,
      });
    }
  }
  return out;
}
