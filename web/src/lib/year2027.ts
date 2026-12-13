import type { AnnualIncomeEvent, AnnualOutlook } from "@/lib/finance/year-outlook";
import { cycleOf } from "@/lib/payroll-calendar";
import {
  fix,
  projectYear,
  resolveScenario,
  yearFlows,
  yearTotals,
  type ProjectedPeriod,
  type YearScenario,
  type YearScenarioInput,
  type YearTotals,
} from "@/lib/finance/year-projection";

/**
 * View model for /browse/2027. Every number comes from lib/finance/year-projection.ts
 * (the maths moved unchanged from the old /budget YearView); this file only
 * arranges it for the screen and adds labels. No maths is re-implemented here.
 */

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** One period as the screen shows it. */
export type YearPeriodView = {
  period: ProjectedPeriod;
  name: string;
  /** "25/12 – 24/01". */
  range: string;
  income: number;
  /** Everything the cycle pays before living: income with extras minus the room. */
  obligations: number;
  /** The room for living (the old page's per-period amount). */
  room: number;
  /** Room after the monthly living target; null without a target. */
  afterTarget: number | null;
  /** The old cash-flow chart's row for this period (Budget and Actual). */
  flow: ReturnType<typeof yearFlows>[number];
};

export type YearModel = {
  scenario: YearScenario;
  projection: ProjectedPeriod[];
  totals: YearTotals;
  flows: ReturnType<typeof yearFlows>;
  periods: YearPeriodView[];
  /** Property-tax instalments that fall inside 2027 in this scenario. */
  taxMonths: number;
  /** Size of one ENFIA instalment (yearlyEnfia / installments), as the old page showed it. */
  enfiaInstallment: number;
  baseAnnualIncome: number;
  extrasAnnual: number;
  /** Average room for living per period (annual room / 12). */
  roomPerMonth: number;
  /** Sums of the old chart's three Budget columns. */
  flowTotals: { income: number; expenses: number; delta: number };
  hasActual: boolean;
};

const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function yearModel(data: AnnualOutlook, input: YearScenarioInput): YearModel {
  const scenario = resolveScenario(data, input);
  const projection = projectYear(data, scenario);
  const totals = yearTotals(projection, scenario.monthlyTarget);
  const flows = yearFlows(projection, scenario.monthlyTarget);
  const baseAnnualIncome = fix(data.monthlyIncome * 12);
  const periods = projection.map((p, i) => ({
    period: p,
    name: MONTH_NAMES[p.month - 1] ?? p.label,
    range: `${dm(p.start)} – ${dm(p.end)}`,
    income: p.incomeWithExtras,
    obligations: fix(p.incomeWithExtras - p.spendable),
    room: p.spendable,
    afterTarget: p.postLiving,
    flow: flows[i],
  }));
  return {
    scenario,
    projection,
    totals,
    flows,
    periods,
    taxMonths: projection.filter((p) => p.enfia > 0).length,
    enfiaInstallment: scenario.yearlyEnfia / scenario.installments,
    baseAnnualIncome,
    extrasAnnual: fix(totals.income - baseAnnualIncome),
    roomPerMonth: fix(totals.spending / 12),
    flowTotals: {
      income: flows.reduce((s, r) => s + r.income, 0),
      expenses: flows.reduce((s, r) => s + r.expenses, 0),
      delta: flows.reduce((s, r) => s + r.delta, 0),
    },
    hasActual: flows.some((r) => r.actualIncome !== null),
  };
}

/** The payroll cycle an income event falls in, named after the month the cycle ends in. */
export function incomeCycleName(date: string): string {
  return MONTH_NAMES[Number(cycleOf(date).end.slice(5, 7)) - 1] ?? "—";
}

/** The amount an income event contributes in the current scenario (the bonus follows the toggle). */
export function incomeEventAmount(event: AnnualIncomeEvent, scenario: YearScenario): number {
  return event.kind === "performance" ? (scenario.bonusEnabled ? scenario.plannedBonus : 0) : event.amount;
}

export const ENFIA_COUNT_OPTIONS = [
  { value: "8", label: "8 instalments (scenario)" },
  { value: "12", label: "12 instalments (standard)" },
] as const;

export const ENFIA_START_OPTIONS = [
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
] as const;
