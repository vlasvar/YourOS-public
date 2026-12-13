import type { AnnualOutlook, AnnualPeriod } from "@/lib/finance/year-outlook";

/** Moved unchanged from components/budget/year-view.tsx. Pure, no React. */
export const fix = (x: number) => Math.round(x * 100) / 100;

export type YearScenarioInput = {
  mobile: string;
  electricity: string;
  water: string;
  landline: string;
  propertyAmount: string;
  propertyCount: string;
  propertyStart: string;
  tax: boolean;
  bonusEnabled: boolean;
  bonusAmount: string;
  target: string;
};

export type YearScenario = {
  monthlyMobile: number;
  monthlyElectricity: number;
  monthlyLandline: number;
  quarterlyWater: number;
  yearlyEnfia: number;
  installments: number;
  firstInstallment: number;
  plannedBonus: number;
  monthlyTarget: number | null;
  tax: boolean;
  bonusEnabled: boolean;
};

export const scenarioValue = (v: string, baseline: number) =>
  v.trim() !== "" && Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : baseline;

export function defaultScenarioInput(data: AnnualOutlook): YearScenarioInput {
  return {
    mobile: String(data.utilityEstimates.mobile),
    electricity: String(data.utilityEstimates.electricity),
    water: String(data.utilityEstimates.water),
    landline: String(data.utilityEstimates.landline),
    propertyAmount: String(data.propertyTaxEstimate.annual),
    propertyCount: String(data.propertyTaxEstimate.installments),
    propertyStart: String(data.propertyTaxEstimate.startMonth),
    tax: false,
    bonusEnabled: true,
    bonusAmount: "3000",
    target: "650",
  };
}

export function resolveScenario(data: AnnualOutlook, input: YearScenarioInput): YearScenario {
  const val = scenarioValue;
  return {
    monthlyMobile: val(input.mobile, data.utilityEstimates.mobile),
    monthlyElectricity: val(input.electricity, data.utilityEstimates.electricity),
    monthlyLandline: val(input.landline, data.utilityEstimates.landline),
    quarterlyWater: val(input.water, data.utilityEstimates.water),
    yearlyEnfia: val(input.propertyAmount, data.propertyTaxEstimate.annual),
    installments: val(input.propertyCount, data.propertyTaxEstimate.installments),
    firstInstallment: val(input.propertyStart, data.propertyTaxEstimate.startMonth),
    plannedBonus: val(input.bonusAmount, 3000),
    monthlyTarget: input.target.trim() !== "" && Number.isFinite(Number(input.target))
      ? Math.max(0, Number(input.target)) : null,
    tax: input.tax,
    bonusEnabled: input.bonusEnabled,
  };
}

export type ProjectedPeriod = AnnualPeriod & {
  pendingTax: number;
  monthBills: number;
  enfia: number;
  extraIncome: AnnualPeriod["incomeEvents"];
  incomeWithExtras: number;
  spendable: number;
  postLiving: number | null;
};

export function projectYear(data: AnnualOutlook, s: YearScenario): ProjectedPeriod[] {
  const { monthlyMobile, monthlyElectricity, monthlyLandline, quarterlyWater, firstInstallment,
    installments, yearlyEnfia, tax, monthlyTarget, bonusEnabled, plannedBonus } = s;
  return data.periods.map(p => {
    const extraIncome = p.incomeEvents.map(item => item.kind === "performance"
      ? { ...item, amount: bonusEnabled ? plannedBonus : 0 } : item).filter(item => item.amount > 0);
    const topUps = fix(extraIncome.reduce((sum, item) => sum + item.amount, 0));
    const incomeWithExtras = fix(p.income + topUps);
    const pendingTax = tax && p.month >= 3 ? data.potentialTax114 : 0;
    const monthBills = monthlyMobile + monthlyElectricity + monthlyLandline +
      (data.utilityEstimates.waterMonths.includes(p.month) ? quarterlyWater : 0);
    const enfia = p.month >= firstInstallment && p.month < firstInstallment + installments ? yearlyEnfia / installments : 0;
    const spendable = fix(p.baseRoom - monthBills - enfia - pendingTax + topUps);
    return { ...p, pendingTax, monthBills, enfia: fix(enfia), extraIncome, incomeWithExtras, spendable,
      postLiving: monthlyTarget === null ? null : fix(spendable - monthlyTarget) };
  });
}

export type YearTotals = { income: number; fixed: number; spending: number; leftover: number | null };

export function yearTotals(projection: ProjectedPeriod[], monthlyTarget: number | null): YearTotals {
  return {
    income: fix(projection.reduce((s, p) => s + p.incomeWithExtras, 0)),
    fixed: fix(projection.reduce((s, p) => s + p.fixed + p.monthBills + p.enfia +
      p.charges.reduce((a, c) => a + c.amount, 0) + p.pendingTax, 0)),
    spending: fix(projection.reduce((s, p) => s + p.spendable, 0)),
    leftover: monthlyTarget === null ? null : fix(projection.reduce((s, p) => s + (p.postLiving ?? 0), 0)),
  };
}

export function yearFlows(projection: ProjectedPeriod[], monthlyTarget: number | null) {
  return projection.map(p => ({
    label: p.label, income: p.incomeWithExtras,
    expenses: fix(p.incomeWithExtras - p.spendable + (monthlyTarget ?? 0)),
    delta: fix(p.spendable - (monthlyTarget ?? 0)),
    actualIncome: p.actual?.income ?? null, actualExpenses: p.actual?.expenses ?? null, actualDelta: p.actual?.delta ?? null,
  }));
}
