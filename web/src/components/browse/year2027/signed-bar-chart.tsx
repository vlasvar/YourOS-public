"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { formatEuro, metricVar, type MetricColor } from "@/components/glass";
import styles from "@/components/glass/glass.module.css";
import { CHART_HEIGHT as H, MARGIN, bandLayout, nearestLive, niceMax, pct, tickIncrement } from "@/components/glass/scrub-geometry";

/**
 * A local twin of the glass <ScrubChart/> that can draw NEGATIVE bars.
 * The shared chart clamps values at 0 (its y scale is `max(v, 0)`), which
 * would hide a period whose room is below zero. Same visual rules (glass
 * classes, band layout, right axis with ~3 nice ticks, dashed reference
 * line, pointer capture + keyboard slider); bars below zero hang from the
 * zero line in the "bad" colour.
 */

export type SignedBar = {
  key: string;
  /** Short x label ("Ιαν"). */
  tick: string;
  /** Readout / screen-reader label ("Ιανουάριος · 25/12 – 24/01"). */
  label: string;
  value: number | null;
  /** Optional marker (e.g. the recorded actual). */
  marker?: number | null;
};

export type SignedBarChartProps = {
  bars: readonly SignedBar[];
  label: string;
  selectedIndex?: number | null;
  color?: MetricColor;
  /** Dashed horizontal reference line (e.g. the monthly living target). */
  reference?: number | null;
  referenceLabel?: string;
  referenceColor?: MetricColor;
  markerColor?: MetricColor;
  onScrub?: (index: number | null) => void;
  onSelect?: (index: number) => void;
  formatValue?: (value: number) => string;
  formatTick?: (value: number) => string;
};

const round = (n: number) => Math.round(n * 1e9) / 1e9;

/** Signed domain: [min, max] niced like d3, always containing 0. */
export function signedDomain(values: readonly (number | null | undefined)[]): { min: number; max: number } {
  const live = values.filter((v): v is number => v != null && Number.isFinite(v));
  const hi = Math.max(0, ...live);
  const lo = Math.min(0, ...live);
  const max = hi > 0 ? niceMax(hi * 1.1) : lo < 0 ? 0 : 10;
  const min = lo < 0 ? -niceMax(-lo * 1.1) : 0;
  return { min, max };
}

/** d3-style ticks over a signed domain (always includes 0). */
export function signedTicks(min: number, max: number, count = 3): number[] {
  if (!(max > min)) return [0];
  const inc = tickIncrement(min, max, count);
  const out: number[] = [];
  if (inc > 0) {
    for (let i = Math.ceil(min / inc); i <= Math.floor(max / inc); i++) out.push(round(i * inc));
  } else if (inc < 0) {
    for (let i = Math.ceil(min * -inc); i <= Math.floor(max * -inc); i++) out.push(round(i / -inc));
  }
  return out.includes(0) ? out : [...out, 0].sort((a, b) => a - b);
}

