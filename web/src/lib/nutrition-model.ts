/**
 * Pure model of the Διατροφή screen. Input is the raw `Nutrition` matrix
 * (header in row 0) as read from the active register; output is plain,
 * serialisable data. The app only reads this tab and never writes it.
 *
 * Each meal is logged as an estimate range (min–max). A day's total is the sum
 * of the meal minimums and the sum of the meal maximums. A meal with a missing
 * bound makes that day's bound unknown (`null`): an unknown is never counted
 * as 0.
 */
import { addDays, round2, type Iso } from "@/lib/insights/dates";
import { num, parseSheetDate } from "@/lib/insights/obligation-buckets";

/** Daily targets set by the owner: 1,900–2,000 kcal, at least 130 g protein, under 50 g carbs. */
export const NUTRITION_TARGETS = {
  kcal: { min: 1900, max: 2000 },
  proteinMin: 130,
  carbsBelow: 50,
} as const;

export type Range = { min: number | null; max: number | null };

export type NutritionMeal = {
  date: Iso;
  seq: number | null;
  description: string | null;
  kcal: Range;
  protein: Range;
  carbs: Range;
  weightKg: number | null;
  accuracy: string | null;
  source: string | null;
  note: string | null;
};

/**
 * Like the shared `num`, but "120.5" (one dot, one or two decimals, no comma)
 * is a decimal point, not a thousands separator, so a typed weight is not
 * read as 1205. "1.200" stays one thousand two hundred.
 */
export function nutritionNumber(v: unknown): number | null {
  if (typeof v === "string" && /^\s*-?\d+\.\d{1,2}\s*$/.test(v)) return parseFloat(v);
  return num(v);
}

const text = (v: unknown): string | null => {
  const s = String(v ?? "").trim();
  return s ? s : null;
};

/**
 * `Nutrition`!A1:M, header in row 0. Columns: A Ημερομηνία, B Α/Α γεύματος,
 * C Περιγραφή, D kcal_min, E kcal_max, F Πρωτεΐνη_g_min, G Πρωτεΐνη_g_max,
 * H Υδατ_g_min, I Υδατ_g_max, J Βάρος_kg, K Ακρίβεια, L Πηγή, M Σημείωση.
 * Rows without a readable date are skipped.
 */
export function parseNutritionRows(values: readonly (readonly unknown[])[]): NutritionMeal[] {
  const out: NutritionMeal[] = [];
  for (const r of values.slice(1)) {
    const date = parseSheetDate(r[0]);
    if (!date) continue;
    const weight = nutritionNumber(r[9]);
    out.push({
      date,
      seq: nutritionNumber(r[1]),
      description: text(r[2]),
      kcal: { min: nutritionNumber(r[3]), max: nutritionNumber(r[4]) },
      protein: { min: nutritionNumber(r[5]), max: nutritionNumber(r[6]) },
      carbs: { min: nutritionNumber(r[7]), max: nutritionNumber(r[8]) },
      weightKg: weight !== null && weight > 0 ? weight : null,
      accuracy: text(r[10]),
      source: text(r[11]),
      note: text(r[12]),
    });
  }
  return out;
}

/* --------------------------------------------------------------- targets */

/**
 * - `met`: the whole range is on target.
 * - `under` / `over`: the whole range misses on that side.
 * - `unclear`: the range straddles a target bound, so the estimate cannot tell.
 * - `unknown`: a bound is missing.
 */
export type TargetStatus = "met" | "under" | "over" | "unclear" | "unknown";

const known = (r: Range): r is { min: number; max: number } => r.min !== null && r.max !== null;

export function kcalStatus(r: Range): TargetStatus {
  if (!known(r)) return "unknown";
  const { min, max } = NUTRITION_TARGETS.kcal;
  if (r.min >= min && r.max <= max) return "met";
  if (r.max < min) return "under";
  if (r.min > max) return "over";
  return "unclear";
}

export function proteinStatus(r: Range): TargetStatus {
  if (!known(r)) return "unknown";
  if (r.min >= NUTRITION_TARGETS.proteinMin) return "met";
  if (r.max < NUTRITION_TARGETS.proteinMin) return "under";
  return "unclear";
}

export function carbsStatus(r: Range): TargetStatus {
  if (!known(r)) return "unknown";
  if (r.max < NUTRITION_TARGETS.carbsBelow) return "met";
  if (r.min >= NUTRITION_TARGETS.carbsBelow) return "over";
  return "unclear";
}

/* ------------------------------------------------------------------ days */

