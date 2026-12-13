import { beforeEach, describe, expect, it, vi } from "vitest";

import { parseBudgetRows, type BudgetLine, type Cell } from "@/lib/budget-model";

const mocks = vi.hoisted(() => ({
  lines: [] as unknown[],
  writes: [] as { tab: string; kind: string; cells: { row: number; col: number; value: unknown }[] }[],
  ack: vi.fn(),
  idCell: "",
  demo: false,
}));

vi.mock("@/auth", () => ({ requireAllowedSession: async () => undefined }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ isCommandCenterDemo: () => mocks.demo }));
vi.mock("@/lib/sheets/client", () => ({ createSheetsClient: () => ({}) }));
vi.mock("@/app/actions/daily", () => ({ acknowledgeDailyItem: mocks.ack }));
vi.mock("@/lib/budget-register", () => ({ readBudgetLines: async () => mocks.lines }));
vi.mock("@/lib/sheets/write-guard", () => ({
  prepareNewRow: vi.fn(async () => undefined),
  readIdCell: async () => mocks.idCell,
  writeCells: async (_c: unknown, _id: string, req: { tab: string; kind: string; cells: { row: number; col: number; value: unknown }[] }) => {
    mocks.writes.push(req);
    // apply to the in-memory lines so the read-back sees the write
    for (const cell of req.cells) {
      const line = (mocks.lines as BudgetLine[]).find((l) => l.rowNumber === cell.row);
      if (!line) continue;
      if (cell.col === 3) line.item = String(cell.value);
      if (cell.col === 4) line.planned = Number(cell.value);
      if (cell.col === 5) line.dueDate = typeof cell.value === "number" ? new Date(Date.UTC(1899, 11, 30) + cell.value * 86400000).toISOString().slice(0, 10) : String(cell.value);
      if (cell.col === 6) line.status = String(cell.value);
      if (cell.col === 9) {
        line.notes = String(cell.value);
        const m = /\[expected (\d+)[–-](\d+)\]/.exec(line.notes);
        line.window = m ? { from: Number(m[1]), to: Number(m[2]) } : null;
      }
    }
    if (req.kind === "append") {
      const v = Object.fromEntries(req.cells.map((c) => [c.col, c.value]));
      (mocks.lines as BudgetLine[]).push({
        recordId: String(v[0]), rowNumber: req.cells[0].row, cycle: String(v[1]), tier: String(v[2]), item: String(v[3]), planned: Number(v[4]),
        dueDate: "2026-12-10", dueKind: "serial", status: String(v[6]), notes: String(v[9]), scheduleId: "", actualPaid: null, locked: false, window: null,
      });
    }
  },
}));

import { addBudgetLine, saveBudgetLine } from "@/app/actions/budget";

const rows: Cell[][] = [
  ["record_id"],
  ["202612-car-allowance", "2026-12", "INCOME", "Car allowance", 200, 46358, "Active planned", "plan", "", "", ""],
  ["202612-rent", "2026-12", "HARD", "Rent", "€2.692,13", "2026-12-02", "Paid", "plan", "", "", ""],
  [],
  ["202612-fuel", "2026-12", "TRANSPORT", "Fuel", 60, 46360, "Active planned", "plan", "", "", ""],
];

beforeEach(() => {
  mocks.lines = parseBudgetRows(rows);
  mocks.writes = [];
  mocks.ack.mockReset();
  mocks.idCell = "";
  mocks.demo = false;
});

