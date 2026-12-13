import type { ReactNode } from "react";

import { formatEuro } from "./format";
import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";
import { pct } from "./scrub-geometry";

/** Result of a ±10% comparison; `null` when either side is missing or the base is 0. */
export type CompareDirection = "lower" | "higher" | "similar" | null;

export const TREND_SENTENCES: Record<Exclude<CompareDirection, null>, string> = {
  lower: "Your daily spending was lower over the last 4 weeks.",
  higher: "Your daily spending was higher over the last 4 weeks.",
  similar: "Over the last 4 weeks you spend about as much per day as usual.",
};

export const NO_COMPARISON = "There isn't enough data to compare yet.";

function CardLabel({ icon, label, color }: { icon?: ReactNode; label: string; color: MetricColor }) {
  return (
    <span className={styles.pinLab} style={{ color: metricVar(color) }}>
      {icon}
      {label}
    </span>
  );
}

export type TrendWeek = { key: string; value: number | null };

export type TrendCardProps = {
  /** Card label ("Έξοδα"). */
  label: string;
  icon?: ReactNode;
  color?: MetricColor;
  direction: CompareDirection;
  /** Override the artifact's sentences per direction. */
  sentences?: Partial<Record<Exclude<CompareDirection, null>, string>>;
  /** Average per day for each week, oldest first. */
  weeks: TrendWeek[];
  /** Recent average (last 4 weeks): orange line on the right. */
  recent: number | null;
  /** Base average (all weeks): grey line on the left. */
  base: number | null;
  /** How many trailing weeks count as "recent". Default 4. */
  recentCount?: number;
  baseLegend?: string;
  recentLegend?: string;
  /** Accessible description of the chart. */
  chartLabel?: string;
  formatValue?: (value: number) => string;
};

const TH = 120;
const TOP = 30;

/**
 * The "Τάσεις" card: a sentence, then weekly bars (recent weeks in colour)
 * with two level lines: the long-run average on the left, the recent average
 * on the right.
 */
export function TrendCard({
  label,
  icon,
  color = "spend",
  direction,
  sentences,
  weeks,
  recent,
  base,
  recentCount = 4,
  baseLegend = "avg of all weeks",
  recentLegend = "4-week avg",
  chartLabel = "Average daily spending per week, with the average of all weeks and of the last 4",
  formatValue = formatEuro,
}: TrendCardProps) {
  const sentence = direction ? (sentences?.[direction] ?? TREND_SENTENCES[direction]) : NO_COMPARISON;
  const n = weeks.length;
  const canDraw = n > 0 && recent != null && base != null;
  const c = metricVar(color);

  let chart: ReactNode = null;
  if (canDraw) {
    const padding = 0.35;
    const step = 1 / Math.max(1, n - padding + padding * 2);
    const bw = step * (1 - padding);
    const offset = (1 - step * (n - padding)) / 2;
    const x = (i: number) => offset + i * step;
    const max = Math.max(0, ...weeks.map((w) => w.value ?? 0), recent, base) * 1.05 || 1;
    const y = (v: number) => TH - (Math.max(v, 0) / max) * (TH - TOP);
    const split = x(Math.max(0, n - recentCount)) - (step * padding) / 2;
    chart = (
      <svg height={TH} role="img" aria-label={chartLabel}>
        {weeks.map((w, i) =>
          w.value == null ? null : (
            <rect
              key={w.key}
              x={pct(x(i))}
              width={pct(bw)}
              y={y(w.value)}
              height={TH - y(w.value)}
              rx={2}
              style={{ fill: i >= n - recentCount ? c : "color-mix(in srgb, var(--fg) 22%, transparent)" }}
            />
          ),
        )}
        <line
          x1="0"
          x2={pct(Math.max(split - 0.015, 0.03))}
          y1={y(base)}
          y2={y(base)}
          style={{ stroke: "color-mix(in srgb, var(--fg) 70%, transparent)", strokeWidth: 3, strokeLinecap: "round" }}
        />
        <line x1={pct(split + 0.005)} x2="100%" y1={y(recent)} y2={y(recent)} style={{ stroke: c, strokeWidth: 3, strokeLinecap: "round" }} />
        <text x={4} y={Math.max(y(base) - 8, 14)} style={{ fill: "var(--fg-2)", fontSize: 15, fontWeight: 600 }}>
          {formatValue(base)}
        </text>
        <text x="100%" dx={-4} y={Math.max(y(recent) - 8, 14)} textAnchor="end" style={{ fill: c, fontSize: 15, fontWeight: 700 }}>
          {formatValue(recent)}
        </text>
      </svg>
    );
  }

  return (
    <section className="glass glass-card" aria-label={label}>
      <CardLabel icon={icon} label={label} color={color} />
      <p className={styles.say}>{sentence}</p>
      {chart ? (
        <>
          <div className={styles.cmpChart}>{chart}</div>
          <div className={styles.cmpLegend}>
            <span>{baseLegend}</span>
            <span style={{ color: c }}>{recentLegend}</span>
          </div>
        </>
      ) : null}
    </section>
  );
}

export type HighlightSide = { label: string; value: number | null };

export type HighlightCardProps = {
  /** Card label ("Μήνας", "Εβδομάδα"). */
  label: string;
  icon?: ReactNode;
  color?: MetricColor;
  direction: CompareDirection;
  /** One sentence per direction; the one matching `direction` is shown. */
  sentences: Record<Exclude<CompareDirection, null>, string>;
  /** The current period (coloured bar). */
  current: HighlightSide;
  /** The previous period (grey bar). */
  previous: HighlightSide;
  /** Unit after each number. Default "την ημέρα". */
  unit?: string;
  formatValue?: (value: number) => string;
};

/** The "Επισημάνσεις" card: a sentence and the two-bar comparison (`.hlbars`). */
export function HighlightCard({
  label,
  icon,
  color = "spend",
  direction,
  sentences,
  current,
  previous,
  unit = "per day",
  formatValue = formatEuro,
}: HighlightCardProps) {
  const max = Math.max(current.value ?? 0, previous.value ?? 0) || 1;
  const rows: { side: HighlightSide; fill: string }[] = [
    { side: current, fill: metricVar(color) },
    { side: previous, fill: "color-mix(in srgb, var(--fg) 30%, transparent)" },
  ];
  return (
    <section className="glass glass-card" aria-label={label}>
      <CardLabel icon={icon} label={label} color={color} />
      <p className={styles.say}>{direction ? sentences[direction] : NO_COMPARISON}</p>
      <dl className={styles.hlbars}>
        {rows.map(({ side, fill }) => (
          <div key={side.label} className={styles.hlrow}>
            <dt className={styles.hlLabel} style={{ order: 3 }}>
              {side.label}
            </dt>
            <dd className={styles.hlValue} style={{ margin: 0 }}>
              {side.value == null ? "—" : formatValue(side.value)}
              <small>{unit}</small>
            </dd>
            <dd
              className={styles.hlBar}
              aria-hidden="true"
              style={{ margin: 0, order: 2, background: fill, width: side.value == null ? 0 : `${Math.max(4, (side.value / max) * 100)}%` }}
            />
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Two-up grid for comparison cards: `repeat(auto-fit, minmax(300px, 1fr))`. */
export function DuoGrid({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <section className={styles.duo} aria-label={label}>
      {children}
    </section>
  );
}
