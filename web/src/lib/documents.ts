import { profile } from "@/lib/profile";
import { addDays, dmy, type Iso } from "@/lib/insights/dates";
import {
  businessDaysInRange,
  freshness,
  statementDateFromName,
  statementDaysWithFile,
  type FreshnessResult,
} from "@/lib/insights/statement-freshness";
import { dateFormat } from "@/lib/locale";

/**
 * View model for /browse/documents (plan §3.4 "Τεκμήρια & statements").
 * Metadata only: file name, statement day (from the name) and when the file
 * arrived. Never a link to the file contents.
 */

/** Shape of `listStatementFiles()` plus the page's own "read failed" outcome. */
export type DocumentsListing =
  | { status: "ok"; files: { id: string; name: string; modifiedTime: string | null; createdTime: string | null }[] }
  | { status: "no-access" }
  | { status: "error" };

export type DocumentFile = {
  id: string;
  name: string;
  /** Statement day from the name; null when the name carries none. */
  date: Iso | null;
  /** Instant the file arrived (createdTime, else modifiedTime). */
  received: string | null;
};

/**
 * received  a file for that day is in the folder
 * missing   the day is due and no file for it is listed
 * pending   not due yet (today/after the expected day), or the expected day still in transit
 * unknown   older than the oldest listed file while the listing was cut at its page size
 */
export type DotState = "received" | "missing" | "pending" | "unknown";
export type StatementDot = { date: Iso; state: DotState };

export const DOT_LABELS: Record<DotState, string> = {
  received: "received",
  missing: "missing",
  pending: "expected",
  unknown: "not on the list",
};

export type DocumentsData =
  | {
      status: "ok";
      today: Iso;
      files: DocumentFile[];
      latest: Iso | null;
      freshness: FreshnessResult;
      /** Working days after the latest statement up to the expected one; null without any statement. */
      daysWithout: number | null;
      dots: StatementDot[];
      counts: Record<DotState, number>;
      /** True when the listing hit its page size, so older days cannot be judged. */
      truncated: boolean;
    }
  | { status: "no-access"; today: Iso }
  | { status: "error"; today: Iso };

export const DOT_WINDOW_DAYS = 30;

/** One dot per working day in the last `windowDays` calendar days (today included). */
export function statementDots(
  today: Iso,
  fileDays: ReadonlySet<Iso>,
  fresh: FreshnessResult,
  coveredFrom: Iso | null,
  windowDays = DOT_WINDOW_DAYS,
): StatementDot[] {
  return businessDaysInRange(addDays(today, -(windowDays - 1)), today).map((date) => {
    let state: DotState;
    if (fileDays.has(date)) state = "received";
    else if (date > fresh.expected) state = "pending";
    else if (date === fresh.expected && fresh.state === "expected") state = "pending";
    else if (coveredFrom && date < coveredFrom) state = "unknown";
    else state = "missing";
    return { date, state };
  });
}

export function buildDocuments(listing: DocumentsListing, today: Iso, pageSize: number): DocumentsData {
  if (listing.status === "no-access") return { status: "no-access", today };
  if (listing.status === "error") return { status: "error", today };
  const files: DocumentFile[] = listing.files
    .map((f) => ({ id: f.id, name: f.name, date: statementDateFromName(f.name), received: f.createdTime ?? f.modifiedTime ?? null }))
    .sort((a, b) => {
      const ka = a.date ?? "";
      const kb = b.date ?? "";
      if (ka !== kb) return ka < kb ? 1 : -1;
      return (b.received ?? "").localeCompare(a.received ?? "");
    });
  const fileDays = statementDaysWithFile(files.map((f) => f.name));
  const dated = [...fileDays].sort();
  const latest = dated.at(-1) ?? null;
  const fresh = freshness(latest, today);
  const truncated = listing.files.length >= pageSize;
  const coveredFrom = truncated ? (dated[0] ?? null) : null;
  const dots = statementDots(today, fileDays, fresh, coveredFrom);
  const counts: Record<DotState, number> = { received: 0, missing: 0, pending: 0, unknown: 0 };
  for (const d of dots) counts[d.state] += 1;
  const daysWithout = latest == null ? null : latest >= fresh.expected ? 0 : businessDaysInRange(addDays(latest, 1), fresh.expected).length;
  return { status: "ok", today, files, latest, freshness: fresh, daysWithout, dots, counts, truncated };
}

/** Screen-reader sentence for the dot row. */
export function dotsSummary(data: Extract<DocumentsData, { status: "ok" }>): string {
  const c = data.counts;
  const parts = [`received ${c.received}`, `missing ${c.missing}`, `expected ${c.pending}`];
  if (c.unknown) parts.push(`not on the list ${c.unknown}`);
  return `Latest ${DOT_WINDOW_DAYS} days, ${data.dots.length} working days: ${parts.join(", ")}. Expected statement: ${dmy(data.freshness.expected)}.`;
}

const athensDateTime = dateFormat( {
  timeZone: profile.timeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "14/11/2026, 09:30" in Europe/Athens; "—" when unknown. */
export function formatReceived(instant: string | null): string {
  if (!instant) return "—";
  const d = new Date(instant);
  return Number.isNaN(d.getTime()) ? "—" : athensDateTime.format(d);
}
