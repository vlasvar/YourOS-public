import { addDays, dmy, isIsoDate, toDate, type Iso } from "./dates";

/** Statement day from the file name `..._(YYYY-MM-DD)_...`; null when absent or not a real date. */
export function statementDateFromName(name: string): Iso | null {
  const m = /_(\d{4}-\d{2}-\d{2})_/.exec(name || "");
  return m && isIsoDate(m[1]) ? m[1] : null;
}

const weekend = (iso: Iso) => [0, 6].includes(toDate(iso).getUTCDay());
const backToWeekday = (iso: Iso) => { let d = iso; while (weekend(d)) d = addDays(d, -1); return d; };
/** Latest working day strictly before `iso`. */
const previousWorkingDay = (iso: Iso): Iso => backToWeekday(addDays(backToWeekday(iso), -1));

/**
 * The statement day that should be in the folder by `todayAthens`: the last
 * working day before today (a day's statement arrives the next working day).
 * Mon -> Fri, Tue -> Mon, ... Fri -> Thu, Sat -> Thu, Sun -> Thu.
 */
export const expectedStatementDate = (todayAthens: Iso): Iso => previousWorkingDay(todayAthens);

export type Freshness = "ok" | "expected" | "late";
export type FreshnessResult = {
  state: Freshness;
  expected: Iso;
  latest: Iso | null;
  /** Chip text next to the date on the Statement pin. */
  short: string;
  /** Pill label. */
  pill: string;
  /** Sentence for the detail line. */
  long: string;
};

/**
 * ok       latest >= expected day
 * expected latest is behind, but only by the one working day still in transit
 *          (latest >= the working day before the expected one)
 * late     older than that, or no statement at all
 * The artifact only distinguishes ok / missing; "expected" splits its missing state.
 */
export function freshness(latest: Iso | null, todayAthens: Iso): FreshnessResult {
  const expected = expectedStatementDate(todayAthens);
  const state: Freshness = latest && latest >= expected ? "ok"
    : latest && latest >= previousWorkingDay(expected) ? "expected" : "late";
  if (state === "ok") {
    return { state, expected, latest, short: "Up to date", pill: "Up to date", long: `The latest statement is from ${dmy(latest)}.` };
  }
  return {
    state, expected, latest, short: "Missing the latest", pill: state === "expected" ? "Expected" : "Late",
    long: latest
      ? `The latest is from ${dmy(latest)}. The statement of the last working day has not arrived in the folder yet.`
      : "There is no statement in the folder.",
  };
}

/* ---------- Additive helpers for /browse/documents ---------- */

/** Monday to Friday (no public-holiday calendar, same as `expectedStatementDate`). */
export const isBusinessDay = (iso: Iso): boolean => !weekend(iso);

/** Working days from `from` to `to`, both inclusive, oldest first. Empty when `from > to`. */
export function businessDaysInRange(from: Iso, to: Iso): Iso[] {
  const out: Iso[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) if (!weekend(d)) out.push(d);
  return out;
}

/** The statement days that have a file, read from the file names (files without a date are ignored). */
export function statementDaysWithFile(names: readonly string[]): Set<Iso> {
  const out = new Set<Iso>();
  for (const name of names) {
    const day = statementDateFromName(name);
    if (day) out.add(day);
  }
  return out;
}
