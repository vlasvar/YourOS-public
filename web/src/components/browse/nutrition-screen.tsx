"use client";

import { Beef, Check, Flame, HelpCircle, Minus, Scale, TrendingDown, TrendingUp, Utensils, Wheat } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  ChartHint,
  ChartLegend,
  ChartReadout,
  PeriodNav,
  PinnedCard,
  ReadoutPills,
  ReadoutRow,
  ScrubChart,
  Segmented,
  UNKNOWN,
  formatLongDate,
  formatNumber,
  formatShortDate,
  type MetricColor,
  type ScrubBar,
} from "@/components/glass";
import { addDays, type Iso } from "@/lib/insights/dates";
import { period, shiftPeriod } from "@/lib/insights/periods";
import {
  NUTRITION_TARGETS,
  dayPoints,
  nutritionModel,
  type NutritionDay,
  type NutritionMeal,
  type NutritionMetric,
  type Range,
  type TargetStatus,
  type WeightPoint,
} from "@/lib/nutrition-model";

import { CategoryPage, type BrowseRecord } from "./category-page";
import browseStyles from "./browse.module.css";
import styles from "./nutrition.module.css";
import { numberFormat, dateFormat } from "@/lib/locale";

export type NutritionScreenProps = {
  meals: NutritionMeal[];
  /** Athens calendar day (ISO), from the server. */
  today: Iso;
  /** Name of the tab whose read failed, if any. */
  error?: string | null;
};

