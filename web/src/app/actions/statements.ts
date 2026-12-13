"use server";

import { revalidatePath } from "next/cache";

import { requireAllowedSession } from "@/auth";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { athensToday } from "@/lib/insights/dates";
import { listStatementFiles } from "@/lib/integrations/drive";
import { acquireCooldown, createCooldownClient } from "@/lib/integrations/payment-lock";
import { statementSummary } from "@/lib/summary-model";

export type StatementCheckResult = { ok: boolean; message: string };

const STATEMENT_CHECK_COOLDOWN_SECONDS = 30;
const TOO_SOON = "A check was just made. Try again in 30 seconds.";

// Demo mode keeps the cooldown in memory: no Redis, no Google, no session.
let demoLastCheck = 0;

/**
 * "Έλεγχος τώρα": re-reads the statements folder (metadata only) and
 * revalidates the Σύνοψη page. At most once per 30 s. Reads only; writes nothing.
 */
export async function recheckStatementsAction(): Promise<StatementCheckResult> {
  try {
    if (isCommandCenterDemo()) {
      if (Date.now() - demoLastCheck < STATEMENT_CHECK_COOLDOWN_SECONDS * 1000) return { ok: false, message: TOO_SOON };
      demoLastCheck = Date.now();
    } else {
      await requireAllowedSession();
      if (!(await acquireCooldown(createCooldownClient(), "statements-check", STATEMENT_CHECK_COOLDOWN_SECONDS))) {
        return { ok: false, message: TOO_SOON };
      }
    }
    const listing = await listStatementFiles();
    const summary = statementSummary(listing, athensToday(new Date()));
    ["/", "/browse", "/browse/documents"].forEach((path) => revalidatePath(path));
    if (summary.status === "no-access") return { ok: false, message: "There is no access to the folder." };
    if (summary.status !== "ok") return { ok: false, message: "The folder could not be read." };
    return { ok: true, message: summary.freshness.long };
  } catch {
    return { ok: false, message: "The folder could not be read. Try again later." };
  }
}
