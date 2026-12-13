import { describe, expect, it } from "vitest";

import { isObligationOrOwnTransfer } from "./obligation-payments";

describe("isObligationOrOwnTransfer", () => {
  it("keeps obligation payments and own top-ups out of daily spending", () => {
    expect(isObligationOrOwnTransfer("Example Insurer — motorcycle insurance TEST001", "Insurance", "", "Expense")).toBe(true);
    expect(isObligationOrOwnTransfer("Example Power — electricity bill", "Utilities — Electricity", "", "Expense")).toBe(true);
    expect(isObligationOrOwnTransfer("Demo transfer (savings top-up)", "Personal — Other-bank outflows", "", "Expense")).toBe(true);
  });
  it("keeps real day-to-day spending in, fuel and tolls included", () => {
    expect(isObligationOrOwnTransfer("EXAMPLE HIGHWAY — toll", "Transportation — Tolls", "", "Expense")).toBe(false);
    expect(isObligationOrOwnTransfer("EXAMPLE FUELS", "Transportation — Fuel", "", "Expense")).toBe(false);
    expect(isObligationOrOwnTransfer("EXAMPLE PHARMACY", "Health", "", "Expense")).toBe(false);
  });
});
