import { describe, expect, it, vi } from "vitest";

import { cosBatchGetResponse } from "@/test/cos-fixture";
import { headerRowFor } from "@/test/sheet-headers";
import {
  appendRows,
  assertHeaderMatches,
  assertWritableColumns,
  columnLetters,
  firstEmptyRow,
  TAB_POLICIES,
  WriteGuardError,
  writeCells,
  type GuardClient,
} from "@/lib/sheets/write-guard";

const L = (letters: string) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function client(headers: Record<string, unknown[]> = {}, columnA: unknown[][] = [], cos: Parameters<typeof cosBatchGetResponse>[0] = {}) {
  const get = vi.fn(async ({ range }: { range: string }) => {
    const tab = /^'([^']+)'!/.exec(range)?.[1] ?? "";
    if (/!A\d+:AA\d+$/.test(range)) return { data: { values: [headers[tab] ?? headerRowFor(tab)] } };
    if (range.endsWith("!A:A")) return { data: { values: columnA } };
    throw new Error("unexpected " + range);
  });
  const batchUpdate = vi.fn(async () => ({ data: {} }));
  const append = vi.fn(async () => ({ data: {} }));
  const batchGet = vi.fn(async () => cosBatchGetResponse(cos));
  return {
    get, batchUpdate, append, batchGet,
    sheets: { spreadsheets: { values: { get, batchUpdate, append, batchGet } } } as unknown as GuardClient,
  };
}

describe("column policy", () => {
  it("never allows the array-formula columns on Transactions", () => {
    for (const letter of ["K", "L", "X", "Y"]) {
      expect(() => assertWritableColumns("Transactions", "append", [L(letter)])).toThrow(WriteGuardError);
      expect(() => assertWritableColumns("Transactions", "update", [L(letter)])).toThrow(WriteGuardError);
    }
  });

  it("allows A–J and M–W on Transactions, and Z only for a Balance Adjustment", () => {
    const ok = [..."ABCDEFGHIJ", ..."MNOPQRSTUVW"].map(L);
    expect(() => assertWritableColumns("Transactions", "append", ok)).not.toThrow();
    expect(() => assertWritableColumns("Transactions", "append", [L("Z")])).toThrow(WriteGuardError);
    expect(() => assertWritableColumns("Transactions", "append", [L("Z")], { balanceAdjustment: true })).not.toThrow();
  });

  it("allows only D, E, L, M, N on Accounts and refuses G, H, I, K, X, Y and the evidence columns", () => {
    expect(() => assertWritableColumns("Accounts", "update", ["D", "E", "L", "M", "N"].map(L))).not.toThrow();
    for (const letter of ["F", "G", "H", "I", "K", "O", "P", "U", "X", "Y", "Z"]) {
      expect(() => assertWritableColumns("Accounts", "update", [L(letter)]), letter).toThrow(WriteGuardError);
    }
    expect(() => assertWritableColumns("Accounts", "append", [0])).toThrow(WriteGuardError);
  });

  it("on Budget allows append A:K and an edit of D, E, F, G, J, N but never the keys A, B, C or the KPI block L, M", () => {
    expect(() => assertWritableColumns("Budget", "append", "ABCDEFGHIJK".split("").map(L))).not.toThrow();
    expect(() => assertWritableColumns("Budget", "update", ["D", "E", "F", "G", "J", "N"].map(L))).not.toThrow();
    for (const letter of ["A", "B", "C", "H", "K", "L", "M"]) {
      expect(() => assertWritableColumns("Budget", "update", [L(letter)]), letter).toThrow(WriteGuardError);
    }
    expect(() => assertWritableColumns("Budget", "append", [L("L")])).toThrow(WriteGuardError);
  });

  it("on Schedule changes only status, payment date and note of an existing row", () => {
    expect(() => assertWritableColumns("Schedule", "update", ["E", "G", "K"].map(L))).not.toThrow();
    expect(() => assertWritableColumns("Schedule", "update", [L("D")])).toThrow(/column D/);
    expect(() => assertWritableColumns("Schedule", "append", [L("Z")])).toThrow(WriteGuardError);
  });

  it("treats Today, Portfolio, Portfolio_Log and unknown tabs as read-only", () => {
    for (const tab of ["Today", "Portfolio", "Portfolio_Log", "FACTS", "Budget_v2"]) {
      expect(() => assertWritableColumns(tab, "update", [1])).toThrow(/never writes to/);
    }
  });

  it("names columns by letter", () => {
    expect([0, 10, 25, 26].map(columnLetters)).toEqual(["A", "K", "Z", "AA"]);
  });
});

