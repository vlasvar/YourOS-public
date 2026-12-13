import { StatusChip, formatShortDate } from "@/components/glass";
import type { Evidence, EvidenceDot } from "@/lib/browse-model";

import styles from "./browse.module.css";

/** Evidence date plus "εκτίμηση" (>3 days) and "παλιό" (>7 days) chips. Never colour alone. */
export function EvidenceChips({ evidence, prefix = "" }: { evidence: Evidence; prefix?: string }) {
  return (
    <>
      <span>{evidence.date ? `${prefix}${formatShortDate(evidence.date)}` : `${prefix}no date`}</span>
      {evidence.estimate ? <StatusChip status="estimate" label="estimate" /> : null}
      {evidence.stale ? <StatusChip status="stale" label="stale" /> : null}
    </>
  );
}

/** One dot per evidence date: green ≤3 days, amber (estimate) ≤7, ringed (παλιό) older. */
export function EvidenceDots({ dots }: { dots: EvidenceDot[] }) {
  return (
    <ul className={styles.dots} aria-label="Balance confirmation dates">
      {dots.map((dot) => {
        const state = dot.stale ? "stale" : dot.estimate ? "estimate" : "recent";
        return (
          <li key={dot.date ?? "none"} title={dot.names.join(", ")}>
            <span
              className={`${styles.dot} ${dot.stale ? styles.dotStale : dot.estimate ? styles.dotEstimate : ""}`}
              role="img"
              aria-label={`${dot.date ? formatShortDate(dot.date) : "No date"}: ${dot.names.join(", ")} · ${state}`}
            />
            <span aria-hidden="true">{dot.date ? formatShortDate(dot.date) : "—"}</span>
          </li>
        );
      })}
    </ul>
  );
}
