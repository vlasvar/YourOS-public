import type { AnnualOutlook, AnnualPeriod } from "@/lib/finance/year-outlook";

/** Synthetic 2027 outlook (no real data) with hand-computable totals. */
export function syntheticOutlook(): AnnualOutlook {
  const periods: AnnualPeriod[] = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const charges = month === 4 ? [{ name: "Test annual charge", amount: 400, date: "2027-04-10", recordId: "c1", basis: "test" }] : [];
    const incomeEvents = month === 6
      ? [{ id: "bonus", name: "Test bonus", date: "2027-06-30", amount: 1, kind: "performance" as const, basis: "test" }]
      : month === 12
        ? [{ id: "gift", name: "Test gift", date: "2027-12-10", amount: 1000, kind: "statutory" as const, basis: "test" }]
        : [];
    return {
      month, label: `M${month}`, start: "2027-01-25", end: "2027-02-24",
      income: 3000, incomeEvents, fixed: 1000, charges, baseRoom: 2000 - (month === 4 ? 400 : 0),
    };
  });
  return {
    year: 2027, updatedAt: "2026-11-14", salary: 2000, receipt27: 500, allowance: 500,
    monthlyIncome: 3000, monthlyFixed: 1000, monthlyRoom: 2000,
    utilityEstimates: { electricity: 60, mobile: 30, landline: 20, water: 90, waterMonths: [2, 5, 8, 11] },
    propertyTaxEstimate: { annual: 480, installments: 8, startMonth: 3 },
    periods, knownCharges: [], incomeEvents: [], unpriced: [], notes: [], potentialTax114: 100,
  };
}