describe("header check", () => {
  it("passes on the live header and ignores extra columns to the right", async () => {
    const extra = [...headerRowFor("Transactions", 27), "new column"];
    const { sheets } = client({ Transactions: extra });
    await expect(assertHeaderMatches(sheets, "sheet", "Transactions")).resolves.toBeUndefined();
  });

  it("refuses when a column was inserted before the app's columns", async () => {
    const shifted = headerRowFor("Transactions");
    shifted.splice(3, 0, "Inserted");
    const { sheets, batchUpdate } = client({ Transactions: shifted });
    await expect(
      writeCells(sheets, "sheet", { tab: "Transactions", kind: "append", cells: [{ row: 5, col: 1, value: 1 }] }),
    ).rejects.toThrow(/header row does not match/);
    expect(batchUpdate).not.toHaveBeenCalled();
  });

  it("reads the Budget header on row 4", async () => {
    const { sheets, get } = client();
    await assertHeaderMatches(sheets, "sheet", "Budget");
    expect(get).toHaveBeenCalledWith(expect.objectContaining({ range: "'Budget'!A4:AA4" }));
  });

  it("refuses when Budget N4 is missing", async () => {
    const header = headerRowFor("Budget");
    header[13] = null;
    const { sheets } = client({ Budget: header });
    await expect(assertHeaderMatches(sheets, "sheet", "Budget")).rejects.toThrow(/N4 expected "actual_paid_eur"/);
  });
});

describe("writeCells", () => {
  it("writes allowed cells with RAW values after the header check", async () => {
    const { sheets, batchUpdate } = client();
    await writeCells(sheets, "sheet", {
      tab: "Budget", kind: "update",
      cells: [{ row: 9, col: 6, value: "Paid" }, { row: 9, col: 13, value: 12.5 }],
    });
    expect(batchUpdate).toHaveBeenCalledWith({
      spreadsheetId: "sheet",
      requestBody: {
        valueInputOption: "RAW",
        data: [
          { range: "'Budget'!G9", values: [["Paid"]] },
          { range: "'Budget'!N9", values: [[12.5]] },
        ],
      },
    });
  });

  it("refuses a forbidden column without reading or writing anything", async () => {
    const { sheets, get, batchUpdate } = client();
    await expect(
      writeCells(sheets, "sheet", { tab: "Budget", kind: "update", cells: [{ row: 9, col: 11, value: 99 }] }),
    ).rejects.toThrow(/column L/);
    expect(get).not.toHaveBeenCalled();
    expect(batchUpdate).not.toHaveBeenCalled();
  });

  it("refuses to write the header row", async () => {
    const { sheets, batchUpdate } = client();
    await expect(
      writeCells(sheets, "sheet", { tab: "Budget", kind: "update", cells: [{ row: 4, col: 6, value: "x" }] }),
    ).rejects.toThrow(/header/);
    expect(batchUpdate).not.toHaveBeenCalled();
  });
});

