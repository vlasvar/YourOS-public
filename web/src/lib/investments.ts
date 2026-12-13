import "server-only";

import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { athensToday } from "@/lib/insights/dates";
import { demoPortfolio } from "@/lib/insights/demo-fixtures";
import { parseLogRows, parsePortfolioRows, type PortfolioLogRow, type PortfolioPosition } from "@/lib/investments-model";
import { createSheetsClient } from "@/lib/sheets/client";
import type { SheetsClient } from "@/lib/sheets/client";

export const PORTFOLIO_RANGE = "'Portfolio'!A1:L200";
export const PORTFOLIO_LOG_RANGE = "'Portfolio_Log'!A1:J5000";

export type PortfolioResult =
  | { ok: true; positions: PortfolioPosition[]; log: PortfolioLogRow[] }
  | { ok: false; tab: "Portfolio" | "Portfolio_Log" | "Portfolio, Portfolio_Log"; message: string };

/** Names the tab a Sheets error is about; both tabs when the message does not say. */
function failedTab(error: unknown): "Portfolio" | "Portfolio_Log" | "Portfolio, Portfolio_Log" {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/Portfolio_Log/.test(message)) return "Portfolio_Log";
  if (/Portfolio/.test(message)) return "Portfolio";
  return "Portfolio, Portfolio_Log";
}

/**
 * Positions and daily log for the Επενδύσεις screen: ONE values.batchGet of
 * both tabs. Never throws: a missing tab or a failed read is a typed error that
 * names the tab. Demo mode returns fixtures and constructs no Google client.
 */
export async function listPortfolio(client?: SheetsClient): Promise<PortfolioResult> {
  if (isCommandCenterDemo()) {
    const { positions, log } = demoPortfolio(athensToday(new Date()));
    return { ok: true, positions, log };
  }
  try {
    const res = await (client ?? createSheetsClient()).spreadsheets.values.batchGet({
      spreadsheetId: ACTIVE_REGISTER_ID,
      ranges: [PORTFOLIO_RANGE, PORTFOLIO_LOG_RANGE],
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "SERIAL_NUMBER",
    });
    const ranges = res.data.valueRanges ?? [];
    if (ranges.length < 2) {
      return { ok: false, tab: ranges.length === 0 ? "Portfolio, Portfolio_Log" : "Portfolio_Log", message: "Missing range in the response" };
    }
    return {
      ok: true,
      positions: parsePortfolioRows((ranges[0].values ?? []) as unknown[][]),
      log: parseLogRows((ranges[1].values ?? []) as unknown[][]),
    };
  } catch (error) {
    return { ok: false, tab: failedTab(error), message: error instanceof Error ? error.message : "Read failed" };
  }
}