describe("saveBudgetLine", () => {
  it("writes only the edited cells, a plain number, and logs the change in notes", async () => {
    const result = await saveBudgetLine("202612-car-allowance", { planned: "250,5" });
    expect(result.ok).toBe(true);
    const cols = mocks.writes[0].cells.map((c) => c.col).sort();
    expect(cols).toEqual([4, 9]);
    expect(mocks.writes[0].cells.find((c) => c.col === 4)?.value).toBe(250.5);
    expect(String(mocks.writes[0].cells.find((c) => c.col === 9)?.value)).toMatch(/plan 200,00→250,50/);
    expect(mocks.writes.every((w) => w.tab === "Budget")).toBe(true);
  });

  it("stores the expected days as a tag in notes, keeping the existing note", async () => {
    mocks.lines = parseBudgetRows([rows[0], ["202612-car-allowance", "2026-12", "INCOME", "Car allowance", 200, 46358, "Active planned", "plan", "", "CEO approves", ""]]);
    const result = await saveBudgetLine("202612-car-allowance", { window: { from: "1", to: "10" } });
    expect(result.ok).toBe(true);
    expect(mocks.writes[0].cells.map((c) => c.col)).toEqual([9]);
    expect(String(mocks.writes[0].cells[0].value)).toMatch(/^CEO approves \[expected 1–10\] \| YourOS .*window 1–10$/);
    expect(result.ok && result.line.window).toEqual({ from: 1, to: 10 });
  });

  it("keeps a date cell's own type", async () => {
    await saveBudgetLine("202612-car-allowance", { dueDate: "2026-12-05" });
    expect(typeof mocks.writes[0].cells.find((c) => c.col === 5)?.value).toBe("number");
    await saveBudgetLine("202612-rent", { status: "Planned", dueDate: "2026-12-06" });
    expect(mocks.writes[1].cells.find((c) => c.col === 5)?.value).toBe("2026-12-06");
  });

  it("refuses to change the plan of a Paid line", async () => {
    const result = await saveBudgetLine("202612-rent", { planned: "100" });
    expect(result.ok).toBe(false);
    expect(mocks.writes).toEqual([]);
  });

  it("settles an income line through the existing tick, after any plan edit", async () => {
    mocks.ack.mockImplementation(async () => {
      (mocks.lines as BudgetLine[])[0].status = "Received";
      return { ok: true, message: "ok" };
    });
    const result = await saveBudgetLine("202612-car-allowance", { status: "Received" });
    expect(mocks.ack).toHaveBeenCalledWith("202612-car-allowance", null);
    expect(mocks.writes).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it("does not offer Paid on a line the tick cannot settle (TRANSPORT)", async () => {
    const result = await saveBudgetLine("202612-fuel", { planned: "70", status: "Paid" });
    expect(result.ok).toBe(false);
    expect(mocks.writes).toEqual([]);
    expect(mocks.ack).not.toHaveBeenCalled();
  });

  it("rejects bad input and unknown records without writing", async () => {
    expect((await saveBudgetLine("202612-car-allowance", { planned: "abc" })).ok).toBe(false);
    expect((await saveBudgetLine("202612-car-allowance", { dueDate: "tomorrow" })).ok).toBe(false);
    expect((await saveBudgetLine("202612-nope", { planned: "1" })).ok).toBe(false);
    expect(mocks.writes).toEqual([]);
  });

  it("is off in demo mode", async () => {
    mocks.demo = true;
    expect((await saveBudgetLine("202612-car-allowance", { planned: "1" })).ok).toBe(false);
    expect(mocks.writes).toEqual([]);
  });
});

describe("addBudgetLine", () => {
  it("appends one row below the last data row with a <cycle>-<slug> id, never into a blank separator", async () => {
    const result = await addBudgetLine({ cycle: "2026-12", tier: "TRANSPORT", item: "Fuel", planned: "45", dueDate: "2026-12-10" });
    expect(result.ok).toBe(true);
    const write = mocks.writes[0];
    expect(write.kind).toBe("append");
    expect(write.cells[0]).toMatchObject({ row: 9, col: 0, value: "202612-fuel-2" });
    expect(write.cells.find((c) => c.col === 6)?.value).toBe("Active planned");
    expect(write.cells.length).toBe(11);
  });

  it("refuses an invalid line", async () => {
    expect((await addBudgetLine({ cycle: "2026-12", tier: "BILLS", item: "", planned: "x", dueDate: "" })).ok).toBe(false);
    expect(mocks.writes).toEqual([]);
  });

  it("refuses when the target row is taken", async () => {
    mocks.idCell = "someone-else";
    expect((await addBudgetLine({ cycle: "2026-12", tier: "BILLS", item: "Gym", planned: "30", dueDate: "2026-12-10" })).ok).toBe(false);
    expect(mocks.writes).toEqual([]);
  });
});