export type NutritionDay = {
  date: Iso;
  meals: NutritionMeal[];
  kcal: Range;
  protein: Range;
  carbs: Range;
  /** The last weight written on that day, if any. */
  weightKg: number | null;
  status: { kcal: TargetStatus; protein: TargetStatus; carbs: TargetStatus };
};

function sum(values: (number | null)[]): number | null {
  if (values.length === 0 || values.some((v) => v === null)) return null;
  return round2((values as number[]).reduce((a, b) => a + b, 0));
}

const sumRange = (ranges: Range[]): Range => ({ min: sum(ranges.map((r) => r.min)), max: sum(ranges.map((r) => r.max)) });

/** One entry per logged day, newest first; meals in their logged order. */
export function nutritionDays(meals: readonly NutritionMeal[]): NutritionDay[] {
  const byDay = new Map<Iso, NutritionMeal[]>();
  for (const m of meals) {
    const list = byDay.get(m.date);
    if (list) list.push(m);
    else byDay.set(m.date, [m]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => {
      const ordered = [...list].sort((a, b) => (a.seq ?? Infinity) - (b.seq ?? Infinity));
      const kcal = sumRange(ordered.map((m) => m.kcal));
      const protein = sumRange(ordered.map((m) => m.protein));
      const carbs = sumRange(ordered.map((m) => m.carbs));
      const weights = ordered.map((m) => m.weightKg).filter((w): w is number => w !== null);
      return {
        date,
        meals: ordered,
        kcal,
        protein,
        carbs,
        weightKg: weights.length ? weights[weights.length - 1] : null,
        status: { kcal: kcalStatus(kcal), protein: proteinStatus(protein), carbs: carbsStatus(carbs) },
      };
    });
}

/* ---------------------------------------------------------------- weight */

export type WeightPoint = {
  date: Iso;
  kg: number;
  /** Mean of the weights recorded in the 7 days ending on this date. */
  trend: number;
};

/** Weight readings oldest first, each with its trailing 7-day mean. */
export function weightSeries(days: readonly NutritionDay[]): WeightPoint[] {
  const readings = days
    .filter((d): d is NutritionDay & { weightKg: number } => d.weightKg !== null)
    .map((d) => ({ date: d.date, kg: d.weightKg }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return readings.map((r) => {
    const from = addDays(r.date, -6);
    const window = readings.filter((x) => x.date >= from && x.date <= r.date);
    return { ...r, trend: round2(window.reduce((s, x) => s + x.kg, 0) / window.length) };
  });
}

/* ----------------------------------------------------------------- chart */

export type NutritionMetric = "kcal" | "protein" | "carbs";

export type DayPoint = {
  date: Iso;
  /** Midpoint of the day's range; `null` when there is no log or a bound is unknown. */
  mid: number | null;
  range: Range | null;
  status: TargetStatus | null;
};

/** One point per calendar day from `start` to `end` (capped at `today`); days without a log are `null`. */
export function dayPoints(days: readonly NutritionDay[], metric: NutritionMetric, start: Iso, end: Iso, today: Iso): DayPoint[] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const out: DayPoint[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const d = day <= today ? byDate.get(day) : undefined;
    if (!d) {
      out.push({ date: day, mid: null, range: null, status: null });
      continue;
    }
    const range = d[metric];
    out.push({
      date: day,
      mid: range.min !== null && range.max !== null ? round2((range.min + range.max) / 2) : null,
      range,
      status: d.status[metric],
    });
  }
  return out;
}

/* ----------------------------------------------------------------- model */

export type NutritionModel = {
  days: NutritionDay[];
  /** The newest logged day. */
  latest: NutritionDay | null;
  weight: WeightPoint[];
  latestWeight: WeightPoint | null;
  /** Change of the 7-day trend over the last 7 days (kg); `null` without an earlier reading. */
  weekTrendChange: number | null;
};

export function nutritionModel(meals: readonly NutritionMeal[]): NutritionModel {
  const days = nutritionDays(meals);
  const weight = weightSeries(days);
  const latestWeight = weight.length ? weight[weight.length - 1] : null;
  let weekTrendChange: number | null = null;
  if (latestWeight) {
    const cutoff = addDays(latestWeight.date, -7);
    const earlier = [...weight].reverse().find((w) => w.date <= cutoff);
    if (earlier) weekTrendChange = round2(latestWeight.trend - earlier.trend);
  }
  return { days, latest: days[0] ?? null, weight, latestWeight, weekTrendChange };
}
