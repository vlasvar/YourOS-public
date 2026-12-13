import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type RingProps = {
  /**
   * Fraction of the period already elapsed, 0..1. The coloured arc shows what
   * is left (1 − progress), as in the artifact. `null` draws only the track.
   */
  progress: number | null;
  /** Accessible description, e.g. "Ημέρα 12 από 31 του κύκλου μισθοδοσίας". */
  label: string;
  color?: MetricColor;
};

const R = 26; // mid radius of the artifact's arc (inner 22, outer 30)
const W = 8;
const C = 2 * Math.PI * R;

/**
 * The cycle ring: 64×64 viewBox drawn at 56px, an 8px annulus starting at 12
 * o'clock and running clockwise, rounded ends, no border around it.
 */
export function Ring({ progress, label, color = "cash" }: RingProps) {
  const c = metricVar(color);
  const p = progress == null || !Number.isFinite(progress) ? null : Math.min(Math.max(progress, 0), 1);
  const remaining = p == null ? 0 : 1 - p;
  // Round caps add W/2 at each end; shorten so the arc covers the same angle
  // as d3.arc().cornerRadius(4).
  const arc = remaining * C;
  const dash = Math.max(arc - W, 0.001);

  return (
    <svg className={styles.ring} viewBox="0 0 64 64" role="img" aria-label={label}>
      <circle cx={32} cy={32} r={R} fill="none" strokeWidth={W} style={{ stroke: `color-mix(in srgb, ${c} 22%, transparent)` }} />
      {remaining > 0 ? (
        remaining >= 1 ? (
          <circle cx={32} cy={32} r={R} fill="none" strokeWidth={W} style={{ stroke: c }} />
        ) : (
          <circle
            cx={32}
            cy={32}
            r={R}
            fill="none"
            strokeWidth={W}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${C}`}
            strokeDashoffset={-W / 2}
            transform="rotate(-90 32 32)"
            style={{ stroke: c }}
          />
        )
      ) : null}
    </svg>
  );
}
