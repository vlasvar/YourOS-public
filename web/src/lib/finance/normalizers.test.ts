import { describe, expect, it } from "vitest";

import {
  SheetContractError,
  normalizeTable,
  sheetSerialToIsoDate,
} from "@/lib/finance/normalizers";
import { parseFinanceTable } from "@/lib/finance/schema";

describe("finance table normalization", () => {
  it("converts a Google Sheets serial date to an ISO date", () => {
    expect(sheetSerialToIsoDate(46244)).toBe("2026-08-10");
  });

  it("maps exact headers while preserving zero and converting blanks to null", () => {
    expect(
      normalizeTable(
        ["Record ID", "Amount", "Notes"],
        [["abc", 0, ""], ["def", 25, undefined]],
        ["Record ID", "Amount"],
      ),
    ).toEqual([
      { "Record ID": "abc", Amount: 0, Notes: null, __rowNumber: 2 },
      { "Record ID": "def", Amount: 25, Notes: null, __rowNumber: 3 },
    ]);
  });

  it("rejects a table when a required visible header has drifted", () => {
    expect(() => normalizeTable(["ID"], [["abc"]], ["Record ID"])).toThrow(
      SheetContractError,
    );
  });

  it("maps live Account headers to the domain without treating credit as cash", () => {
    const accounts = parseFinanceTable("Accounts", [
      [
        "Record ID",
        "Account",
        "Institution",
        "Type",
        "Status",
        "Reported Balance",
        "Calculated Balance",
        "Balance As Of",
        "Include in Liquidity",
        "Credit Card Debt",
        "Available Credit",
        "Liquidity Missing",
        "Notes",
      ],
      ["card", "Example Card", "Example Bank", "Credit Card", "Active", 0, 125, 46244, false, 50, 950, false, ""],
    ]);

    expect(accounts[0]).toMatchObject({
      recordId: "card",
      rowNumber: 2,
      name: "Example Card",
      calculatedBalance: 125,
      balanceAsOf: "2026-08-10",
      includeInLiquidity: false,
      creditCardDebt: 50,
      availableCredit: 950,
      notes: null,
    });
  });

  it("ignores formula-only placeholder rows that have no business record", () => {
    expect(
      parseFinanceTable("Accounts", [
        ["Record ID", "Account", "Type", "Status", "Include in Liquidity", "Liquidity Missing"],
        ["", "", "", "", false, false],
      ]),
    ).toEqual([]);

    expect(
      parseFinanceTable("Bills", [
        ["Record ID", "Bill", "Due Date", "Status", "Include in Cash Flow", "Paid Flag"],
        ["", "", "", "", false, false],
      ]),
    ).toEqual([]);
  });
});
