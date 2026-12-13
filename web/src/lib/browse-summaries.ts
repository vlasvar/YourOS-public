/**
 * The live one-liners of the Περιήγηση index rows (pure; the server loader is
 * browse-data.ts). Kept apart from browse-model.ts so the models it uses
 * (investments, properties, year) can import browse-model without a cycle.
 */
import type { LevelProgress } from "@/lib/active-register/daily-budget";
import {
  accountsModel,
  debtModel,
  insuranceModel,
  type BrowseCategoryId,
  type CategorySummary,
  type DebtInput,
  type Nullable,
} from "@/lib/browse-model";
import type { AnnualOutlook } from "@/lib/finance/year-outlook";
import type { CommandCenterSnapshot } from "@/lib/finance/types";
import type { Iso } from "@/lib/insights/dates";
import { investmentsModel, type PortfolioLogRow, type PortfolioPosition } from "@/lib/investments-model";
import { nutritionModel, type NutritionMeal } from "@/lib/nutrition-model";
import { propertiesModel, type PropertyRecord } from "@/lib/properties-model";
import { euroFormat, numberFormat } from "@/lib/locale";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const UNKNOWN_SUMMARY = "—";

const euro0 = euroFormat({maximumFractionDigits: 0});
const euroShort = (value: number) => euro0.format(value);
const dmy = (iso: Iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export type BrowseSources = {
  snapshot: Nullable<CommandCenterSnapshot>;
  debts: Nullable<DebtInput[]>;
  /** loadAnnualOutlook(); null when the read failed. */
  outlook: Nullable<AnnualOutlook>;
  /** The daily register's Επίπεδο 2 progress; null when the read failed. */
  level2: Nullable<LevelProgress>;
  portfolio: Nullable<{ positions: PortfolioPosition[]; log: PortfolioLogRow[] }>;
  properties: Nullable<PropertyRecord[]>;
  /** Nutrition tab meals; null when the read failed. */
  nutrition?: Nullable<NutritionMeal[]>;
  /** Latest statement day found in Drive; `ok: false` when the listing failed. */
  statements: Nullable<{ latest: Nullable<Iso> }>;
};

/**
 * The live one-liners of the index rows. Each source is independent: one that
 * failed to load (null) gives "—" for its own rows only, never a made-up zero.
 */
export function browseSummaries(sources: BrowseSources, today: Iso): Record<BrowseCategoryId, CategorySummary> {
  const unknown = (lead: string): CategorySummary => ({ lead, value: UNKNOWN_SUMMARY });
  const { snapshot, debts, level2, portfolio, properties, statements, nutrition: meals = null } = sources;

  let accounts = unknown("Liquidity");
  let insurance = unknown("Next renewal");
  if (snapshot) {
    const a = accountsModel(snapshot.accounts, today);
    if (a.liquidity.total !== null) {
      accounts = { lead: a.liquidity.firm ? "Liquidity" : "Liquidity · estimate", value: euroShort(a.liquidity.total) };
    }
    const i = insuranceModel(snapshot.insurancePolicies, today);
    if (i.nextRenewal) {
      insurance = {
        lead: `Next renewal · ${i.nextRenewal.name}${i.nextRenewal.soon ? " · soon" : ""}`,
        value: dmy(i.nextRenewal.date),
      };
    }
  }

  let debt = unknown("Total debts");
  if (debts && debts.length) {
    const d = debtModel(debts);
    debt = {
      lead: d.unknownBalances ? `Total debts · ${d.unknownBalances} no balance` : `Total debts · ${d.rows.length} debts`,
      value: d.total === null ? UNKNOWN_SUMMARY : euroShort(d.total),
    };
  }

  let goals = unknown("Level 2");
  if (level2 && level2.percent !== null) {
    goals = {
      lead: level2.target !== null ? `Level 2 · ${euroShort(level2.saved)} of ${euroShort(level2.target)}` : "Level 2",
      value: `${Math.round(level2.percent)}%`,
    };
  }

  let investments = unknown("Portfolio value");
  if (portfolio) {
    const headline = investmentsModel(portfolio.positions, portfolio.log, today).headline;
    if (headline && headline.value !== null) {
      investments = { lead: `Portfolio value · ${dmy(headline.date)}`, value: euroFormat({ maximumFractionDigits: 0 }, "EUR").format(headline.value) };
    }
  }

  let nutrition = unknown("Calories of the last day");
  if (meals && meals.length) {
    const latest = nutritionModel(meals).latest;
    if (latest && latest.kcal.min !== null && latest.kcal.max !== null) {
      const n = numberFormat( { maximumFractionDigits: 0 });
      nutrition = { lead: `Calories · ${dmy(latest.date)}`, value: `${n.format(latest.kcal.min)}–${n.format(latest.kcal.max)} kcal` };
    }
  }

  let leases = unknown("Monthly rents");
  if (properties && properties.length) {
    const p = propertiesModel(properties, today);
    leases = {
      lead: `${plural(p.rentedCount, "rented property", "rented properties")} · monthly rents`,
      value: p.monthlyRent === null ? UNKNOWN_SUMMARY : euroShort(p.monthlyRent),
    };
  }

  let documents = unknown("Latest statement");
  if (statements && statements.latest) documents = { lead: "Latest statement", value: dmy(statements.latest) };

  return { accounts, debt, insurance, goals, investments, nutrition, leases, documents };
}
