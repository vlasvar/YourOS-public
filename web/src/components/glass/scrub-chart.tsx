"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { formatEuro } from "./format";
import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";
import {
  CHART_HEIGHT as H,
  MARGIN,
  bandLayout,
  chartMarks,
  nearestLive,
  pct,
  ticks as niceTicks,
  yDomainMax,
  yScale,
  type ChartView,
} from "./scrub-geometry";

export type ScrubBar = {
  /** Stable key (the ISO day, `week:2026-11-10`, `month:2026-11`). */
  key: string;
  /** ISO day the bar starts on; drives the x labels. */
  date: string;
  /** Human label for the readout and screen readers: "Σήμερα, Παρασκευή 14 Νοεμβρίου". */
  label: string;
  /**
   * The bar's value. `null` = no data (a future day, an unknown): no bar is
   * drawn and the bar cannot be selected. 0 is a real zero and is drawn as a
   * 3px stub.
   */
  value: number | null;
  /** Extra text for screen readers after the value, e.g. "4 κινήσεις". */
  detail?: string;
  /** Explicit x label for this bar (`null` = none). Default: derived from `view`. */
  tick?: string | null;
};

export type ScrubChartProps = {
  bars: readonly ScrubBar[];
  /** Accessible name of the chart, e.g. "Έξοδα ανά ημέρα, Νοέμβριος 2026". */
  label: string;
  /** Period average: dashed line with a label on the axis. `null` hides it. */
  average?: number | null;
  /** Text of the average label on the axis. */
  averageLabel?: string;
  /** Trend values aligned with `bars` (e.g. trailing 7-day mean); `null` gaps are skipped. */
  trend?: readonly (number | null)[];
  /** The committed selection (index into `bars`); keyboard steps start here. */
  selectedIndex?: number | null;
  /** Bar colour. */
  color?: MetricColor;
  trendColor?: MetricColor;
  averageColor?: MetricColor;
  /** How x labels are placed (the artifact's views). Default "day": Mondays + first bar. */
  view?: ChartView;
  /**
   * Fires with the bar under the finger/mouse while scrubbing, and `null`
   * when the scrub ends (finger lifted, mouse left, Esc, focus lost).
   */
  onScrub?: (index: number | null) => void;
  /** Fires when a bar is committed: pointer released over it, or a keyboard step. */
  onSelect?: (index: number) => void;
  /**
   * Include the trend line in the y domain. Off by default (a trend mean never
   * exceeds the bars); turn it on when the line is a separate series, such as a
   * cost line that can sit above the value bars.
   */
  trendInDomain?: boolean;
  formatValue?: (value: number) => string;
  formatTick?: (value: number) => string;
  /** Shown when no bar has a value. */
  emptyText?: string;
};

type Active = { index: number } | null;

/**
 * The Steps-style bar chart, hand-written SVG. Server-renders fully
 * (percentage x coordinates, fixed 250px height — nothing is measured), and
 * hydrates for scrubbing: pointer capture, `touch-action: pan-y` so vertical
 * page scroll still works, and a keyboard slider (←/→/Home/End, Esc).
 */