export function SignedBarChart({
  bars,
  label,
  selectedIndex = null,
  color = "cash",
  reference = null,
  referenceLabel = "target",
  referenceColor = "count",
  markerColor = "day",
  onScrub,
  onSelect,
  formatValue = formatEuro,
  formatTick = formatEuro,
}: SignedBarChartProps) {
  const uid = useId();
  const hintId = `${uid}-hint`;
  const [active, setActive] = useState<number | null>(null);
  const lastScrub = useRef<number | null>(null);

  const n = bars.length;
  const live = useMemo(() => bars.flatMap((b, i) => (b.value != null && Number.isFinite(b.value) ? [i] : [])), [bars]);
  const hasData = live.length > 0;
  const { min, max } = useMemo(
    () => signedDomain([...bars.map((b) => b.value), ...bars.map((b) => b.marker ?? null), reference]),
    [bars, reference],
  );
  const top = MARGIN.top;
  const bottom = H - MARGIN.bottom;
  const y = (v: number) => bottom - ((v - min) / (max - min)) * (bottom - top);
  const y0 = y(0);
  const tickValues = signedTicks(min, max, 3);
  const band = bandLayout(n);
  const showRef = reference != null && Number.isFinite(reference) && hasData;
  const refY = showRef ? y(reference as number) : null;

  const restIndex = selectedIndex != null && live.includes(selectedIndex) ? selectedIndex : hasData ? live[0] : null;
  const currentIndex = active ?? restIndex;

  const describe = (i: number) => {
    const bar = bars[i];
    if (!bar) return "";
    return `${bar.label}, ${bar.value == null ? "—" : formatValue(bar.value)}`;
  };

  const scrubTo = (index: number | null) => {
    setActive(index);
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

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasData) return;
    if (event.key === "Escape") {
      release();
      return;
    }
    const position = currentIndex == null ? 0 : Math.max(0, live.indexOf(currentIndex));
    let next: number | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = Math.max(0, position - 1);
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = Math.min(live.length - 1, position + 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = live.length - 1;
    if (next == null) return;
    event.preventDefault();
    scrubTo(live[next]);
    onSelect?.(live[next]);
  };

  const hiddenTick = (t: number) => refY != null && Math.abs(y(t) - refY) < 12;

  return (
    <div className={styles.chart}>
      <div
        className={hasData ? styles.plot : `${styles.plot} ${styles.plotEmpty}`}
        style={{ height: H }}
        role={hasData ? "slider" : "img"}
        tabIndex={hasData ? 0 : undefined}
        aria-label={label}
        aria-describedby={hasData ? hintId : undefined}
        aria-orientation={hasData ? "horizontal" : undefined}
        aria-valuemin={hasData ? 0 : undefined}
        aria-valuemax={hasData ? n - 1 : undefined}
        aria-valuenow={hasData && currentIndex != null ? currentIndex : undefined}
        aria-valuetext={hasData && currentIndex != null ? describe(currentIndex) : undefined}
        onPointerDown={(event) => {
          if (!hasData) return;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          scrubTo(indexFromPointer(event));
        }}
        onPointerMove={(event) => {
          if (hasData && (event.pointerType === "mouse" || event.buttons)) scrubTo(indexFromPointer(event));
        }}
        onPointerUp={(event) => {
          if (!hasData) return;
          const index = indexFromPointer(event);
          if (index != null) onSelect?.(index);
          if (event.pointerType !== "mouse") release();
        }}
        onPointerCancel={release}
        onPointerLeave={(event) => event.pointerType === "mouse" && release()}
        onBlur={release}
        onKeyDown={onKeyDown}
      >
        <svg width="100%" height={H} aria-hidden="true" focusable="false">
          {tickValues.map((t) => (
            <line key={`g${t}`} x1="0" x2="100%" y1={y(t)} y2={y(t)} style={{ stroke: "var(--chart-grid)" }} />
          ))}
          {bars.map((bar, i) => (
            <text key={`t${bar.key}`} className={styles.chartText} x={pct(band.x(i) + band.bandwidth / 2)} y={H - 8} textAnchor="middle">
              {bar.tick}
            </text>
          ))}
          {active != null ? (
            <line
              x1={pct(band.x(active) + band.bandwidth / 2)}
              x2={pct(band.x(active) + band.bandwidth / 2)}
              y1={top}
              y2={bottom}
              style={{ stroke: "var(--fg-2)", strokeWidth: 1 }}
            />
          ) : null}
          {live.map((i) => {
            const v = bars[i].value as number;
            const negative = v < 0;
            // 0 is a real zero: a 3px stub above the line.
            const yTop = negative ? y0 : Math.min(y(v), y0 - 3);
            const height = negative ? Math.max(y(v) - y0, 3) : y0 - yTop;
            const dim = active != null && active !== i;
            return (
              <rect
                key={bars[i].key}
                className={styles.bar}
                data-negative={negative ? "" : undefined}
                x={pct(band.x(i))}
                width={pct(band.bandwidth)}
                y={yTop}
                height={height}
                rx={4}
                style={{
                  fill: negative ? "var(--bad)" : metricVar(color),
                  opacity: dim ? 0.35 : 1,
                  outline: "none",
                }}
              />
            );
          })}
          {selectedIndex != null && active == null && live.includes(selectedIndex) ? (
            <rect
              x={pct(band.x(selectedIndex) - band.step * 0.06)}
              width={pct(band.bandwidth + band.step * 0.12)}
              y={top}
              height={bottom - top}
              rx={6}
              style={{ fill: "none", stroke: "var(--fg-2)", strokeWidth: 1, strokeDasharray: "2 3" }}
            />
          ) : null}
          <line x1="0" x2="100%" y1={y0} y2={y0} style={{ stroke: "var(--chart-axis)" }} />
          {refY != null ? (
            <line
              x1="0"
              x2="100%"
              y1={refY}
              y2={refY}
              style={{ stroke: metricVar(referenceColor), strokeWidth: 1.5, strokeDasharray: "5 4" }}
            />
          ) : null}
          {bars.map((bar, i) =>
            bar.marker != null && Number.isFinite(bar.marker) ? (
              <circle
                key={`m${bar.key}`}
                cx={pct(band.x(i) + band.bandwidth / 2)}
                cy={y(bar.marker)}
                r={5}
                style={{ fill: "var(--panel)", stroke: metricVar(markerColor), strokeWidth: 2.5 }}
              />
            ) : null,
          )}
        </svg>
        {hasData ? (
          <span id={hintId} className="sr-only-glass">
            Use the left and right arrow keys to change cycle.
          </span>
        ) : null}
      </div>
      <div className={styles.axis} style={{ height: H }} aria-hidden="true">
        <div className={styles.axisSizer}>
          {tickValues.map((t) => (
            <div key={t}>{formatTick(t)}</div>
          ))}
          {showRef ? <div>{referenceLabel}</div> : null}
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
        {refY != null ? (
          <span className={styles.axisAvg} style={{ top: refY, background: metricVar(referenceColor) }}>
            {referenceLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
