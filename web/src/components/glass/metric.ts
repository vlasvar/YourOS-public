/** One colour per metric, identical in both themes (globals.css `--c-*`). */
export const METRIC_COLORS = [
  "cash",
  "day",
  "spend",
  "count",
  "max",
  "doc",
  "bills",
  "food",
  "move",
  "self",
  "health",
  "home",
  "in",
  "debt",
  "goal",
  "other",
] as const;

export type MetricColor = (typeof METRIC_COLORS)[number];

/** `var(--c-spend)` for `"spend"`. */
export function metricVar(color: MetricColor): string {
  return `var(--c-${color})`;
}
