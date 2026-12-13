import { describe, expect, it } from "vitest";

import { countsAsSpend, dailySpend } from "@/lib/insights/daily-spend";

import { referenceWalletCategory, referenceWalletMonths, referenceWalletPayments } from "./reference-wallet-model";

const row = (id: string, date: string, what: string, type: string, status: string, amount: string | number, account: string, category: string, scope = "Alex") =>
  [id, date, what, type, status, amount, account, "", category, scope];

const rows = [
  row("p1", "03/07/2030", "Wallet — Demo Delivery", "Expense", "Confirmed", "€12,50", "Reference wallet", "Wallet — Delivery", "external-reference"),
  row("p2", "15/07/2030", "Wallet — Demo Stream", "Expense", "Confirmed", "€9,99", "Reference wallet", "Wallet — Subscriptions"),
  row("p3", "02/08/2030", "Wallet — Demo Course", "Expense", "Confirmed", "€192,00", "Reference wallet", "Wallet — Subscriptions"),
  row("p4", "02/08/2030", "Wallet — Demo Course refund", "Refund", "Confirmed", "€192,00", "Reference wallet", "Wallet — Subscriptions"),
  row("p5", "20/08/2030", "Wallet — Demo Shop", "Expense", "Confirmed", 40, "Reference wallet", "Wallet — Shopping"),
  row("p6", "05/10/2030", "Wallet — Demo Game", "Expense", "Confirmed", "€7,00", "Reference wallet", "Wallet — Gaming"),
  row("p7", "06/10/2030", "Wallet — Mystery", "Expense", "Confirmed", "€3,00", "Reference wallet", ""),
  row("p8", "07/10/2030", "Wallet — Pending", "Expense", "Pending", "€50,00", "Reference wallet", "Wallet — Shopping"),
  row("p9", "08/10/2030", "Wallet — Seller payout", "Income", "Confirmed", "€80,00", "Reference wallet", "Wallet — Other"),
  row("p10", "09/10/2030", "Wallet — Move", "Transfer", "Confirmed", "€30,00", "Reference wallet", ""),
  row("x1", "07/10/2030", "Card shop", "Expense", "Confirmed", "€20,00", "Demo Current", "Personal — Shopping"),
];

describe("reference-wallet-model", () => {
  it("keeps only confirmed Reference wallet rows, for the configured owner, refunds negative", () => {
    const p = referenceWalletPayments(rows);
    expect(p.map((x) => x.id).sort()).toEqual(["p2", "p3", "p4", "p5", "p6", "p7"]);
    expect(p.find((x) => x.id === "p4")?.amount).toBe(-192);
    expect(p.find((x) => x.id === "p2")?.merchant).toBe("Demo Stream");
  });

  it("totals per calendar month, current month first, a same-day refund cancels out", () => {
    const months = referenceWalletMonths(rows, "2030-10-16");
    expect(months.map((m) => [m.key, m.total])).toEqual([
      ["2030-10", 10],
      ["2030-09", 0],
      ["2030-08", 40],
      ["2030-07", 9.99],
    ]);
    expect(months[0].until).toBe("2030-10-16");
    const aug = months[2].categories.map((c) => [c.label, c.total]);
    expect(aug).toEqual([["Subscriptions", 0], ["Shopping", 40]]);
    expect(months[0].categories.map((c) => c.label)).toEqual(["Gaming", "Other"]);
  });

  it("stops at six months", () => {
    expect(referenceWalletMonths(rows, "2031-06-01").length).toBe(6);
  });

  it("maps reference-wallet categories", () => {
    expect(referenceWalletCategory("Wallet — Digital Services")).toBe("digital");
    expect(referenceWalletCategory("Wallet — Delivery")).toBe("delivery");
    expect(referenceWalletCategory("anything else")).toBe("other");
  });

  it("never counts reference wallet as personal spending", () => {
    const base = { date: "2030-10-05", description: "x", type: "Expense", status: "Confirmed", scope: "Alex", amount: 7, category: "c" };
    expect(countsAsSpend({ ...base, account: "Reference wallet" })).toBe(false);
    expect(countsAsSpend({ ...base, account: "Demo Current" })).toBe(true);
    const daily = dailySpend([{ ...base, account: "Reference wallet" }, { ...base, account: "Demo Current", amount: 3 }], "2030-10-05");
    expect(daily.at(-1)?.spent).toBe(3);
  });
});
