/**
 * The single gate for every write to the owner's Sheet.
 *
 * Rules (workbook write policy):
 *  - Every Sheets write in the app goes through this module. A test fails if a raw
 *    `values.update / append / batchUpdate` or structural `batchUpdate` appears anywhere else.
 *  - Before each write the header row of the target tab is read and compared with the
 *    expected header map. A mismatch (a column was inserted, moved or renamed) refuses
 *    the write: columns are addressed by position, so a shifted sheet would otherwise
 *    put values in the wrong place.
 *  - Before each write the `cos_*` names on Today must be readable (v3 §1). If any is missing,
 *    errored or inconsistent, nothing is written.
 *  - Each tab has an explicit set of columns the app may write, per kind of write.
 *    Formula columns, the assistant's evidence columns and the KPI block are never in a set.
 *    Tabs that are not listed (Today, Portfolio, Portfolio_Log, anything new) are read-only.
 */
import type { sheets_v4 } from "googleapis";

import { readCos } from "@/lib/active-register/cos";
import type { SheetCell } from "@/lib/finance/normalizers";

export type GuardClient = sheets_v4.Sheets;
export type WriteKind = "append" | "update";

export class WriteGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WriteGuardError";
  }
}

const span = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);
const cols = (...parts: (number | number[])[]): ReadonlySet<number> => new Set(parts.flat());
const NONE: ReadonlySet<number> = new Set();

export interface TabPolicy {
  /** 1-based row holding the column headers. */
  headerRow: number;
  /** Expected header text by 0-based column index. Only these columns are compared. */
  headers: Readonly<Record<number, string>>;
  /** Columns a new row may contain. */
  append: ReadonlySet<number>;
  /** Columns an existing row may change. */
  update: ReadonlySet<number>;
  /** Columns allowed only when the caller says the row is a `Balance Adjustment`. */
  balanceAdjustmentOnly?: ReadonlySet<number>;
  /** Extra columns an existing row may change when it is a goal the app created. */
  updateGoal?: ReadonlySet<number>;
}

const headerList = (...names: string[]): Record<number, string> =>
  Object.fromEntries(names.map((name, index) => [index, name]));

