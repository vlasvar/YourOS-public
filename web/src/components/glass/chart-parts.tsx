import type { ReactNode } from "react";

import { formatEuro } from "./format";
import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type ChartReadoutProps = {
  /** "Μέσος όρος" at rest, "Σύνολο ημέρας" while scrubbing. */
  eyebrow: string;
  /** The 40px number; `null` renders "—". */
  value: number | null;
  /** "την ημέρα". */
  unit?: string;
  /** Grey line under the number: "Νοέμβριος 2026 · σύνολο 812,40 €" or the bar's date. */
  detail?: ReactNode;
  formatValue?: (value: number) => string;
};

/**
 * The readout above the chart. Polite live region, so a screen reader hears
 * the scrubbed value without being interrupted on every pointer move.
 */
export function ChartReadout({ eyebrow, value, unit, detail, formatValue = formatEuro }: ChartReadoutProps) {
  return (
    <div className={styles.read} aria-live="polite" aria-atomic="true">
      <div className={styles.readEyebrow}>{eyebrow}</div>
      <div>
        <span className={styles.readBig}>{value == null ? "—" : formatValue(value)}</span>
        {unit ? <span className={styles.readUnit}>{unit}</span> : null}
      </div>
      {detail ? <div className={styles.readDate}>{detail}</div> : null}
    </div>
  );
}

export type PeriodNavProps = {
  onPrevious: () => void;
  onNext: () => void;
  previousDisabled?: boolean;
  /** Disable when the period is the current one (nothing in the future). */
  nextDisabled?: boolean;
  /** "Τρέχων μήνας"; the button shows only when `onCurrent` is set and `showCurrent` is true. */
  currentLabel?: string;
  onCurrent?: () => void;
  showCurrent?: boolean;
};

/** ‹ › period stepping plus the "Τρέχων …" jump-back pill. */
export function PeriodNav({
  onPrevious,
  onNext,
  previousDisabled,
  nextDisabled,
  currentLabel = "Current",
  onCurrent,
  showCurrent = true,
}: PeriodNavProps) {
  return (
    <div className={styles.pnav}>
      <button type="button" className={styles.pnavButton} onClick={onPrevious} disabled={previousDisabled} aria-label="Previous period">
        <span aria-hidden="true">‹</span>
      </button>
      <button type="button" className={styles.pnavButton} onClick={onNext} disabled={nextDisabled} aria-label="Next period">
        <span aria-hidden="true">›</span>
      </button>
      {onCurrent && showCurrent ? (
        <button type="button" className={styles.nowButton} onClick={onCurrent}>
          {currentLabel}
        </button>
      ) : null}
    </div>
  );
}

/** Lays the readout and the period nav out side by side, wrapping on phones. */
export function ReadoutRow({ children }: { children: ReactNode }) {
  return <div className={styles.readRow}>{children}</div>;
}

export type ChartLegendItem = { label: string; color: MetricColor; dashed?: boolean };

/** "— Τάση: μέσος όρος των 7 τελευταίων ημερών   - - Μέσος όρος περιόδου". */
export function ChartLegend({ items }: { items: ChartLegendItem[] }) {
  return (
    <div className={styles.legend}>
      {items.map((item) => (
        <span key={item.label}>
          <i
            className={item.dashed ? `${styles.legendSwatch} ${styles.legendDashed}` : styles.legendSwatch}
            style={{ borderColor: metricVar(item.color) }}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/** Small grey hint line ("Σύρε το δάχτυλο ή το ποντίκι πάνω στις μπάρες."). */
export function ChartHint({ children }: { children: ReactNode }) {
  return <p className={styles.hint}>{children}</p>;
}
