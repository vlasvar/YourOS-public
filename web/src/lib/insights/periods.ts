import { cycleFor } from "@/lib/payroll-calendar";
import { addDays, monthLong, monthShort, toDate, toIso, type Iso } from "./dates";

export type PeriodView = "week" | "month" | "cycle" | "half" | "year";
export type Period = { view: PeriodView; start: Iso; end: Iso; key: string; label: string };

/** Port of `vd.period`. */
export function period(view: PeriodView, iso: Iso): Period {
  const d = toDate(iso);
  const y = d.getUTCFullYear();
  if (view === "week") {
    const s = new Date(d);
    s.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const e = new Date(s);
    e.setUTCDate(s.getUTCDate() + 6);
    return { view, start: toIso(s), end: toIso(e), key: "week:" + toIso(s),
      label: `${s.getUTCDate()} ${monthShort.format(s)} – ${e.getUTCDate()} ${monthShort.format(e)}` };
  }
  if (view === "month") {
    const s = new Date(Date.UTC(y, d.getUTCMonth(), 1));
    const e = new Date(Date.UTC(y, d.getUTCMonth() + 1, 0));
    const l = monthLong.format(s);
    return { view, start: toIso(s), end: toIso(e), key: "month:" + toIso(s).slice(0, 7), label: l.charAt(0).toUpperCase() + l.slice(1) };
  }
  if (view === "half") {
    const h = d.getUTCMonth() < 6 ? 0 : 6;
    const s = new Date(Date.UTC(y, h, 1));
    const e = new Date(Date.UTC(y, h + 6, 0));
    return { view, start: toIso(s), end: toIso(e), key: `half:${y}-H${h ? 2 : 1}`, label: `${monthShort.format(s)} – ${monthShort.format(e)} ${y}` };
  }
  if (view === "year") {
    return { view, start: `${y}-01-01`, end: `${y}-12-31`, key: `year:${y}`, label: String(y) };
  }
  // A payroll cycle runs from payday to the day before the next payday (Greek holidays included).
  const c = cycleFor(iso);
  const s = toDate(c.start);
  const e = toDate(c.end);
  return { view: "cycle", start: c.start, end: c.end, key: "cycle:" + c.start, label: `${s.getUTCDate()} ${monthShort.format(s)} – ${e.getUTCDate()} ${monthShort.format(e)}` };
}

/** Port of `vd.shift`: an anchor date moved by `n` periods. */
export function shiftPeriod(view: PeriodView, iso: Iso, n: number): Iso {
  const d = toDate(iso);
  if (view === "week") d.setUTCDate(d.getUTCDate() + 7 * n);
  else if (view === "month") { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); }
  else if (view === "half") { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 6 * n); }
  else if (view === "year") { d.setUTCDate(1); d.setUTCFullYear(d.getUTCFullYear() + n); }
  else {
    let anchor = cycleFor(iso);
    for (let i = 0; i < Math.abs(n); i += 1) anchor = cycleFor(n > 0 ? addDays(anchor.end, 1) : addDays(anchor.start, -1));
    return anchor.start;
  }
  return toIso(d);
}

/** The five period keys a day belongs to: week, month, cycle, half, year. */
export function periodKeys(iso: Iso): [string, string, string, string, string] {
  const d = toDate(iso);
  const w = new Date(d);
  w.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return ["week:" + toIso(w), "month:" + iso.slice(0, 7), "cycle:" + cycleFor(iso).start,
    `half:${iso.slice(0, 4)}-H${d.getUTCMonth() < 6 ? 1 : 2}`, "year:" + iso.slice(0, 4)];
}