const fmt = numberFormat( { maximumFractionDigits: 0 });
const fmt1 = numberFormat( { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "970–1.550" / "1.900" when both ends match / "—" when a bound is unknown. */
export function formatRange(r: Range | null): string {
  if (!r || r.min === null || r.max === null) return UNKNOWN;
  return r.min === r.max ? fmt.format(r.min) : `${fmt.format(r.min)}–${fmt.format(r.max)}`;
}

const METRICS: Record<NutritionMetric, { label: string; unit: string; color: MetricColor; target: string; line: number }> = {
  kcal: {
    label: "Calories",
    unit: "kcal",
    color: "food",
    target: `target ${fmt.format(NUTRITION_TARGETS.kcal.min)}–${fmt.format(NUTRITION_TARGETS.kcal.max)} kcal`,
    line: NUTRITION_TARGETS.kcal.max,
  },
  protein: {
    label: "Protein",
    unit: "g",
    color: "health",
    target: `target ≥ ${NUTRITION_TARGETS.proteinMin} g`,
    line: NUTRITION_TARGETS.proteinMin,
  },
  carbs: {
    label: "Carbohydrates",
    unit: "g",
    color: "home",
    target: `limit < ${NUTRITION_TARGETS.carbsBelow} g`,
    line: NUTRITION_TARGETS.carbsBelow,
  },
};

const STATUS_TEXT: Record<TargetStatus, string> = {
  met: "Within target",
  under: "Below target",
  over: "Above target",
  unclear: "Uncertain: the range crosses the limit",
  unknown: "Missing value",
};

/** Target status as icon + words, never colour alone. */
export function TargetBadge({ status }: { status: TargetStatus | null }) {
  if (!status) return null;
  const Icon = status === "met" ? Check : status === "under" ? TrendingDown : status === "over" ? TrendingUp : status === "unclear" ? Minus : HelpCircle;
  const tone = status === "met" ? styles.ok : status === "under" || status === "over" ? styles.bad : styles.flat;
  return (
    <span className={`${styles.badge} ${tone}`} data-status={status}>
      <Icon aria-hidden="true" strokeWidth={2.4} />
      {STATUS_TEXT[status]}
    </span>
  );
}

const VIEWS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;
type View = (typeof VIEWS)[number]["value"];

const METRIC_OPTIONS = (Object.keys(METRICS) as NutritionMetric[]).map((value) => ({ value, label: METRICS[value].label }));

const rowDate = dateFormat( { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const dayLabel = (today: Iso) => (date: Iso) => (date === today ? "Today, " : "") + formatLongDate(date);

function DailyChart({ days, today }: { days: NutritionDay[]; today: Iso }) {
  const [metric, setMetric] = useState<NutritionMetric>("kcal");
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<Iso | null>(null);
  const [picked, setPicked] = useState<Iso | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const p = period(view, anchor ?? today);
  const isCurrent = p.key === period(view, today).key;
  const m = METRICS[metric];
  const points = useMemo(() => dayPoints(days, metric, p.start, p.end, today), [days, metric, p.start, p.end, today]);
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const label = dayLabel(today);
  const bars: ScrubBar[] = points.map((pt) => ({
    key: pt.date,
    date: pt.date,
    label: label(pt.date),
    value: pt.mid,
    detail: pt.range ? `range ${formatRange(pt.range)} ${m.unit}, ${pt.status ? STATUS_TEXT[pt.status] : ""}` : undefined,
  }));
  const live = points.flatMap((pt, i) => (pt.mid !== null ? [i] : []));
  const pickedIdx = picked ? points.findIndex((pt) => pt.date === picked && pt.mid !== null) : -1;
  const restIdx = pickedIdx >= 0 ? pickedIdx : (live[live.length - 1] ?? -1);
  const shownIdx = scrub ?? (restIdx >= 0 ? restIdx : null);
  const shown = shownIdx !== null ? points[shownIdx] : null;
  const shownDay = shown ? byDate.get(shown.date) ?? null : null;
  const first = days.length ? days[days.length - 1].date : today;

  const reset = () => {
    setPicked(null);
    setScrub(null);
  };

  return (
    <section className="glass glass-card" aria-label="Nutrition per day">
      <Segmented label="Size" fullWidth options={METRIC_OPTIONS} value={metric} onChange={(v) => setMetric(v)} />
      <Segmented
        label="Period"
        fullWidth
        options={VIEWS}
        value={view}
        onChange={(v) => {
          setAnchor(shown?.date ?? null);
          setView(v);
          reset();
        }}
      />
      <ReadoutRow>
        <ChartReadout
          eyebrow={`${m.label} of the day`}
          value={shown?.mid ?? null}
          unit={m.unit}
          formatValue={() => formatRange(shown?.range ?? null)}
          detail={<span data-testid="nutrition-readout-label">{shown ? label(shown.date) : p.label}</span>}
        />
        <PeriodNav
          onPrevious={() => {
            setAnchor(shiftPeriod(view, p.start, -1));
            reset();
          }}
          onNext={() => {
            const next = shiftPeriod(view, p.start, 1);
            if (next > today) return;
            setAnchor(next);
            reset();
          }}
          previousDisabled={p.start <= first}
          nextDisabled={isCurrent}
          currentLabel={view === "week" ? "Current week" : "Current month"}
          showCurrent={!isCurrent}
          onCurrent={() => {
            setAnchor(null);
            reset();
          }}
        />
      </ReadoutRow>
      <ScrubChart
        label={`${m.label} per day, ${p.label}. Drag to see each day.`}
        bars={bars}
        average={m.line}
        averageLabel={m.target}
        averageColor="other"
        selectedIndex={restIdx >= 0 ? restIdx : null}
        view={view}
        color={m.color}
        formatValue={(v) => `${fmt.format(v)} ${m.unit}`}
        formatTick={(v) => fmt.format(v)}
        emptyText="There is no record in this period"
        onScrub={setScrub}
        onSelect={(i) => setPicked(points[i]?.date ?? null)}
      />
      <ChartLegend
        items={[
          { label: "Column: midpoint of the range min–max", color: m.color },
          { label: `Dashed: ${m.target}`, color: "other" },
        ]}
      />
      <ChartHint>Drag your finger or the mouse across the bars.</ChartHint>
      <p className={styles.pillsLabel}>
        {shown ? label(shown.date) : p.label}
        {shown?.status ? (
          <>
            {" · "}
            <TargetBadge status={shown.status} />
          </>
        ) : null}
      </p>
      <ReadoutPills
        label="Day totals"
        items={[
          { label: "Calories", value: shownDay ? `${formatRange(shownDay.kcal)} kcal` : null, color: "food" },
          { label: "Protein", value: shownDay ? `${formatRange(shownDay.protein)} g` : null, color: "health" },
          { label: "Carbohydrates", value: shownDay ? `${formatRange(shownDay.carbs)} g` : null, color: "home" },
        ]}
      />
    </section>
  );
}

/** Weight readings as dots with the trailing 7-day mean as a line. The y axis fits the readings, not 0. */
export function WeightChart({ points }: { points: WeightPoint[] }) {
  // Drawn at its real pixel width so text and dots keep their size on every screen.
  const ref = useRef<HTMLElement>(null);
  const [W, setW] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w > 0) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (points.length === 0) return null;
  const H = 160;
  const pad = { l: 8, r: 40, t: 10, b: 22 };
  const values = points.flatMap((p) => [p.kg, p.trend]);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 2) {
    const mid = (hi + lo) / 2;
    lo = mid - 1;
    hi = mid + 1;
  }
  lo = Math.floor(lo - 0.25);
  hi = Math.ceil(hi + 0.25);
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const span = Math.max(t1 - t0, 6 * 86_400_000);
  const x = (iso: Iso) => pad.l + ((Date.parse(iso) - t0) / span) * (W - pad.l - pad.r);
  const y = (kg: number) => pad.t + ((hi - kg) / (hi - lo)) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.trend).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const summary =
    points.length === 1
      ? `One measurement: ${fmt1.format(last.kg)} kg at ${formatShortDate(last.date)}.`
      : `${points.length} measurements since ${formatShortDate(points[0].date)} until ${formatShortDate(last.date)}. Latest ${fmt1.format(last.kg)} kg, 7-day trend ${fmt1.format(last.trend)} kg.`;
  return (
    <figure className={styles.weightFigure} ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className={styles.weightSvg} role="img" aria-label={`Weight. ${summary}`}>
        {[hi, (hi + lo) / 2, lo].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className={styles.grid} />
            <text x={W - pad.r + 6} y={y(v) + 4} className={styles.axis}>
              {fmt1.format(v)}
            </text>
          </g>
        ))}
        {points.length > 1 ? <path d={line} className={styles.trend} /> : null}
        {points.map((p) => (
          <circle key={p.date} cx={x(p.date)} cy={y(p.kg)} r={3.5} className={styles.dot} />
        ))}
        <text x={pad.l} y={H - 6} className={styles.axis}>
          {formatShortDate(points[0].date)}
        </text>
        {points.length > 1 ? (
          <text x={W - pad.r} y={H - 6} textAnchor="end" className={styles.axis}>
            {formatShortDate(last.date)}
          </text>
        ) : null}
      </svg>
      <figcaption className={styles.weightCaption}>{summary}</figcaption>
      <table className="sr-only-glass">
        <caption>Weight measurements</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Weight kg</th>
            <th scope="col">7-day trend kg</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <td>{formatShortDate(p.date)}</td>
              <td>{fmt1.format(p.kg)}</td>
              <td>{fmt1.format(p.trend)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function WeightCard({ points, change }: { points: WeightPoint[]; change: number | null }) {
  const last = points[points.length - 1] ?? null;
  return (
    <section className="glass glass-card" aria-label="Weight">
      <ReadoutRow>
        <ChartReadout
          eyebrow="Weight"
          value={last?.kg ?? null}
          unit="kg"
          formatValue={(v) => fmt1.format(v)}
          detail={
            last
              ? `${formatShortDate(last.date)} · 7-day trend ${fmt1.format(last.trend)} kg${
                  change === null ? "" : ` · ${change > 0 ? "▲ +" : change < 0 ? "▼ −" : ""}${fmt1.format(Math.abs(change))} kg over 7 days`
                }`
              : "There is no measurement yet in the Weight column_kg"
          }
        />
      </ReadoutRow>
      <WeightChart points={points} />
      {points.length ? (
        <ChartLegend
          items={[
            { label: "Dot: measurement", color: "day" },
            { label: "Line: 7-day average", color: "goal" },
          ]}
        />
      ) : null}
    </section>
  );
}

function record(day: NutritionDay, today: Iso): BrowseRecord {
  return {
    id: day.date,
    title: day.date === today ? "Today" : rowDate.format(new Date(day.date + "T00:00:00Z")),
    subtitle: (
      <span className={browseStyles.sub}>
        <span>{`Prot. ${formatRange(day.protein)} g`}</span>
        <span>{`Carbs ${formatRange(day.carbs)} g`}</span>
        {day.weightKg !== null ? <span>{`${fmt1.format(day.weightKg)} kg`}</span> : null}
      </span>
    ),
    amount: (
      <span className={styles.rowAmount}>
        {formatRange(day.kcal)}
        <span className={styles.rowUnit}>kcal</span>
      </span>
    ),
    icon: <Utensils />,
    iconColor: "food",
    sheetTitle: formatLongDate(day.date),
    sheetDescription: "Day totals from the columns min–max",
    fields: [
      { label: "Calories", value: <>{formatRange(day.kcal)} kcal <TargetBadge status={day.status.kcal} /></> },
      { label: "Protein", value: <>{formatRange(day.protein)} g <TargetBadge status={day.status.protein} /></> },
      { label: "Carbohydrates", value: <>{formatRange(day.carbs)} g <TargetBadge status={day.status.carbs} /></> },
      { label: "Weight", value: day.weightKg === null ? null : `${fmt1.format(day.weightKg)} kg` },
    ],
    extra: (
      <>
        <h3 className={styles.mealsTitle}>Meals</h3>
        <div className={styles.tableWrap}>
          <table className={styles.meals}>
            <caption className="sr-only-glass">Meals of {formatShortDate(day.date)}</caption>
            <thead>
              <tr>
                <th scope="col">No.</th>
                <th scope="col">Description</th>
                <th scope="col">kcal</th>
                <th scope="col">Prot. g</th>
                <th scope="col">Carbs g</th>
              </tr>
            </thead>
            <tbody>
              {day.meals.map((m, i) => (
                <tr key={`${m.seq ?? "x"}-${i}`}>
                  <td>{m.seq === null ? UNKNOWN : formatNumber(m.seq)}</td>
                  <td>
                    {m.description ?? UNKNOWN}
                    {m.accuracy || m.note ? <span className={styles.mealNote}>{[m.accuracy, m.note].filter(Boolean).join(" · ")}</span> : null}
                  </td>
                  <td>{formatRange(m.kcal)}</td>
                  <td>{formatRange(m.protein)}</td>
                  <td>{formatRange(m.carbs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    ),
  };
}

export function NutritionScreen({ meals, today, error }: NutritionScreenProps) {
  const model = useMemo(() => nutritionModel(meals), [meals]);
  const d = model.latest;
  const when = d ? (d.date === today ? "Today" : formatShortDate(d.date)) : undefined;
  const stale = d ? d.date < addDays(today, -1) : false;

  const pins = (
    <>
      <PinnedCard
        label="Calories"
        color="food"
        icon={<Flame />}
        when={when}
        value={d ? formatRange(d.kcal) : null}
        unit="kcal"
        over={d?.status.kcal === "over"}
        note={d ? <TargetBadge status={d.status.kcal} /> : METRICS.kcal.target}
      />
      <PinnedCard
        label="Protein"
        color="health"
        icon={<Beef />}

        value={d ? formatRange(d.protein) : null}
        unit="g"
        note={d ? <TargetBadge status={d.status.protein} /> : METRICS.protein.target}
      />
      <PinnedCard
        label="Carbohydrates"
        color="home"
        icon={<Wheat />}

        value={d ? formatRange(d.carbs) : null}
        unit="g"
        over={d?.status.carbs === "over"}
        note={d ? <TargetBadge status={d.status.carbs} /> : METRICS.carbs.target}
      />
    </>
  );

  return (
    <CategoryPage
      title="Nutrition"
      color="food"
      icon={<Scale />}
      description={`Day totals from the estimates min–max of each meal. Targets: ${fmt.format(NUTRITION_TARGETS.kcal.min)}–${fmt.format(
        NUTRITION_TARGETS.kcal.max,
      )} kcal, protein ≥ ${NUTRITION_TARGETS.proteinMin} g, carbohydrates < ${NUTRITION_TARGETS.carbsBelow} g.`}
      headerChips={
        stale && d ? <span className={`${styles.badge} ${styles.flat}`}>Last record {formatShortDate(d.date)}</span> : undefined
      }
      pins={!error && d ? pins : undefined}
      pinsLabel="Last day"
      chart={!error && d ? <DailyChart days={model.days} today={today} /> : undefined}
      before={!error && d ? <WeightCard points={model.weight} change={model.weekTrendChange} /> : undefined}
      listLabel="Days"
      groups={[{ key: "days", header: "Days", records: model.days.map((day) => record(day, today)) }]}
      sheetSize="wide"
      empty={{
        title: "There are no records yet",
        detail: (
          <>
            Meals are entered in the <b>Nutrition</b> of Google Sheet, one meal per row with a range min–max. As soon as there are rows, they will
            appear here.
          </>
        ),
      }}
      error={error ? { source: error, detail: `Reading the sheet “${error}” failed. Check that the tab exists in the Google Sheet.` } : null}
      footnote={
        <p>
          The values are estimates and are written in the Sheet outside the app; the app only reads them. A day is “within target” only when its whole
          range is within it; when the range crosses the limit, it shows as uncertain. This is not medical advice.
        </p>
      }
    />
  );
}
