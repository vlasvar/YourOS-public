/** Synthetic demo data for the insights layer. Nothing here is real. */
import { addDays, toDate, type Iso } from "./dates";

export type DemoDebt = { id: string; name: string; currentBalance: number | null; monthlyPayment: number | null };

export const demoDebts: DemoDebt[] = [
  { id: "demo-debt-1", name: "Demo home loan", currentBalance: 48_250, monthlyPayment: 410 },
  { id: "demo-debt-2", name: "Demo car loan", currentBalance: 6_400.5, monthlyPayment: 185 },
  { id: "demo-debt-3", name: "Demo store card", currentBalance: null, monthlyPayment: null },
];

export type DemoDriveFile = { id: string; name: string; modifiedTime: string; createdTime: string };

const isWeekend = (iso: Iso) => [0, 6].includes(toDate(iso).getUTCDay());

/** Statement files for the last `count` working days up to the day before `todayAthens`, newest first. */
export function demoStatementFiles(todayAthens: Iso, count = 6): DemoDriveFile[] {
  const files: DemoDriveFile[] = [];
  let day = addDays(todayAthens, -1);
  while (files.length < count) {
    if (!isWeekend(day)) {
      const arrived = addDays(day, 1) + "T07:30:00.000Z";
      files.push({ id: `demo-file-${day}`, name: `DEMO_STATEMENT_${day}_synthetic.csv`, modifiedTime: arrived, createdTime: arrived });
    }
    day = addDays(day, -1);
  }
  return files;
}

/* ---------------------------------------------------------------- portfolio */

export type DemoPortfolioPosition = {
  ticker: string; name: string; type: string; platform: string; currency: string;
  quantity: number; avgCost: number; costBasisEur: number; opened: Iso; status: string; lastUpdated: Iso; notes: string | null;
};
export type DemoPortfolioLogRow = {
  date: Iso; ticker: string; quantity: number; price: number | null; currency: string; fxToEur: number;
  valueEur: number | null; costBasisEur: number; source: string; note: string | null;
};

/** mulberry32: a tiny seeded generator so the demo series is the same on every render. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Synthetic portfolio: three invented positions, ~90 daily rows each up to
 * today, one position opened part-way through, one day with a missing price.
 */
export function demoPortfolio(todayAthens: Iso): { positions: DemoPortfolioPosition[]; log: DemoPortfolioLogRow[] } {
  const defs = [
    { ticker: "DEMO-ETF", name: "Demo World ETF", type: "ETF", qty: 12, start: 84, open: -120, seed: 11 },
    { ticker: "DEMO-STK", name: "Demo Tech Stock", type: "Μετοχή", qty: 5, start: 62, open: -45, seed: 22 },
    { ticker: "DEMO-BND", name: "Demo Bond Fund", type: "Ομόλογα", qty: 30, start: 9.8, open: -120, seed: 33 },
  ];
  const positions: DemoPortfolioPosition[] = [];
  const log: DemoPortfolioLogRow[] = [];
  for (const d of defs) {
    const rnd = seeded(d.seed);
    const opened = addDays(todayAthens, d.open);
    const avg = Math.round(d.start * 100) / 100;
    let price = d.start;
    const first = addDays(todayAthens, Math.max(d.open, -89));
    for (let day = first; day <= todayAthens; day = addDays(day, 1)) {
      price = Math.max(1, price * (1 + (rnd() - 0.47) * 0.018));
      const missing = d.ticker === "DEMO-STK" && day === addDays(todayAthens, -20);
      const cost = Math.round(d.qty * avg * 100) / 100;
      log.push({
        date: day, ticker: d.ticker, quantity: d.qty, price: missing ? null : Math.round(price * 100) / 100, currency: "EUR", fxToEur: 1,
        valueEur: missing ? null : Math.round(d.qty * price * 100) / 100, costBasisEur: cost, source: "demo", note: missing ? "Δεν βρέθηκε τιμή" : null,
      });
    }
    positions.push({
      ticker: d.ticker, name: d.name, type: d.type, platform: "Demo Broker", currency: "EUR", quantity: d.qty, avgCost: avg,
      costBasisEur: Math.round(d.qty * avg * 100) / 100, opened, status: "Open", lastUpdated: todayAthens, notes: null,
    });
  }
  return { positions, log };
}
