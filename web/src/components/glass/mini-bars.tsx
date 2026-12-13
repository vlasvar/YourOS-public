import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type MiniBar = {
  key: string;
  /** `null` = unknown, drawn as the 3px stub like a zero. */
  value: number | null;
};

export type MiniBarsProps = {
  /** Up to the last 7 values, oldest first. Extra values are dropped from the left. */
  values: MiniBar[];
  /** Index (into `values`) drawn in the metric colour; defaults to the last. */
  highlightIndex?: number;
  color?: MetricColor;
  /** Accessible description, e.g. "Έξοδα των τελευταίων ημερών". */
  label: string;
};

/** 104×64 tiny bars, right-aligned, 10px wide with 4px gaps, highlighted day in colour. */
export function MiniBars({ values, highlightIndex, color = "spend", label }: MiniBarsProps) {
  const win = values.slice(-7);
  const offset = values.length - win.length;
  const hi = (highlightIndex ?? values.length - 1) - offset;
  const max = Math.max(0, ...win.map((v) => v.value ?? 0)) || 1;
  const bw = 10;
  const gap = 4;
  const x0 = 104 - win.length * (bw + gap) + gap;

  return (
    <svg className={styles.mini} viewBox="0 0 104 64" role="img" aria-label={label}>
      {win.map((v, k) => {
        const h = Math.max(3, ((v.value ?? 0) / max) * 58);
        return (
          <rect
            key={v.key}
            x={x0 + k * (bw + gap)}
            width={bw}
            y={62 - h}
            height={h}
            rx={2.5}
            style={{ fill: k === hi ? metricVar(color) : "var(--bar-quiet)" }}
          />
        );
      })}
    </svg>
  );
}