export const TAB_POLICIES: Readonly<Record<string, TabPolicy>> = {
  // A–J and M–W. K, L, X, Y are array formulas; Z only for a Balance Adjustment.
  Transactions: {
    headerRow: 1,
    headers: headerList(
      "ID", "Ημερομηνία", "Κίνηση", "Τύπος", "Κατάσταση", "Ποσό €", "Λογαριασμός", "Προορισμός",
      "Κατηγορία", "Ιδιοκτησία", "Χρέωση πηγής €", "Πίστωση προορισμού €", "Οφειλή ID",
      "Επίδραση οφειλής €", "Προέλευση", "Πηγή", "evidence_status", "source_as_of", "verified_at",
      "refresh_trigger", "statement_class", "confirmation_ref", "confirmation_at",
      "Consumption EUR", "Payroll cycle", "Signed cash adjustment EUR",
    ),
    append: cols(span(0, 9), span(12, 22)),
    update: cols(span(0, 9), span(12, 22)),
    balanceAdjustmentOnly: cols(25),
  },
  // Snapshot amount + date (D, E) and the source / link / note columns (L, M, N).
  // G, H, I, K are formulas; X, Y and the evidence columns are maintained by the assistant.
  Accounts: {
    headerRow: 1,
    headers: headerList(
      "ID", "Λογαριασμός", "Τύπος", "Στιγμιότυπο €", "snapshot_as_of", "Στη ρευστότητα",
      "Κινήσεις μετά €", "Πρόχειρο σύνολο €", "Ημέρες παλαιότητας", "Πλήρης συμφωνία", "Σήμερα €",
      "Προέλευση", "Πηγή", "Σημείωση", "evidence_status", "source_as_of", "verified_at",
      "refresh_trigger", "statement_class", "confirmation_ref", "confirmation_at", "identity_group",
      "identity_status", "current_as_of", "current_evidence_status", "countable",
    ),
    append: NONE,
    update: cols(3, 4, 11, 12, 13),
  },
  // Header is on row 4. New lines are appended as A:K. An existing line may change item D,
  // planned amount E, due date F, status G, notes J and actual_paid_eur N. The Budget view locks
  // D, E and F once a line is Paid or Received. record_id A, cycle B, tier C and the KPI block L:M
  // are never rewritten.
  Budget: {
    headerRow: 4,
    headers: {
      ...headerList(
        "record_id", "cycle", "tier", "item", "planned_eur", "due_date", "status", "source",
        "owner", "notes", "schedule_id",
      ),
      13: "actual_paid_eur",
    },
    append: cols(span(0, 10)),
    update: cols(3, 4, 5, 6, 9, 13),
  },
  // New rows may be appended (A:Y). An existing row only changes on a tick:
  // status E, payment date G, note K. The amount column D is never rewritten.
  Schedule: {
    headerRow: 1,
    headers: headerList(
      "ID", "Υποχρέωση ή έσοδο", "Προθεσμία", "Ποσό €", "Κατάσταση", "Βάση ποσού",
      "Ημερομηνία πληρωμής", "Λογαριασμός", "Προέλευση", "Πηγή", "Σημείωση", "obligation_id",
      "category", "owner", "evidence_status", "source_as_of", "verified_at", "refresh_trigger",
      "statement_class", "confirmation_ref", "confirmation_at", "identity_group", "countable",
      "required", "identity_status", "duplicate_occurrence_count",
    ),
    append: cols(span(0, 24)),
    update: cols(4, 6, 10),
  },
  // Obligations: status (C) and note (L) only. Balances (D/E) and evidence are the assistant's.
  Obligations: {
    headerRow: 1,
    headers: headerList(
      "ID", "Οφειλή", "Κατάσταση", "Ιστορικό υπόλοιπο €", "balance_as_of", "Δόση €", "Προθεσμία",
      "Πληρωμή", "Συμφωνία", "Προέλευση", "Πηγή", "Σημείωση", "evidence_status", "source_as_of",
      "verified_at", "refresh_trigger", "statement_class", "confirmation_ref", "confirmation_at",
      "identity_status",
    ),
    append: NONE,
    update: cols(2, 11),
  },
  // Insurance is read-only for the app: answers come from the policy documents.
  Insurance: {
    headerRow: 1,
    headers: headerList(
      "ID", "Ασφάλεια", "Ασφαλιστής", "Πρόσωπο ή αντικείμενο", "Κατάσταση", "Πληρωμή", "Έναρξη",
      "Λήξη", "Ανανέωση", "Επόμενο ασφάλιστρο", "Τελευταίο ασφάλιστρο €", "Προέλευση", "Πηγή",
      "Σημείωση", "evidence_status", "source_as_of", "verified_at", "refresh_trigger",
      "statement_class", "confirmation_ref", "confirmation_at", "coverage_evidence_status",
      "issuance_status", "policy_dates_evidence_status", "payment_evidence_status",
      "historical_dates", "Αριθμός συμβολαίου",
    ),
    append: NONE,
    update: NONE,
  },
  // Cases: an existing row changes only status (D) and the note, which lives in G "Επόμενη ενέργεια".
  // H "Αναμονή από" is for who we are waiting on and is never written. A goal the app created
  // (B = Goals) may also change its title (C), date (F) and funding rule (G). New goals may be appended.
  Cases: {
    headerRow: 1,
    headers: headerList(
      "ID", "Τομέας", "Υπόθεση", "Κατάσταση", "Υπεύθυνος", "Ημερομηνία", "Επόμενη ενέργεια",
      "Αναμονή από", "Προέλευση", "Πηγή", "evidence_status", "source_as_of",
    ),
    append: cols(span(0, 16)),
    update: cols(3, 6),
    updateGoal: cols(2, 3, 5, 6),
  },
  // INBOX is unchanged from before the v3 table.
  INBOX: {
    headerRow: 1,
    headers: headerList(
      "proposed_id", "date", "type", "source_ref", "fields", "confidence", "status", "notes",
    ),
    append: cols(span(0, 7)),
    update: cols(span(0, 7)),
  },
};