describe("appendRows", () => {
  it("appends A:K rows on Budget", async () => {
    const { sheets, append } = client();
    await appendRows(sheets, "sheet", { tab: "Budget", range: "'Budget'!A4:K600", rows: [Array(11).fill("x")] });
    expect(append).toHaveBeenCalledTimes(1);
  });

  it("refuses a row wider than the range, so the KPI block L:M can never be hit", async () => {
    const { sheets, append } = client();
    await expect(
      appendRows(sheets, "sheet", { tab: "Budget", range: "'Budget'!A4:K600", rows: [Array(12).fill("x")] }),
    ).rejects.toThrow(/wider/);
    await expect(
      appendRows(sheets, "sheet", { tab: "Budget", range: "'Budget'!A4:M600", rows: [Array(12).fill("x")] }),
    ).rejects.toThrow(/column L/);
    expect(append).not.toHaveBeenCalled();
  });

  it("refuses appends on a tab the app never writes", async () => {
    const { sheets } = client();
    await expect(
      appendRows(sheets, "sheet", { tab: "Today", range: "'Today'!A1:B2", rows: [["x"]] }),
    ).rejects.toThrow(/never writes to Today/);
  });
});

describe("firstEmptyRow", () => {
  it("returns the first row below the header whose column A is empty", async () => {
    const { sheets } = client({}, [["ID"], ["a"], ["b"], [""], ["d"]]);
    expect(await firstEmptyRow(sheets, "sheet", "Transactions")).toBe(4);
  });

  it("starts below the Budget header on row 4", async () => {
    const { sheets } = client({}, [["t"], ["t"], ["t"], ["record_id"], ["a"]]);
    expect(await firstEmptyRow(sheets, "sheet", "Budget")).toBe(6);
  });

  it("returns the row after the last when nothing is empty", async () => {
    const { sheets } = client({}, [["ID"], ["a"]]);
    expect(await firstEmptyRow(sheets, "sheet", "Transactions")).toBe(3);
  });
});

describe("policy table", () => {
  it("has a header map for every writable tab and no overlap between formula columns and allowed columns", () => {
    for (const [tab, policy] of Object.entries(TAB_POLICIES)) {
      expect(Object.keys(policy.headers).length, tab).toBeGreaterThan(0);
    }
    const tx = TAB_POLICIES.Transactions;
    for (const letter of ["K", "L", "X", "Y"]) {
      expect(tx.append.has(L(letter))).toBe(false);
      expect(tx.update.has(L(letter))).toBe(false);
    }
  });
});

describe("tightened tabs (28/11 answers)", () => {
  it("Obligations: only status C and note L", () => {
    expect(() => assertWritableColumns("Obligations", "update", [L("C"), L("L")])).not.toThrow();
    for (const letter of ["D", "E", "F", "G", "J", "K", "M", "S"]) {
      expect(() => assertWritableColumns("Obligations", "update", [L(letter)]), letter).toThrow(WriteGuardError);
    }
    expect(() => assertWritableColumns("Obligations", "append", [0])).toThrow(WriteGuardError);
  });

  it("Insurance is read-only", () => {
    expect(() => assertWritableColumns("Insurance", "update", [1])).toThrow(/your assistant maintains it/);
    expect(() => assertWritableColumns("Insurance", "append", [0])).toThrow(/your assistant maintains it/);
  });

  it("Cases: status D and note G only; H (who we wait on) never", () => {
    expect(() => assertWritableColumns("Cases", "update", [L("D"), L("G")])).not.toThrow();
    for (const letter of ["B", "C", "E", "F", "H", "I", "J"]) {
      expect(() => assertWritableColumns("Cases", "update", [L(letter)]), letter).toThrow(WriteGuardError);
    }
    expect(() => assertWritableColumns("Cases", "append", [0, 1, 2, 3])).not.toThrow();
  });

  it("Cases: a goal the app created may also change title C, date F and funding rule G", () => {
    expect(() => assertWritableColumns("Cases", "update", ["C", "D", "F", "G"].map(L), { goal: true })).not.toThrow();
    expect(() => assertWritableColumns("Cases", "update", [L("H")], { goal: true })).toThrow(WriteGuardError);
    expect(() => assertWritableColumns("Cases", "update", [L("C")])).toThrow(WriteGuardError);
  });

  it("INBOX is unchanged", () => {
    expect(() => assertWritableColumns("INBOX", "append", [0, 1, 2, 3, 4, 5, 6, 7])).not.toThrow();
    expect(() => assertWritableColumns("INBOX", "update", [6, 7])).not.toThrow();
  });
});
