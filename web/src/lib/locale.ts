import { profile } from "@/lib/profile";
/**
 * The one place that decides how the interface writes numbers and dates (step 7, 28/11/2026):
 * English words, European formats, Europe/Athens.
 *
 *   money   €1.234,56   (euro sign first, "." for thousands, "," for decimals)
 *   dates   28/11/2026  (numeric, day first)  and  28 November, Sat, Nov  (English names)
 *   clock   24-hour, Europe/Athens
 *
 * Sheet data (item names, notes, categories) is shown as it is and never goes through here.
 */
const NUMBER_LOCALE = profile.numberLocale; // 1.234,56
const WORD_LOCALE = profile.locale; // month and weekday names, 24-hour clock

export const numberFormat = (options?: Intl.NumberFormatOptions): Intl.NumberFormat => new Intl.NumberFormat(NUMBER_LOCALE, options);

export const dateFormat = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(WORD_LOCALE, options);

/** `€1.234,56`, `-€1.234,56`. Two decimals unless told otherwise. */
export const currencySymbol = new Intl.NumberFormat(WORD_LOCALE, { style: "currency", currency: profile.currency }).formatToParts(0).find(p => p.type === "currency")?.value ?? profile.currency;
export function euroFormat(options: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {}, currency = profile.currency): { format(value: number): string } {
  const symbol = currency === profile.currency ? currencySymbol : currency === "EUR" ? "€" : currency;
  const max = options.maximumFractionDigits ?? Math.max(options.minimumFractionDigits ?? 0, 2);
  const min = options.minimumFractionDigits ?? (max < 2 ? max : 2);
  const digits = numberFormat({ minimumFractionDigits: min, maximumFractionDigits: max });
  return {
    format(value: number): string {
      const body = digits.format(Math.abs(value));
      const isZero = /^[0.,]*$/.test(body);
      return `${value < 0 && !isZero ? "-" : ""}${symbol}${body}`;
    },
  };
}
