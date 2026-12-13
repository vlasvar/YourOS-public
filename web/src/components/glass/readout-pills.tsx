import { UNKNOWN } from "./format";
import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type ReadoutPill = {
  label: string;
  /** Already formatted; `null`/`undefined`/"" renders "—". */
  value: string | null | undefined;
  color: MetricColor;
};

export type ReadoutPillsProps = {
  items: ReadoutPill[];
  /** Name of the list, e.g. "Στοιχεία ημέρας". */
  label: string;
};

/** Row of small glass chips with the values of the scrubbed / selected bar. */
export function ReadoutPills({ items, label }: ReadoutPillsProps) {
  return (
    <ul className={styles.pills} aria-label={label} aria-live="polite">
      {items.map((item) => (
        <li key={item.label} className={`glass ${styles.pill}`}>
          <span className={styles.pillLabel}>{item.label}</span>
          <span className={styles.pillValue} style={{ color: metricVar(item.color) }}>
            {item.value == null || item.value === "" ? UNKNOWN : item.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
