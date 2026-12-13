import { profile } from "@/lib/profile";
import { euroFormat, numberFormat, dateFormat } from "@/lib/locale";
/**
 * Interface formatting helpers shared by the glass components. Unknown values are
 * always rendered as an em dash, never as 0.
 */

export const UNKNOWN = "—";

const eur = euroFormat();
const num = numberFormat();
const shortDate = dateFormat( { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = dateFormat( { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const weekdayShort = dateFormat( { weekday: "short", timeZone: "UTC" });
const monthShort = dateFormat( { month: "short", timeZone: "UTC" });
const athensTime = dateFormat( { timeZone: profile.timeZone, hour: "2-digit", minute: "2-digit" });
const athensIso = new Intl.DateTimeFormat("en-CA", { timeZone: profile.timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

function isKnown(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** `€1.234,56`: euro sign first, European separators (see lib/locale.ts). */
export function formatEuro(value: number | null | undefined): string {
  return isKnown(value) ? eur.format(value) : UNKNOWN;
}

export function formatNumber(value: number | null | undefined): string {
  return isKnown(value) ? num.format(value) : UNKNOWN;
}

function isoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `14 Νοε` for an ISO calendar day (`YYYY-MM-DD`). */
export function formatShortDate(iso: string | null | undefined): string {
  const date = iso ? isoDate(iso) : null;
  return date ? shortDate.format(date) : UNKNOWN;
}

/** `Παρασκευή 14 Νοεμβρίου` for an ISO calendar day. */
export function formatLongDate(iso: string | null | undefined): string {
  const date = iso ? isoDate(iso) : null;
  return date ? longDate.format(date) : UNKNOWN;
}

export function formatWeekdayShort(iso: string): string {
  const date = isoDate(iso);
  return date ? weekdayShort.format(date) : UNKNOWN;
}

export function formatMonthShort(iso: string): string {
  const date = isoDate(iso);
  return date ? monthShort.format(date) : UNKNOWN;
}

/** `06:47` in Europe/Athens for an instant. */
export function formatAthensTime(instant: Date | string | number | null | undefined): string {
  if (instant == null) return UNKNOWN;
  const date = instant instanceof Date ? instant : new Date(instant);
  return Number.isNaN(date.getTime()) ? UNKNOWN : athensTime.format(date);
}

/** Today's calendar day in Europe/Athens as `YYYY-MM-DD`. */
export function athensToday(now: Date = new Date()): string {
  return athensIso.format(now);
}
