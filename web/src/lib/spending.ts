import "server-only";

import { appNow } from "@/lib/clock";
import { loadDailyRegister } from "@/lib/active-register/daily-budget";
import { athensToday } from "@/lib/insights/dates";
import { buildSpending, type SpendingData } from "@/lib/spending-model";

export type { SpendingData } from "@/lib/spending-model";

/**
 * Everything the Κινήσεις screen needs, from the one cached Sheets `batchGet`
 * the Σύνοψη screen already uses (`loadDailyRegister`, React `cache`): its
 * 'Transactions'!A1:J1400 rows carry the record id `saveTransaction` updates
 * by, and the daily series is derived exactly as on Σύνοψη.
 * Demo mode: fixtures only, no Google client is constructed.
 * A failed read becomes an error state naming the sheet, never a crashed page.
 */
export async function loadSpending(now: Date = appNow()): Promise<SpendingData> {
  const today = athensToday(now);
  try {
    const register = await loadDailyRegister(now);
    return buildSpending({ today, transactionRows: register.transactionRows, todayCells: register.today });
  } catch {
    return { status: "error", today, source: "Transactions" };
  }
}