export function columnLetters(index: number): string {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

export function columnIndex(letters: string): number {
  return [...letters.toUpperCase()].reduce((total, char) => total * 26 + char.charCodeAt(0) - 64, 0) - 1;
}

const quoteTab = (tab: string) => `'${tab.replaceAll("'", "''")}'`;
const normalizeHeader = (value: unknown) =>
  String(value ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

function policyFor(tab: string): TabPolicy {
  const policy = TAB_POLICIES[tab];
  if (!policy) {
    throw new WriteGuardError(`The app never writes to ${tab}. Nothing was written.`);
  }
  return policy;
}

/** Pure check: may the app write these columns to this tab, for this kind of write? */
export function assertWritableColumns(
  tab: string,
  kind: WriteKind,
  columns: Iterable<number>,
  options: { balanceAdjustment?: boolean; goal?: boolean } = {},
): void {
  const policy = policyFor(tab);
  const allowed = kind === "append"
    ? policy.append
    : options.goal && policy.updateGoal ? new Set([...policy.update, ...policy.updateGoal]) : policy.update;
  const refused = [...new Set(columns)]
    .filter((column) =>
      !allowed.has(column)
      && !(options.balanceAdjustment && policy.balanceAdjustmentOnly?.has(column)))
    .sort((a, b) => a - b);
  if (refused.length && allowed.size === 0) {
    throw new WriteGuardError(
      `${tab}: the app does not ${kind === "append" ? "add rows to" : "change"} this tab; your assistant maintains it. Nothing was written.`,
    );
  }
  if (refused.length) {
    const letters = refused.map(columnLetters).join(", ");
    const permitted = [...allowed].sort((a, b) => a - b).map(columnLetters).join(", ") || "none";
    throw new WriteGuardError(
      `${tab}: the app may not ${kind === "append" ? "write new rows with" : "change"} column ${letters}. `
      + `Allowed: ${permitted}. Nothing was written.`,
    );
  }
}

/** Reads the tab's header row and refuses if it differs from the expected map. */
export async function assertHeaderMatches(
  client: GuardClient,
  spreadsheetId: string,
  tab: string,
): Promise<void> {
  const policy = policyFor(tab);
  const response = await client.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTab(tab)}!A${policy.headerRow}:AA${policy.headerRow}`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  const found = (response.data.values?.[0] ?? []) as unknown[];
  const mismatches = Object.entries(policy.headers)
    .filter(([index, expected]) => normalizeHeader(found[Number(index)]) !== normalizeHeader(expected))
    .map(([index, expected]) =>
      `${columnLetters(Number(index))}${policy.headerRow} expected "${expected}", found "${String(found[Number(index)] ?? "")}"`);
  if (mismatches.length) {
    throw new WriteGuardError(
      `${tab}: the header row does not match what the app expects (${mismatches.slice(0, 3).join("; ")}`
      + `${mismatches.length > 3 ? `; +${mismatches.length - 3} more` : ""}). Nothing was written.`,
    );
  }
}

/** Header check plus the "Today must be readable" rule. Runs immediately before every write. */
async function assertSheetReady(client: GuardClient, spreadsheetId: string, tab: string): Promise<void> {
  await assertHeaderMatches(client, spreadsheetId, tab);
  await readCos(client, spreadsheetId);
}

export interface CellWrite {
  row: number;
  col: number;
  value: SheetCell;
}

/** Writes individual cells. Checks columns and header first. */
export async function writeCells(
  client: GuardClient,
  spreadsheetId: string,
  request: { tab: string; kind: WriteKind; cells: CellWrite[]; balanceAdjustment?: boolean; goal?: boolean },
): Promise<void> {
  const { tab, kind, cells } = request;
  const policy = policyFor(tab);
  if (!cells.length) return;
  if (cells.some((cell) => !Number.isInteger(cell.row) || cell.row <= policy.headerRow)) {
    throw new WriteGuardError(`${tab}: a write targeted the header or an invalid row. Nothing was written.`);
  }
  assertWritableColumns(tab, kind, cells.map((cell) => cell.col), { balanceAdjustment: request.balanceAdjustment, goal: request.goal });
  await assertSheetReady(client, spreadsheetId, tab);
  await client.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: "RAW",
      data: cells.map((cell) => ({
        range: `${quoteTab(tab)}!${columnLetters(cell.col)}${cell.row}`,
        values: [[cell.value ?? ""]],
      })),
    },
  });
}

/** Appends whole rows inside `range` (for example `'Budget'!A4:K600`). Checks width and header first. */
export async function appendRows(
  client: GuardClient,
  spreadsheetId: string,
  request: { tab: string; range: string; rows: SheetCell[][] },
): Promise<void> {
  const { tab, range, rows } = request;
  policyFor(tab);
  const match = /^'((?:[^']|'')+)'!([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(range);
  if (!match || match[1].replaceAll("''", "'") !== tab) {
    throw new WriteGuardError(`${tab}: append range ${range} is not a plain range on this tab. Nothing was written.`);
  }
  const start = columnIndex(match[2]);
  const end = columnIndex(match[4]);
  const width = Math.max(0, ...rows.map((row) => row.length));
  if (!rows.length) return;
  if (start + width - 1 > end) {
    throw new WriteGuardError(`${tab}: a row is wider than the append range ${range}. Nothing was written.`);
  }
  assertWritableColumns(tab, "append", span(start, start + width - 1));
  await assertSheetReady(client, spreadsheetId, tab);
  await client.spreadsheets.values.append({
    spreadsheetId,
    range,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: rows },
  });
}

/** Column A of one row, as text ("" when empty). */
export async function readIdCell(
  client: GuardClient,
  spreadsheetId: string,
  tab: string,
  row: number,
): Promise<string> {
  policyFor(tab);
  const response = await client.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTab(tab)}!A${row}`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  return String(response.data.values?.[0]?.[0] ?? "");
}

/** The first row below the header whose column A is empty, read fresh from the Sheet. */
export async function firstEmptyRow(
  client: GuardClient,
  spreadsheetId: string,
  tab: string,
): Promise<number> {
  const policy = policyFor(tab);
  const response = await client.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTab(tab)}!A:A`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  const column = (response.data.values ?? []) as unknown[][];
  for (let index = policy.headerRow; ; index += 1) {
    const cell = column[index]?.[0];
    if (cell === undefined || cell === null || cell === "") return index + 1;
  }
}

/**
 * Makes room for `row` and copies format and data validation (never values) from the row above.
 * Used before a new row is written, so appended rows look like their neighbours.
 */
export async function prepareNewRow(
  client: GuardClient,
  spreadsheetId: string,
  request: { tab: string; row: number },
): Promise<void> {
  const { tab, row } = request;
  const policy = policyFor(tab);
  if (policy.append.size === 0) throw new WriteGuardError(`${tab}: the app does not add rows here.`);
  await readCos(client, spreadsheetId);
  const metadata = await client.spreadsheets.get({ spreadsheetId, fields: "sheets.properties" });
  const sheet = metadata.data.sheets?.find((candidate) => candidate.properties?.title === tab)?.properties;
  if (!sheet?.sheetId) throw new WriteGuardError(`${tab}: tab not found. Nothing was written.`);
  const requests: sheets_v4.Schema$Request[] = [];
  const rowCount = sheet.gridProperties?.rowCount || 0;
  if (row > rowCount) {
    requests.push({ appendDimension: { sheetId: sheet.sheetId, dimension: "ROWS", length: row - rowCount } });
  }
  if (row > policy.headerRow + 1) {
    for (const pasteType of ["PASTE_FORMAT", "PASTE_DATA_VALIDATION"] as const) {
      requests.push({
        copyPaste: {
          source: { sheetId: sheet.sheetId, startRowIndex: row - 2, endRowIndex: row - 1, startColumnIndex: 0, endColumnIndex: 26 },
          destination: { sheetId: sheet.sheetId, startRowIndex: row - 1, endRowIndex: row, startColumnIndex: 0, endColumnIndex: 26 },
          pasteType,
        },
      });
    }
  }
  if (requests.length) {
    await client.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
  }
}
