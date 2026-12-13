import "server-only";

import { appNow } from "@/lib/clock";
import { loadDailyRegister } from "@/lib/active-register/daily-budget";
import { listDebts } from "@/lib/active-register/repository";
import { browseSummaries } from "@/lib/browse-summaries";
import type { BrowseCategoryId, CategorySummary } from "@/lib/browse-model";
import { loadCommandCenterSnapshot } from "@/lib/command-center-data";
import { buildDocuments } from "@/lib/documents";
import { athensToday } from "@/lib/insights/dates";
import { DRIVE_PAGE_SIZE, listStatementFiles } from "@/lib/integrations/drive";
import { listPortfolio } from "@/lib/investments";
import { listNutrition } from "@/lib/nutrition";
import { listProperties } from "@/lib/properties";

const ok = <T>(result: PromiseSettledResult<T>): T | null => (result.status === "fulfilled" ? result.value : null);

/**
 * Index read, all sources in parallel with Promise.allSettled so one failure
 * gives "—" for its own row only. Sheets requests: snapshot (1 batchGet),
 * debts (1 values.get), daily register for
 * Επίπεδο 2 (1 batchGet), portfolio (1 batchGet), properties (1 values.get),
 * nutrition (1 values.get) = 6; plus one Drive files.list for the statements row (not Sheets).
 */
export async function loadBrowseIndex(now: Date = appNow()): Promise<{
  summaries: Record<BrowseCategoryId, CategorySummary>;
  failed: boolean;
}> {
  const today = athensToday(now);
  const [snapshot, debts, register, portfolio, properties, files, nutrition] = await Promise.allSettled([
    loadCommandCenterSnapshot(),
    listDebts(),
    loadDailyRegister(now),
    listPortfolio(),
    listProperties(),
    listStatementFiles(),
    listNutrition(),
  ]);

  const portfolioOk = portfolio.status === "fulfilled" && portfolio.value.ok ? portfolio.value : null;
  const nutritionOk = nutrition.status === "fulfilled" && nutrition.value.ok ? nutrition.value : null;
  const propertiesOk = properties.status === "fulfilled" && properties.value.ok ? properties.value : null;
  const documents =
    files.status === "fulfilled" ? buildDocuments(files.value, today, DRIVE_PAGE_SIZE) : null;

  const summaries = browseSummaries(
    {
      snapshot: ok(snapshot),
      debts: ok(debts),
      outlook: null,
      level2: register.status === "fulfilled" ? register.value.picture.level2 : null,
      portfolio: portfolioOk ? { positions: portfolioOk.positions, log: portfolioOk.log } : null,
      properties: propertiesOk ? propertiesOk.properties : null,
      nutrition: nutritionOk ? nutritionOk.meals : null,
      statements: documents && documents.status === "ok" ? { latest: documents.latest } : null,
    },
    today,
  );
  const failed =
    [snapshot, debts, register, files].some((r) => r.status === "rejected") ||
    !portfolioOk ||
    !propertiesOk ||
    !nutritionOk ||
    !documents ||
    documents.status === "error";
  return { summaries, failed };
}
