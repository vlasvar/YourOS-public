import "server-only";

import { appNow } from "@/lib/clock";
import { loadDailyRegister } from "@/lib/active-register/daily-budget";
import { athensToday } from "@/lib/insights/dates";
import { getDocumentsFolderUrl } from "@/lib/integrations/documents-folder";
import { listStatementFiles } from "@/lib/integrations/drive";
import { nextCycleFromRegister } from "@/lib/next-cycle";
import { buildSummary, type DriveListingInput, type SummaryData } from "@/lib/summary-model";

export type { SummaryData } from "@/lib/summary-model";

/** Drive metadata only. No access → a calm state; any other failure → "error", never a crashed page. */
async function statementListing(): Promise<DriveListingInput> {
  try {
    return await listStatementFiles();
  } catch {
    return { status: "error" };
  }
}

/**
 * Everything the Σύνοψη screen needs in one server call:
 *  - one Sheets `batchGet` (the daily picture's, shared via React `cache`, which
 *    also carries Schedule, Transactions, Accounts and the cos_* named ranges on Today, read separately),
 *  - one Drive `files.list` for statement freshness.
 * Demo mode: fixtures only, no Google client is constructed.
 */
export async function loadSummary(now: Date = appNow()): Promise<SummaryData> {
  const [register, drive] = await Promise.all([loadDailyRegister(now), statementListing()]);
  return buildSummary({
    now,
    today: athensToday(now),
    picture: register.picture,
    scheduleMatrix: register.scheduleMatrix,
    transactionRows: register.transactionRows,
    accountRows: register.accountRows,
    todayCells: register.today,
    drive,
    driveFolderUrl: getDocumentsFolderUrl(),
    next: nextCycleFromRegister(register),
  });
}
