import { describe, expect, it } from "vitest";

import { filterWritableFields, WritableFieldError } from "@/lib/sheets/write-policy";

describe("Sheet write policy", () => {
  it("rejects writes to calculated tables", () => {
    expect(() => filterWritableFields("Monthly Budget", { Actual: 12 })).toThrow(
      WritableFieldError,
    );
  });

  it("accepts only declared Bill input fields", () => {
    expect(filterWritableFields("Bills", { Bill: "Power", Amount: 50 })).toEqual({
      Bill: "Power",
      Amount: 50,
    });
  });

  it("rejects calculated and automation-managed Bill fields", () => {
    expect(() => filterWritableFields("Bills", { "Calendar Event ID": "x" })).toThrow(
      "Calendar Event ID",
    );
  });

  it("rejects relation and formula fields from Transactions", () => {
    expect(() => filterWritableFields("Transactions", { "Signed Cash Effect": -50 })).toThrow();
    expect(() => filterWritableFields("Transactions", { "Account Row ID": 2 })).toThrow();
  });
});
