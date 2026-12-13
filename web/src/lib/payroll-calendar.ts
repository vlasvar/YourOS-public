import { dateFormat } from "@/lib/locale";
/**
 * Payday rule, identical to the Sheet's (payroll rule):
 *
 *   payday(month) = WORKDAY(DATE(y; m; 26); -1; GR_HOLIDAYS)
 *   cycle start   = payday; cycle end = next payday - 1 day
 *   cycle label   = TEXT(cycle end; "yyyy-mm")
 *
 * The CURRENT cycle is never computed from this: the app reads cos_cycle_start / cos_cycle_end.
 * This calendar serves projections (year views, outlook, the next cycle) and a self-check:
 * on every load the cycle computed here must equal the Sheet's, otherwise the screen warns
 * and trusts the Sheet.
 */

/**
 * Same list as Today!B4/B5 from 25/12/2026 to 31/12/2027, maintained by the assistant. The 2025-2026
 * holidays before it were added on 28/11/2026 for display only (historical cycles in Transactions
 * follow the day the salary actually arrived).
 */
export const GR_HOLIDAYS: readonly string[] = [
  "2025-12-25", "2025-12-26", "2026-01-01", "2026-01-06", "2026-02-23", "2026-03-25", "2026-04-10",
  "2026-04-13", "2026-05-01", "2026-06-01", "2026-08-15", "2026-10-28",
  "2026-12-25", "2026-12-26",
  "2027-01-01", "2027-01-06", "2027-03-15", "2027-03-25", "2027-04-30", "2027-05-01", "2027-05-03",
  "2027-06-21", "2027-08-15", "2027-10-28", "2027-12-25", "2027-12-26",
];

/** Paydays inside this window are computed with the full list; outside it the result is a weekend-only guess. */
export const CALENDAR_COVERS = { from: "2025-12-01", through: "2027-12-31" } as const;
export const isCovered = (iso: string) => iso >= CALENDAR_COVERS.from && iso <= CALENDAR_COVERS.through;

export interface PayrollCycle {
  /** TEXT(end; "yyyy-mm") */
  id: string;
  /** Greek month and year of the cycle end. */
  label: string;
  start: string;
  end: string;
  /** The payday: always the first day of the cycle. */
  pay: string;
}

const DAY = 86_400_000;
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const toMs = (iso: string) => Date.parse(iso + "T00:00:00Z");
export const addDaysIso = (iso: string, n: number) => toIso(toMs(iso) + n * DAY);
const isWorkday = (iso: string, holidays: readonly string[]) => {
  const weekday = new Date(toMs(iso)).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.includes(iso);
};

/** WORKDAY(DATE(year; month; 26); -1; holidays). `month` is 1-12 and may be 0 or 13 (rolls over). */
export function paydayOfMonth(year: number, month: number, holidays: readonly string[] = GR_HOLIDAYS): string {
  if (process.env.NEXT_PUBLIC_YOUROS_PAYDAY_RULE !== "greek-working-day") {
    const configured = Number(process.env.NEXT_PUBLIC_YOUROS_PAYDAY_DAY || 1);
    if (!Number.isInteger(configured) || configured < 1 || configured > 31) throw new Error("Payday day must be between 1 and 31");
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return toIso(Date.UTC(year, month - 1, Math.min(configured, last)));
  }
  let day = addDaysIso(toIso(Date.UTC(year, month - 1, 26)), -1);
  while (!isWorkday(day, holidays)) day = addDaysIso(day, -1);
  return day;
}

const monthYear = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" });

export function cycleBetween(start: string, end: string): PayrollCycle {
  return { id: end.slice(0, 7), label: monthYear.format(new Date(toMs(end))), start, end, pay: start };
}

/** The cycle that contains `today`, by the payday rule. */
export function cycleFor(today: string, holidays: readonly string[] = GR_HOLIDAYS): PayrollCycle {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const thisPayday = paydayOfMonth(year, month, holidays);
  const start = today >= thisPayday ? thisPayday : paydayOfMonth(year, month - 1, holidays);
  const next = today >= thisPayday ? paydayOfMonth(year, month + 1, holidays) : thisPayday;
  return cycleBetween(start, addDaysIso(next, -1));
}

/** The cycle that starts on `start` (a payday): it ends the day before the following payday. */
export function cycleStartingOn(start: string, holidays: readonly string[] = GR_HOLIDAYS): PayrollCycle {
  const year = Number(start.slice(0, 4));
  const month = Number(start.slice(5, 7));
  // A payday falls in its own month (the 22nd to the 25th), so the next one is next month's.
  const sameMonth = paydayOfMonth(year, month, holidays) === start;
  const next = paydayOfMonth(year, sameMonth ? month + 1 : month, holidays);
  return cycleBetween(start, addDaysIso(next, -1));
}

/** The payroll cycle a date falls in, e.g. for assigning a bonus to a cycle. */
export const cycleOf = (iso: string) => cycleFor(iso);

/**
 * Self-check: the cycle the calendar computes for `today` must equal the Sheet's.
 * Returns a Greek warning when it does not (the Sheet wins), otherwise null.
 */
export function cycleSelfCheck(sheet: { start: string; end: string }, today: string): string | null {
  if (!isCovered(today)) return null;
  const mine = cycleFor(today);
  if (mine.start === sheet.start && mine.end === sheet.end) return null;
  return `The Sheet's cycle (${sheet.start} – ${sheet.end}) differs from the app's calculation (${mine.start} – ${mine.end}). The Sheet applies; tell your assistant.`;
}
