import { profile } from "@/lib/profile";
export function formatCurrency(value: number | null, currency = profile.currency): string {
  if (value === null) return "Missing";
  return new Intl.NumberFormat(profile.numberLocale, { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export function formatDate(value: string | null): string {
  if (!value) return "Missing";
  return new Intl.DateTimeFormat(profile.locale, { day: "2-digit", month: "short", year: "numeric", timeZone: profile.timeZone }).format(new Date(value));
}
