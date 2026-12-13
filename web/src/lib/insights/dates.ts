import { profile } from "@/lib/profile";
import { dateFormat } from "@/lib/locale";
/**
 * Date helpers for the insights layer. All maths is UTC on ISO `YYYY-MM-DD`
 * strings, like the approved artifact. Nothing here reads the clock except
 * `athensToday`, which takes the instant as a parameter.
 */
export type Iso = string;

const athensFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: profile.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
});

/** Athens calendar day of an instant, as ISO. The caller supplies `now`. */
export const athensToday = (now: Date): Iso => athensFormat.format(now);

export const toDate = (iso: Iso): Date => new Date(iso + "T00:00:00Z");
export const toIso = (d: Date): Iso => d.toISOString().slice(0, 10);

export function addDays(iso: Iso, n: number): Iso {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

/** Monday of the Monday-to-Sunday week containing `iso`. */
export function mondayOf(iso: Iso): Iso {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return toIso(d);
}

export const isIsoDate = (v: unknown): v is Iso => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = toDate(v);
  return !Number.isNaN(d.getTime()) && toIso(d) === v;
};

/** dd/mm/yyyy, as the artifact's `vd.dmy`. */
export const dmy = (iso: Iso | null): string => {
  if (!iso) return "—";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
};
/** dd/mm, as `vd.dm`. */
export const dm = (iso: Iso | null): string => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—");

const longFormat = dateFormat( { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const longDate = (iso: Iso): string => longFormat.format(toDate(iso));
export const monthShort = dateFormat( { month: "short", timeZone: "UTC" });
export const monthLong = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" });

export const round2 = (n: number): number => Math.round(n * 100) / 100;
