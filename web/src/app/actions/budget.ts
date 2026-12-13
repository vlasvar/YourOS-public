"use server";
import { currencySymbol } from "@/lib/locale";
import { profile } from "@/lib/profile";

import { revalidatePath } from "next/cache";

import { requireAllowedSession } from "@/auth";
import { acknowledgeDailyItem } from "@/app/actions/daily";
import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import {
  BUDGET_COL,
  changeNote,
  isClosedStatus,
  notesWithWindow,
  serialFromIso,
  startingStatus,
  uniqueRecordId,
  validateNewLine,
  validatePatch,
  type BudgetLine,
  type BudgetPatch,
  type NewLineInput,
} from "@/lib/budget-model";
import { readBudgetLines } from "@/lib/budget-register";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { createSheetsClient } from "@/lib/sheets/client";
import { prepareNewRow, readIdCell, writeCells, type CellWrite } from "@/lib/sheets/write-guard";

export type BudgetActionResult =
  | { ok: true; message: string; line: BudgetLine }
  | { ok: false; message: string; errors?: Record<string, string> };

const ID = /^[-a-z0-9]{3,80}$/i;
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: profile.timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const eur = (n: number | null) => (n === null ? "—" : n.toFixed(2).replace(".", ","));
const REVALIDATE = ["/browse/budget", "/", "/obligations", "/browse/2027", "/browse/attention"];

const refresh = () => REVALIDATE.forEach((path) => revalidatePath(path));

/**
 * Edit one Budget line, found by record_id. Item, planned amount and due date change only while the
 * line is open (Planned / Active planned). A line that is Paid or Received is reopened first.
 * Settling a line (Paid / Received) goes through the existing tick, so the Schedule bill it links to
 * and actual_paid_eur are handled exactly as before. Nothing is deleted; record_id, cycle and tier
 * are never written. Every plan change is logged in the notes cell with the date.
 */
export async function saveBudgetLine(recordId: string, input: BudgetPatch, actualPaid?: string | number | null): Promise<BudgetActionResult> {
  if (!ID.test(recordId)) return { ok: false, message: "Invalid record." };
  if (isCommandCenterDemo()) return { ok: false, message: "Editing is switched off in demo mode." };
  try {
    await requireAllowedSession();
    const client = createSheetsClient();
    const before = (await readBudgetLines(client)).find((line) => line.recordId === recordId);
    if (!before) return { ok: false, message: "This line is no longer in the Budget tab. Reload the page." };

    const checked = validatePatch(before, input);
    if (!checked.ok) return { ok: false, message: checked.message, errors: checked.errors };
    const { patch } = checked;
    const settling = patch.status !== undefined && isClosedStatus(patch.status) && !before.locked;
    const reopening = patch.status !== undefined && !isClosedStatus(patch.status) && before.locked;

    if (settling && !["INCOME", "HARD", "BILLS", "EXCEPTIONAL"].includes(before.tier)) {
      return { ok: false, message: "This line is not a payment or a receipt, so it cannot be marked Paid.", errors: { status: "Not a payment line." } };
    }

    const cells: CellWrite[] = [];
    const planPatch = { ...patch };
    // The tick writes the status itself; a plain write is only for an open status or a reopen.
    if (settling) delete planPatch.status;
    if (planPatch.item !== undefined) cells.push({ row: before.rowNumber, col: BUDGET_COL.item, value: planPatch.item });
    if (planPatch.planned !== undefined) cells.push({ row: before.rowNumber, col: BUDGET_COL.planned, value: planPatch.planned });
    if (planPatch.dueDate !== undefined) {
      // Keep the cell's own type: a real date stays a date, text stays ISO text.
      cells.push({ row: before.rowNumber, col: BUDGET_COL.due, value: before.dueKind === "text" ? planPatch.dueDate : serialFromIso(planPatch.dueDate) });
    }
    if (planPatch.status !== undefined) cells.push({ row: before.rowNumber, col: BUDGET_COL.status, value: planPatch.status });
    if (reopening) cells.push({ row: before.rowNumber, col: BUDGET_COL.actual, value: "" });
    const note = changeNote(before, planPatch, today());
    // The expected-days tag lives in the notes cell; the change log is appended after it.
    const base = planPatch.window !== undefined ? notesWithWindow(before.notes, planPatch.window) : before.notes;
    if (note || base !== before.notes) {
      cells.push({ row: before.rowNumber, col: BUDGET_COL.notes, value: note ? (base ? `${base} | ${note}` : note) : base });
    }

    if (cells.length) {
      await writeCells(client, ACTIVE_REGISTER_ID, { tab: "Budget", kind: "update", cells });
    }
    if (settling) {
      const paid = actualPaid === undefined || actualPaid === null || actualPaid === "" ? null : actualPaid;
      const result = await acknowledgeDailyItem(recordId, paid);
      if (!result.ok) return { ok: false, message: result.message };
    }

    // Read the row back by record_id and check what was saved.
    const after = (await readBudgetLines(client)).find((line) => line.recordId === recordId);
    if (!after) throw new Error("The line could not be read back.");
    const mismatch =
      (planPatch.item !== undefined && after.item !== planPatch.item) ||
      (planPatch.planned !== undefined && after.planned !== planPatch.planned) ||
      (planPatch.dueDate !== undefined && after.dueDate !== planPatch.dueDate) ||
      (planPatch.window !== undefined && JSON.stringify(after.window) !== JSON.stringify(planPatch.window)) ||
      (patch.status !== undefined && after.status !== patch.status);
    if (mismatch) throw new Error("The Sheet did not keep the change.");
    refresh();
    return {
      ok: true,
      line: after,
      message: `Saved · ${after.item} · ${eur(after.planned)} ${currencySymbol} · ${after.dueDate ?? "no date"} · ${after.status}`,
    };
  } catch (error) {
    return { ok: false, message: error instanceof Error && error.name === "WriteGuardError" ? error.message : "The Sheet could not confirm this change. Nothing is shown as saved." };
  }
}

