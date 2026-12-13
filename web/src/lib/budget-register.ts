import "server-only";

import { demoBudgetRecords } from "@/lib/finance/fixtures";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { athensToday } from "@/lib/insights/dates";
import { appNow } from "@/lib/clock";
import { cycleFor } from "@/lib/payroll-calendar";
import { readCos } from "@/lib/active-register/cos";
import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { createSheetsClient, type SheetsClient } from "@/lib/sheets/client";
import { parseBudgetRows, type BudgetLine, type Cell } from "@/lib/budget-model";

export type BudgetPageData =
  | { ok: true; lines: BudgetLine[]; currentCycle: string; refreshedAt: string; demo: boolean }
  | { ok: false };

/** The Budget tab, header row 4 down to N, as raw values. Never cached: a write must read fresh. */
export async function readBudgetValues(client: SheetsClient = createSheetsClient()): Promise<Cell[][]> {
  const response = await client.spreadsheets.values.get({
    spreadsheetId: ACTIVE_REGISTER_ID,
    range: "'Budget'!A4:N600",
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  return (response.data.values ?? []) as Cell[][];
}

export async function readBudgetLines(client?: SheetsClient): Promise<BudgetLine[]> {
  return parseBudgetRows(await readBudgetValues(client));
}

/** Everything /budget needs: the rows, and the current cycle as the payroll calendar states it. */
export async function loadBudget(now: Date = appNow()): Promise<BudgetPageData> {
  const today = athensToday(now);
  const cycle = cycleFor(today);
  try {
    if (isCommandCenterDemo()) {
      const records = demoBudgetRecords({ id: cycle.id, label: cycle.label, start: cycle.start, end: cycle.end, pay: cycle.pay });
      return {
        ok: true,
        lines: parseBudgetRows([[], ...(records as Cell[][])]),
        currentCycle: cycle.id,
        refreshedAt: now.toISOString(),
        demo: true,
      };
    }
    const current = await readCos(createSheetsClient(), ACTIVE_REGISTER_ID);
    return { ok: true, lines: await readBudgetLines(), currentCycle: current.cycleEnd.slice(0, 7), refreshedAt: now.toISOString(), demo: false };
  } catch {
    return { ok: false };
  }
}
