/**
 * The Budget tab as the Budget view sees it. Pure: no Sheets, no clock, safe in client bundles.
 *
 * Header is on Sheet row 4 (A record_id, B cycle, C tier, D item, E planned_eur, F due_date,
 * G status, H source, I owner, J notes, K schedule_id, N actual_paid_eur). Rows are keyed by
 * record_id, never by position. Blank separator rows are skipped. `planned_eur` arrives as a
 * number or as text such as "€2.400,50" or "2400,50"; it is always written back as a plain number.
 */
export type Cell = string | number | boolean | null | undefined;

export const BUDGET_STATUSES = ["Received", "Paid", "Active planned", "Planned"] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];
export const BUDGET_TIERS = ["INCOME", "HARD", "BILLS", "TRANSPORT", "EXCEPTIONAL"] as const;
export type BudgetTier = (typeof BUDGET_TIERS)[number];

/** Sheet columns (0-based) the Budget view reads or writes. */
export const BUDGET_COL = { id: 0, cycle: 1, tier: 2, item: 3, planned: 4, due: 5, status: 6, source: 7, owner: 8, notes: 9, schedule: 10, actual: 13 } as const;

export type BudgetLine = {
  recordId: string;
  /** 1-based Sheet row, for display and for the write; always re-found by record_id before a write. */
  rowNumber: number;
  cycle: string;
  tier: string;
  item: string;
  planned: number | null;
  dueDate: string | null;
  /** How the due date is stored in the Sheet, so a write keeps the cell's type. */
  dueKind: "serial" | "text" | null;
  status: string;
  notes: string;
  scheduleId: string;
  actualPaid: number | null;
  /** Paid or Received: plan, date and item are locked until the status is reopened. */
  locked: boolean;
  /** Days of the month the money is expected between, from a `[expected 1–10]` tag in the notes. */
  window: ExpectedWindow | null;
};

export type ExpectedWindow = { from: number; to: number };
const WINDOW_TAG = /\s*\[expected (\d{1,2})[–-](\d{1,2})\]/;

/** The expected-days window stored in a notes cell, or null. */
export function windowFromNotes(notes: string): ExpectedWindow | null {
  const match = WINDOW_TAG.exec(notes);
  if (!match) return null;
  const from = Number(match[1]);
  const to = Number(match[2]);
  return from >= 1 && to <= 31 && from <= to ? { from, to } : null;
}

