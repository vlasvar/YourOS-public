import { describe, expect, it } from "vitest";

import { browseSummaries, type BrowseSources } from "@/lib/browse-summaries";
import { demoAnnualOutlook, demoFinanceTables } from "@/lib/finance/fixtures";
import { buildSnapshot } from "@/lib/finance/selectors";
import { demoNutritionMatrix, demoPortfolio } from "@/lib/insights/demo-fixtures";
import { parseNutritionRows } from "@/lib/nutrition-model";
import { demoProperties } from "@/lib/properties-fixtures";

const TODAY = "2026-11-14";
const NOW = new Date("2026-11-14T10:00:00Z");

const full = (): BrowseSources => ({
  snapshot: buildSnapshot(demoFinanceTables(), NOW),
  debts: [
    { id: "1", name: "Test loan", currentBalance: 12340, monthlyPayment: 1 },
    { id: "2", name: "Test card", currentBalance: null, monthlyPayment: null },
  ],
  outlook: demoAnnualOutlook(),
  level2: { monthlyEssentials: 800, target: 2400, saved: 600, savingsAccountFound: true, remaining: 1800, percent: 25, nextDebt: null },
  portfolio: demoPortfolio(TODAY),
  properties: demoProperties(TODAY),
  statements: { latest: "2026-11-13" },
  nutrition: parseNutritionRows(demoNutritionMatrix(TODAY)),
});

const none: BrowseSources = { snapshot: null, debts: null, outlook: null, level2: null, portfolio: null, properties: null, statements: null };

describe("browseSummaries", () => {
  it("gives every row a real figure when all sources load", () => {
    const s = browseSummaries(full(), TODAY);
    for (const [id, summary] of Object.entries(s)) expect(summary.value, id).not.toBe("—");
    expect(s.debt.value).toMatch(/12\.340/);
    expect(s.debt.lead).toContain("1 no balance");
    expect(s.goals.value).toBe("25%");
    expect(s.documents.value).toBe("13/11/2026");
    expect(s.leases.lead).toContain("2 rented properties");
    expect(s.leases.value).toMatch(/700/);
    expect(s.insurance.value).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(s.nutrition.lead).toBe("Calories · 14/11/2026");
    expect(s.nutrition.value).toMatch(/^[\d.]+–[\d.]+ kcal$/);
  });

  it("a failed source blanks only its own row", () => {
    const s = browseSummaries({ ...full(), outlook: null, properties: null }, TODAY);
    expect(s.leases.value).toBe("—");
    expect(s.accounts.value).not.toBe("—");
    expect(s.investments.value).not.toBe("—");
  });

  it("is all dashes, never zero, with no data", () => {
    const s = browseSummaries(none, TODAY);
    for (const summary of Object.values(s)) expect(summary.value).toBe("—");
    expect(Object.keys(s)).not.toContain("attention");
  });
});
