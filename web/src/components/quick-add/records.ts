"use server";

import { requireAllowedSession } from "@/auth";
import { accountEditValues, type EditValues } from "@/lib/browse-model";
import { loadCommandCenterSnapshot } from "@/lib/command-center-data";
import { isCommandCenterDemo } from "@/lib/demo-mode";

export type QuickAddRecords = { accounts: EditValues[]; obligations: EditValues[] };

/**
 * Read-only: the account and obligation records the two update-only Quick Add
 * tiles (Λογαριασμός τράπεζας, Οφειλή) pick from, with exactly the fields
 * `saveAccount` / `saveObligation` take, so an update re-sends every value it
 * does not change. Same guard as `getQuickAddOptions`: a session outside demo
 * mode, fixtures only in demo mode. Writes nothing.
 */
export async function getQuickAddRecords(): Promise<QuickAddRecords> {
  if (!isCommandCenterDemo()) await requireAllowedSession();
  const snapshot = await loadCommandCenterSnapshot();
  return {
    accounts: snapshot.accounts
      .filter((account) => account.status.toLowerCase() === "active")
      .map(accountEditValues),
    obligations: snapshot.obligations
      .filter((record) => !/^(paid|closed|cancelled)$/i.test(record.status))
      .map((record) => ({
        recordId: record.recordId, name: record.name, status: record.status, priority: record.priority,
        currentBalance: record.currentBalance, knownPayment: record.knownPayment,
        nextDueDate: record.nextDueDate, strategy: record.strategy,
        lastVerified: record.lastVerified, notes: record.notes,
      })),
  };
}