/**
 * Add a line to the Budget tab: id `<cycle>-<slug>`, appended below the last data row (blank
 * separator rows are never filled). Starts open; settle it with the tick afterwards.
 */
export async function addBudgetLine(input: NewLineInput): Promise<BudgetActionResult> {
  if (isCommandCenterDemo()) return { ok: false, message: "Editing is switched off in demo mode." };
  const checked = validateNewLine(input);
  if (!checked.ok) return { ok: false, message: checked.message, errors: checked.errors };
  try {
    await requireAllowedSession();
    const client = createSheetsClient();
    const lines = await readBudgetLines(client);
    const { line } = checked;
    const recordId = uniqueRecordId(line.cycle, line.item, lines.map((l) => l.recordId));
    // One row below the last row that has a record_id; the blank separators above it stay blank.
    const lastRow = Math.max(4, ...lines.map((l) => l.rowNumber));
    const row = lastRow + 1;
    const dateKind = [...lines].reverse().find((l) => l.dueKind)?.dueKind ?? "serial";
    await prepareNewRow(client, ACTIVE_REGISTER_ID, { tab: "Budget", row });
    if (await readIdCell(client, ACTIVE_REGISTER_ID, "Budget", row)) throw new Error("The next Budget row is taken. Reload and try again.");
    const values = [
      recordId, line.cycle, line.tier, line.item, line.planned,
      dateKind === "text" ? line.dueDate : serialFromIso(line.dueDate),
      startingStatus(line.tier), "YourOS Budget view", profile.ownerKey, `Added in YourOS ${today()}`, "",
    ];
    await writeCells(client, ACTIVE_REGISTER_ID, { tab: "Budget", kind: "append", cells: values.map((value, col) => ({ row, col, value })) });
    const after = (await readBudgetLines(client)).find((l) => l.recordId === recordId);
    if (!after || after.rowNumber !== row) throw new Error("The new line could not be read back.");
    refresh();
    return { ok: true, line: after, message: `Added · ${after.item} · ${eur(after.planned)} ${currencySymbol} · ${after.cycle}` };
  } catch (error) {
    return { ok: false, message: error instanceof Error && error.name === "WriteGuardError" ? error.message : "The Sheet could not confirm the new line. Check the Budget tab before retrying." };
  }
}
