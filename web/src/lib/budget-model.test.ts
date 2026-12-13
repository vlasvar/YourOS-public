import { describe, expect, it } from "vitest";

import {
  changeNote, cycleChoices, notesWithWindow, windowFromNotes, windowLabel, groupByCycle, moneyFromCell, parseBudgetRows, recordIdFor, uniqueRecordId, validateNewLine, validatePatch,
  type Cell,
} from "@/lib/budget-model";

const HEADER: Cell[] = ["record_id", "cycle", "tier", "item", "planned_eur", "due_date", "status", "source"];
const serial = (iso: string) => (Date.parse(iso + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000;

const rows: Cell[][] = [
  HEADER,
  ["nov-salary", "2026-11", "INCOME", "Salary", "€2.400,50", serial("2026-11-27"), "Received", "plan"],
  [],
  ["202612-salary", "2026-12", "INCOME", "Salary", 2100, "2026-12-27", "Planned", "plan"],
  ["202612-car-allowance", "2026-12", "INCOME", "Car allowance", "200", serial("2026-12-02"), "Active planned", "plan"],
  ["202612-rent", "2026-12", "HARD", "Rent", "2400,50", "02/12/2026", "Active planned", "plan"],
  ["", "", "", "", "", "", "", ""],
  ["202701-road-tax", "2027-01", "HARD", "Road tax 2027", 200, serial("2027-01-31"), "Planned", "plan"],
];

describe("parseBudgetRows", () => {
  const lines = parseBudgetRows(rows);
  it("keys rows by record_id, skips blanks, and reports the real Sheet row", () => {
    expect(lines.map((l) => l.recordId)).toEqual(["nov-salary", "202612-salary", "202612-car-allowance", "202612-rent", "202701-road-tax"]);
    expect(lines.find((l) => l.recordId === "202612-rent")?.rowNumber).toBe(9);
  });
  it("reads mixed amount formats", () => {
    expect(lines.map((l) => l.planned)).toEqual([2400.5, 2100, 200, 2400.5, 200]);
    expect(moneyFromCell("€1.234,00")).toBe(1234);
    expect(moneyFromCell("—")).toBeNull();
  });
  it("reads serial, ISO and dd/mm/yyyy dates and remembers the stored type", () => {
    expect(lines.map((l) => l.dueDate)).toEqual(["2026-11-27", "2026-12-27", "2026-12-02", "2026-12-02", "2027-01-31"]);
    expect(lines[0].dueKind).toBe("serial");
    expect(lines[1].dueKind).toBe("text");
  });
  it("locks settled lines", () => {
    expect(lines.map((l) => l.locked)).toEqual([true, false, false, false, false]);
  });
});

describe("groupByCycle", () => {
  const groups = groupByCycle(parseBudgetRows(rows), "2026-12");
  it("puts the current cycle first, then upcoming, then past", () => {
    expect(groups.map((g) => [g.cycle, g.past])).toEqual([["2026-12", false], ["2027-01", false], ["2026-11", true]]);
  });
  it("totals planned income, spending and margin from the lines", () => {
    expect(groups[0].totals).toEqual({ income: 2300, spending: 2400.5, margin: -100.5, unpriced: 0 });
  });
  it("orders lines by due date", () => {
    expect(groups[0].lines.map((l) => l.recordId)).toEqual(["202612-car-allowance", "202612-rent", "202612-salary"]);
  });
  it("offers the cycle after the last one", () => {
    expect(cycleChoices(parseBudgetRows(rows), "2026-12")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("validatePatch", () => {
  const open = { tier: "HARD", status: "Active planned", locked: false, scheduleId: "" };
  const settled = { tier: "HARD", status: "Paid", locked: true, scheduleId: "" };
  it("accepts a plain or comma number and a real date", () => {
    expect(validatePatch(open, { planned: "1.250,5", dueDate: "2026-12-05" })).toEqual({ ok: true, patch: { planned: 1250.5, dueDate: "2026-12-05" } });
  });
  it("rejects a non-number, a bad date and an unknown status", () => {
    const r = validatePatch(open, { planned: "abc", dueDate: "2026-02-30", status: "Maybe" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["dueDate", "planned", "status"]);
  });
  it("keeps Paid for spending and Received for income", () => {
    expect(validatePatch(open, { status: "Received" }).ok).toBe(false);
    expect(validatePatch({ ...open, tier: "INCOME" }, { status: "Paid" }).ok).toBe(false);
    expect(validatePatch({ ...open, tier: "INCOME" }, { status: "Received" }).ok).toBe(true);
  });
  it("locks plan, date and item once settled, but lets the status reopen it", () => {
    expect(validatePatch(settled, { planned: "10" }).ok).toBe(false);
    expect(validatePatch(settled, { status: "Planned", planned: "10" }).ok).toBe(true);
  });
  it("will not reopen a payment linked to the Schedule", () => {
    expect(validatePatch({ ...settled, scheduleId: "sch-1" }, { status: "Planned" }).ok).toBe(false);
  });
});

describe("new lines", () => {
  it("builds record ids as <cycle>-<slug>, unique within the Sheet", () => {
    expect(recordIdFor("2026-12", "Fuel 2")).toBe("202612-fuel-2");
    expect(uniqueRecordId("2026-12", "Fuel", ["202612-fuel", "202612-fuel-2"])).toBe("202612-fuel-3");
  });
  it("validates cycle, tier, item, amount and date", () => {
    expect(validateNewLine({ cycle: "2026-12", tier: "BILLS", item: " Fuel ", planned: "40,5", dueDate: "2026-12-10" })).toEqual({
      ok: true, line: { cycle: "2026-12", tier: "BILLS", item: "Fuel", planned: 40.5, dueDate: "2026-12-10" },
    });
    const bad = validateNewLine({ cycle: "Dec", tier: "X", item: "", planned: "x", dueDate: "" });
    expect(bad.ok).toBe(false);
  });
});

describe("changeNote", () => {
  it("logs what changed and when, nothing when nothing changed", () => {
    const before = parseBudgetRows(rows)[1];
    expect(changeNote(before, { planned: 2400 }, "2026-12-11")).toBe("YourOS 2026-12-11: plan 2100,00→2400,00");
    expect(changeNote(before, { planned: 2100 }, "2026-12-11")).toBe("");
  });
});

describe("expected window", () => {
  it("reads and writes the [expected a–b] tag in notes without losing other notes", () => {
    expect(windowFromNotes("CEO approves | [expected 1–10]")).toEqual({ from: 1, to: 10 });
    expect(windowFromNotes("no tag")).toBeNull();
    expect(notesWithWindow("CEO approves", { from: 1, to: 10 })).toBe("CEO approves [expected 1–10]");
    expect(notesWithWindow("CEO approves [expected 1–10]", { from: 2, to: 8 })).toBe("CEO approves [expected 2–8]");
    expect(notesWithWindow("CEO approves [expected 1–10]", null)).toBe("CEO approves");
    expect(windowLabel({ from: 1, to: 10 }, "2026-12")).toBe("1–10 Dec 2026");
  });
  it("parses the tag from the Sheet and validates days, for income lines only", () => {
    const line = parseBudgetRows([HEADER, ["a-1", "2026-12", "INCOME", "Car allowance", 200, "2026-12-10", "Planned", "x", "", "[expected 1–10]"]])[0];
    expect(line.window).toEqual({ from: 1, to: 10 });
    const income = { tier: "INCOME", status: "Planned", locked: false, scheduleId: "" };
    expect(validatePatch(income, { window: { from: "1", to: "10" } })).toEqual({ ok: true, patch: { window: { from: 1, to: 10 } } });
    expect(validatePatch(income, { window: null })).toEqual({ ok: true, patch: { window: null } });
    expect(validatePatch(income, { window: { from: "10", to: "1" } }).ok).toBe(false);
    expect(validatePatch(income, { window: { from: "0", to: "40" } }).ok).toBe(false);
    expect(validatePatch({ ...income, tier: "HARD" }, { window: { from: "1", to: "10" } }).ok).toBe(false);
  });
});