/** The notes cell with its expected-days tag replaced (or removed when `window` is null). */
export function notesWithWindow(notes: string, window: ExpectedWindow | null): string {
  const rest = notes.replace(WINDOW_TAG, "").trim();
  if (!window) return rest;
  return `${rest}${rest ? " " : ""}[expected ${window.from}–${window.to}]`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "1–10 Dec 2026" for a window in a cycle (the cycle id is the month the money lands in). */
export function windowLabel(window: ExpectedWindow, cycle: string): string {
  const [year, month] = cycle.split("-").map(Number);
  const days = window.from === window.to ? `${window.from}` : `${window.from}–${window.to}`;
  return `${days} ${MONTHS[month - 1] ?? ""} ${year}`.trim();
}

const text = (cell: Cell) => String(cell ?? "").trim();

/** A money cell as a number, or null. Handles 2100, "2400,50", "€2.400,50", "1.234". */
export function moneyFromCell(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  const raw = text(cell).replace(/€/g, "").replace(/\s/g, "");
  if (!raw || raw === "—" || raw === "–" || raw === "-") return null;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}

const isRealDate = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && new Date(iso + "T00:00:00Z").toISOString().slice(0, 10) === iso;

export function dateFromCell(cell: Cell): { iso: string; kind: "serial" | "text" } | null {
  if (typeof cell === "number" && cell > 30000 && cell < 90000) {
    return { iso: new Date(Date.UTC(1899, 11, 30) + Math.round(cell) * 86400000).toISOString().slice(0, 10), kind: "serial" };
  }
  const value = text(cell);
  if (isRealDate(value)) return { iso: value, kind: "text" };
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (match) {
    const iso = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
    return isRealDate(iso) ? { iso, kind: "text" } : null;
  }
  return null;
}

export const serialFromIso = (iso: string) => Math.round((Date.parse(iso + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000);

export const isClosedStatus = (status: string) => status === "Paid" || status === "Received";

/**
 * Parses `Budget!A4:N…` (first row is the header on Sheet row 4). Keeps rows with a record_id and a
 * `yyyy-mm` cycle; the title rows, blank separators and the KPI block are dropped.
 */
export function parseBudgetRows(values: Cell[][], headerRow = 4): BudgetLine[] {
  const lines: BudgetLine[] = [];
  values.slice(1).forEach((row, index) => {
    const recordId = text(row[BUDGET_COL.id]);
    const cycle = text(row[BUDGET_COL.cycle]);
    if (!recordId || !/^\d{4}-\d{2}$/.test(cycle)) return;
    const due = dateFromCell(row[BUDGET_COL.due]);
    const status = text(row[BUDGET_COL.status]);
    lines.push({
      recordId,
      rowNumber: headerRow + 1 + index,
      cycle,
      tier: text(row[BUDGET_COL.tier]),
      item: text(row[BUDGET_COL.item]),
      planned: moneyFromCell(row[BUDGET_COL.planned]),
      dueDate: due?.iso ?? null,
      dueKind: due?.kind ?? null,
      status,
      notes: text(row[BUDGET_COL.notes]),
      window: windowFromNotes(text(row[BUDGET_COL.notes])),
      scheduleId: text(row[BUDGET_COL.schedule]),
      actualPaid: moneyFromCell(row[BUDGET_COL.actual]),
      locked: isClosedStatus(status),
    });
  });
  return lines;
}

export type CycleTotals = { income: number; spending: number; margin: number; unpriced: number };

/** Planned income, planned spending and margin, from the lines shown. Never a receipt. */
export function cycleTotals(lines: BudgetLine[]): CycleTotals {
  let income = 0;
  let spending = 0;
  let unpriced = 0;
  for (const line of lines) {
    if (line.planned === null) {
      unpriced += 1;
      continue;
    }
    if (line.tier === "INCOME") income += line.planned;
    else spending += line.planned;
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return { income: round(income), spending: round(spending), margin: round(income - spending), unpriced };
}

export type CycleGroup = { cycle: string; lines: BudgetLine[]; totals: CycleTotals; past: boolean };

/** Current cycle first, then upcoming ones ascending, then past ones newest first. Lines by due date. */
export function groupByCycle(lines: BudgetLine[], currentCycle: string): CycleGroup[] {
  const byCycle = new Map<string, BudgetLine[]>();
  for (const line of lines) byCycle.set(line.cycle, [...(byCycle.get(line.cycle) ?? []), line]);
  const order = [...byCycle.keys()].sort((a, b) => {
    const rank = (c: string) => (c === currentCycle ? 0 : c > currentCycle ? 1 : 2);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return rank(a) === 2 ? b.localeCompare(a) : a.localeCompare(b);
  });
  return order.map((cycle) => {
    const group = [...(byCycle.get(cycle) ?? [])].sort(
      (a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.rowNumber - b.rowNumber,
    );
    return { cycle, lines: group, totals: cycleTotals(group), past: cycle < currentCycle };
  });
}

/** Cycles a new line may go to: every cycle in the Sheet plus the one after the last. */
export function cycleChoices(lines: BudgetLine[], currentCycle: string): string[] {
  const all = new Set([currentCycle, ...lines.map((l) => l.cycle)]);
  const last = [...all].sort().at(-1) ?? currentCycle;
  const [year, month] = last.split("-").map(Number);
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  return [...new Set([...all, next])].sort();
}

export type WindowInput = { from: string | number; to: string | number } | null;
export type BudgetPatch = { item?: string; planned?: string | number; dueDate?: string; status?: string; window?: WindowInput };
export type ValidPatch = { item?: string; planned?: number; dueDate?: string; status?: BudgetStatus; window?: ExpectedWindow | null };
export type PatchResult = { ok: true; patch: ValidPatch } | { ok: false; errors: Record<string, string>; message: string };

const MAX_ITEM = 120;

/** Field-level validation shared by the screen and the server action. */
export function validatePatch(line: Pick<BudgetLine, "tier" | "status" | "locked" | "scheduleId">, input: BudgetPatch): PatchResult {
  const errors: Record<string, string> = {};
  const patch: ValidPatch = {};
  if (input.item !== undefined) {
    const item = input.item.trim();
    if (!item) errors.item = "Enter a name for the line.";
    else if (item.length > MAX_ITEM) errors.item = `Keep the name under ${MAX_ITEM} characters.`;
    else patch.item = item;
  }
  if (input.planned !== undefined) {
    const planned = typeof input.planned === "number" ? input.planned : moneyFromCell(String(input.planned));
    if (planned === null || !Number.isFinite(planned)) errors.planned = "Enter the planned amount as a number.";
    else if (planned < 0) errors.planned = "The planned amount cannot be negative.";
    else patch.planned = Math.round(planned * 100) / 100;
  }
  if (input.dueDate !== undefined) {
    if (!isRealDate(input.dueDate)) errors.dueDate = "Enter a real date (YYYY-MM-DD).";
    else patch.dueDate = input.dueDate;
  }
  if (input.status !== undefined) {
    if (!(BUDGET_STATUSES as readonly string[]).includes(input.status)) errors.status = "Choose one of the existing statuses.";
    else if (line.tier === "INCOME" && input.status === "Paid") errors.status = "An income line is Received, not Paid.";
    else if (line.tier !== "INCOME" && input.status === "Received") errors.status = "Only an income line can be Received.";
    else patch.status = input.status as BudgetStatus;
  }
  if (input.window !== undefined) {
    if (input.window === null) patch.window = null;
    else if (line.tier !== "INCOME") errors.window = "An expected-days window is for income lines.";
    else {
      const from = Number(input.window.from);
      const to = Number(input.window.to);
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 31 || from > to) {
        errors.window = "Enter days of the month, the first no later than the last (for example 1 to 10).";
      } else patch.window = { from, to };
    }
  }
  const reopening = patch.status !== undefined && !isClosedStatus(patch.status);
  const touchesPlan = patch.item !== undefined || patch.planned !== undefined || patch.dueDate !== undefined || patch.window !== undefined;
  if (line.locked && touchesPlan && !reopening) {
    errors.locked = "This line is already settled. Set its status back to Planned to change the plan.";
  }
  if (line.locked && reopening && line.scheduleId && line.tier !== "INCOME") {
    errors.status = "This payment is linked to the Schedule. Reopen it in the Sheet.";
  }
  if (Object.keys(errors).length) return { ok: false, errors, message: Object.values(errors)[0] };
  return { ok: true, patch };
}

/** `2026-12` + "Fuel 2" → `202612-fuel-2`. */
export function recordIdFor(cycle: string, item: string): string {
  const slug = item
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `${cycle.replace("-", "")}-${slug || "line"}`;
}

/** The first free id: `202612-fuel`, then `202612-fuel-2`, `-3`, … */
export function uniqueRecordId(cycle: string, item: string, existing: Iterable<string>): string {
  const taken = new Set([...existing].map((id) => id.toLowerCase()));
  const base = recordIdFor(cycle, item);
  if (!taken.has(base)) return base;
  for (let n = 2; ; n += 1) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

export type NewLineInput = { cycle: string; tier: string; item: string; planned: string | number; dueDate: string };
export type NewLineResult =
  | { ok: true; line: { cycle: string; tier: BudgetTier; item: string; planned: number; dueDate: string } }
  | { ok: false; errors: Record<string, string>; message: string };

export function validateNewLine(input: NewLineInput): NewLineResult {
  const errors: Record<string, string> = {};
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.cycle)) errors.cycle = "Choose a cycle.";
  if (!(BUDGET_TIERS as readonly string[]).includes(input.tier)) errors.tier = "Choose a tier.";
  const item = input.item.trim();
  if (!item) errors.item = "Enter a name for the line.";
  else if (item.length > MAX_ITEM) errors.item = `Keep the name under ${MAX_ITEM} characters.`;
  const planned = typeof input.planned === "number" ? input.planned : moneyFromCell(String(input.planned));
  if (planned === null || !Number.isFinite(planned) || planned < 0) errors.planned = "Enter the planned amount as a number.";
  if (!isRealDate(input.dueDate)) errors.dueDate = "Enter a real date (YYYY-MM-DD).";
  if (Object.keys(errors).length) return { ok: false, errors, message: Object.values(errors)[0] };
  return {
    ok: true,
    line: { cycle: input.cycle, tier: input.tier as BudgetTier, item, planned: Math.round((planned as number) * 100) / 100, dueDate: input.dueDate },
  };
}

/** The status a new line starts with. Settled states are set through the tick, never at creation. */
export const startingStatus = (tier: string): BudgetStatus => (tier === "INCOME" ? "Planned" : "Active planned");

/** One line for the notes log: what changed, and when. Appended to the notes cell. */
export function changeNote(before: BudgetLine, patch: ValidPatch, on: string): string {
  const parts: string[] = [];
  const eur = (n: number | null) => (n === null ? "—" : n.toFixed(2).replace(".", ","));
  if (patch.planned !== undefined && patch.planned !== before.planned) parts.push(`plan ${eur(before.planned)}→${eur(patch.planned)}`);
  if (patch.dueDate !== undefined && patch.dueDate !== before.dueDate) parts.push(`due ${before.dueDate ?? "—"}→${patch.dueDate}`);
  if (patch.item !== undefined && patch.item !== before.item) parts.push(`item “${before.item}”→“${patch.item}”`);
  if (patch.window !== undefined && JSON.stringify(patch.window) !== JSON.stringify(before.window)) {
    parts.push(`window ${patch.window ? `${patch.window.from}–${patch.window.to}` : "removed"}`);
  }
  if (patch.status !== undefined && patch.status !== before.status) parts.push(`status ${before.status || "—"}→${patch.status}`);
  return parts.length ? `YourOS ${on}: ${parts.join(", ")}` : "";
}