export function ScrubChart({
  bars,
  label,
  average = null,
  averageLabel = "avg",
  trend,
  selectedIndex = null,
  color = "spend",
  trendColor = "day",
  averageColor = "count",
  view = "day",
  onScrub,
  onSelect,
  trendInDomain = false,
  formatValue = formatEuro,
  formatTick = formatEuro,
  emptyText = "No recorded purchases in this period",
}: ScrubChartProps) {
  const uid = useId();
  const clipId = `${uid}-clip`;
  const hintId = `${uid}-hint`;
  const plotRef = useRef<HTMLDivElement>(null);
  const lastScrub = useRef<number | null>(null);
  const [active, setActive] = useState<Active>(null);

  const n = bars.length;
  const live = useMemo(
    () => bars.flatMap((bar, i) => (bar.value != null && Number.isFinite(bar.value) ? [i] : [])),
    [bars],
  );
  const hasData = live.length > 0;
  const domainMax = useMemo(
    // The average/target line is always kept inside the plot: a target above every bar must not be drawn over the readout.
    () => yDomainMax([...bars.map((b) => b.value), ...(trendInDomain && trend ? trend : []), ...(average != null ? [average] : [])]),
    [bars, trend, trendInDomain, average],
  );
  const y = yScale(domainMax);
  const y0 = y(0);
  const tickValues = niceTicks(domainMax, 3);
  const band = bandLayout(n);
  const marks = useMemo(() => chartMarks(bars, view), [bars, view]);
  const labelEvery = Math.max(1, Math.ceil(marks.length / 12));
  // Drop a label that would touch the next one (e.g. day 1 on a Sunday, then Monday 2).
  const labelled = marks.filter((mark, k) => {
    if (k % labelEvery !== 0) return false;
    const next = marks[k + labelEvery];
    return !next || band.boundary(next.index) - band.boundary(mark.index) >= 0.05;
  });
  const showAverage = average != null && Number.isFinite(average) && hasData;
  const avgY = showAverage ? y(average as number) : null;

  const activeIndex = active?.index ?? null;
  const restIndex =
    selectedIndex != null && live.includes(selectedIndex) ? selectedIndex : hasData ? live[live.length - 1] : null;
  const currentIndex = activeIndex ?? restIndex;

  const describe = (i: number) => {
    const bar = bars[i];
    if (!bar) return "";
    const value = bar.value == null ? "—" : formatValue(bar.value);
    return [bar.label, value, bar.detail].filter(Boolean).join(", ");
  };

  const scrubTo = (index: number | null) => {
    setActive(index == null ? null : { index });
    if (lastScrub.current !== index) {
      lastScrub.current = index;
      onScrub?.(index);
    }
  };

  const release = () => {
    if (active == null && lastScrub.current == null) return;
    scrubTo(null);
  };

  const indexFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return null;
    return nearestLive(band.indexAt((event.clientX - rect.left) / rect.width), live);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!hasData) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    scrubTo(indexFromPointer(event));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!hasData) return;
    if (event.pointerType === "mouse" || event.buttons) scrubTo(indexFromPointer(event));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!hasData) return;
    const index = indexFromPointer(event);
    if (index != null) onSelect?.(index);
    if (event.pointerType !== "mouse") release();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasData) return;
    if (event.key === "Escape") {
      release();
      return;
    }
    const position = currentIndex == null ? live.length - 1 : Math.max(0, live.indexOf(currentIndex));
    let next: number | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = position > 0 ? position - 1 : position;
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = position < live.length - 1 ? position + 1 : position;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = live.length - 1;
    if (next == null) return;
    event.preventDefault();
    const index = live[next];
    scrubTo(index);
    onSelect?.(index);
  };

  const trendPoints = trend
    ? live
        .filter((i) => trend[i] != null && Number.isFinite(trend[i] as number))
        .map((i) => ({ x: band.x(i) + band.bandwidth / 2, y: y(trend[i] as number) }))
    : [];

  const domainLabel = formatTick(domainMax);
  const hiddenTick = (t: number) => avgY != null && Math.abs(y(t) - avgY) < 12;

  return (
    <div className={styles.chart}>
      <div
        ref={plotRef}
        className={hasData ? styles.plot : `${styles.plot} ${styles.plotEmpty}`}
        style={{ height: H }}
        role={hasData ? "slider" : "img"}
        tabIndex={hasData ? 0 : undefined}
        aria-label={hasData ? label : `${label}. ${emptyText}`}
        aria-describedby={hasData ? hintId : undefined}
        aria-orientation={hasData ? "horizontal" : undefined}
        aria-valuemin={hasData ? 0 : undefined}
        aria-valuemax={hasData ? n - 1 : undefined}
        aria-valuenow={hasData && currentIndex != null ? currentIndex : undefined}
        aria-valuetext={hasData && currentIndex != null ? describe(currentIndex) : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={release}
        onPointerLeave={(event) => event.pointerType === "mouse" && release()}
        onBlur={release}
        onKeyDown={onKeyDown}
      >
        <svg width="100%" height={H} aria-hidden="true" focusable="false">
          <defs>
            <clipPath id={clipId}>
              <rect x="0" y="0" width="100%" height={y0} />
            </clipPath>
          </defs>
          {tickValues.map((t) => (
            <line key={`g${t}`} x1="0" x2="100%" y1={y(t)} y2={y(t)} style={{ stroke: "var(--chart-grid)" }} />
          ))}
          {marks.map((mark) => (
            <line
              key={`v${mark.index}`}
              className={styles.vgrid}
              x1={pct(band.boundary(mark.index))}
              x2={pct(band.boundary(mark.index))}
              y1={MARGIN.top}
              y2={H - 4}
            />
          ))}
          {labelled.map((mark) => (
            <text key={`t${mark.index}`} className={styles.chartText} x={pct(band.boundary(mark.index))} dx={3} y={H - 8}>
              {mark.text}
            </text>
          ))}
          <line x1="0" x2="100%" y1={y0} y2={y0} style={{ stroke: "var(--chart-axis)" }} />
          {activeIndex != null ? (
            <line
              x1={pct(band.x(activeIndex) + band.bandwidth / 2)}
              x2={pct(band.x(activeIndex) + band.bandwidth / 2)}
              y1={MARGIN.top}
              y2={y0}
              style={{ stroke: "var(--fg-2)", strokeWidth: 1 }}
            />
          ) : null}
          <g clipPath={`url(#${clipId})`}>
            {live.map((i) => {
              const top = Math.min(y(bars[i].value as number), y0 - 3);
              return (
                <rect
                  key={bars[i].key}
                  className={styles.bar}
                  x={pct(band.x(i))}
                  width={pct(band.bandwidth)}
                  y={top}
                  height={y0 - top + 4}
                  rx={4}
                  style={{
                    fill: metricVar(color),
                    opacity: activeIndex == null || activeIndex === i ? 1 : 0.35,
                  }}
                />
              );
            })}
          </g>
          {trendPoints.slice(1).map((p, k) => {
            const a = trendPoints[k];
            return (
              <line
                key={`tr${k}`}
                x1={pct(a.x)}
                y1={a.y}
                x2={pct(p.x)}
                y2={p.y}
                style={{ stroke: metricVar(trendColor), strokeWidth: 2.5, strokeLinecap: "round" }}
              />
            );
          })}
          {avgY != null ? (
            <line
              x1="0"
              x2="100%"
              y1={avgY}
              y2={avgY}
              style={{ stroke: metricVar(averageColor), strokeWidth: 1.5, strokeDasharray: "5 4" }}
            />
          ) : null}
        </svg>
        {!hasData ? (
          <p aria-hidden="true" className={styles.chartText} style={{ position: "absolute", left: 8, top: MARGIN.top + 4, margin: 0, fontSize: 13, color: "var(--fg-2)" }}>
            {emptyText}
          </p>
        ) : (
          <span id={hintId} className="sr-only-glass">
            Use the left and right arrow keys to change column.
          </span>
        )}
      </div>
      <div className={styles.axis} style={{ height: H }} aria-hidden="true">
        <div className={styles.axisSizer}>
          <div>{domainLabel}</div>
          {tickValues.map((t) => (
            <div key={t}>{formatTick(t)}</div>
          ))}
          {showAverage ? <div>{averageLabel}</div> : null}
        </div>
        {tickValues.map((t) => (
          <span key={`s${t}`} className={styles.axisStub} style={{ top: y(t) }} />
        ))}
        {tickValues.map((t) =>
          hiddenTick(t) ? null : (
            <span key={`l${t}`} className={styles.axisTick} style={{ top: y(t) }}>
              {formatTick(t)}
            </span>
          ),
        )}
        {avgY != null ? (
          <span className={styles.axisAvg} style={{ top: avgY, background: metricVar(averageColor) }}>
            {averageLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
