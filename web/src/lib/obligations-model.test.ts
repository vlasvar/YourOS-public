import { describe, expect, it } from "vitest";

import { buildObligations, deriveTab, parseTab, sumAmounts } from "./obligations-model";

const row = (id: string, over: Record<number, unknown> = {}) => {
  const r: unknown[] = Array(25).fill("");
  Object.assign(r, { 0: id, 1: id, 2: "2026-11-20", 3: 10, 4: "open", 12: "bills", 13: "Alex", 23: 1 }, over);
  return r;
};
const matrix = [
  ["Record ID"],
  row("a", { 2: "2026-11-20", 3: 100 }),
  row("b", { 2: "2026-12-05", 3: 50 }),
  row("c", { 2: "", 3: "" }),
  row("d", { 2: "2026-11-21", 3: "", 4: "needs-review" }),
  row("p1", { 2: "2026-11-10", 3: 30, 4: "paid", 6: "2026-11-11" }),
  row("p2", { 2: "2026-10-12", 3: 20, 4: "paid" }),
  row("p3", { 2: "2026-10-02", 3: "", 4: "paid" }),
  row("x", { 12: "card_minimum", 22: 0, 4: "paid", 2: "2026-11-12" }),
];
const model = buildObligations({
  today: "2026-11-14",
  scheduleMatrix: matrix as never,
  todayCells: { cycleStart: "25/10/2026", cycleEnd: "24/11/2026" },
  picture: { payday: "2026-10-23", start: "2026-10-25", end: "2026-11-24", cycleLabel: "November 2026" },
  lines: [{ id: "L1", paymentId: "a", name: "a", dueDate: "2026-11-20", amount: 100, paid: false, type: "BILLS" }],
});

describe("obligations model", () => {
  it("buckets with the cycle end from Today and picks the tick kind", () => {
    const t = deriveTab(model, "this");
    expect(t.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual(["a", "d"]);
    expect(model.items.find((i) => i.id === "a")!.tick).toEqual({ kind: "daily", lineId: "L1" });
    expect(model.items.find((i) => i.id === "d")!.tick).toEqual({ kind: "bill" });
    const n = deriveTab(model, "next");
    expect(n.groups.flatMap((g) => g.items.map((i) => i.id))).toEqual(["b"]);
    expect(n.undated.map((i) => i.id)).toEqual(["c"]);
  });
  it("totals never count an unknown amount as 0", () => {
    const t = deriveTab(model, "this");
    expect(t.open).toMatchObject({ count: 2, known: 100, unknownCount: 1, allUnknown: false });
    expect(sumAmounts([model.items.find((i) => i.id === "d")!])).toMatchObject({ allUnknown: true, known: 0 });
    expect(sumAmounts([]).allUnknown).toBe(false);
  });
  it("paid share ignores uncounted rows and follows settled items", () => {
    expect(deriveTab(model, "this").paidShare).toBeCloseTo(1 / 3);
    const after = deriveTab(model, "this", { a: { amount: 100, paidOn: "2026-11-14" } });
    expect(after.paidShare).toBeCloseTo(2 / 3);
    expect(after.open.count).toBe(1);
    expect(after.paid.map((i) => i.id).sort()).toEqual(["a", "p1"]);
  });
  it("groups paid history by month, newest first, unknown dates last", () => {
    const t = deriveTab(model, "paid");
    expect(t.months.map((m) => m.key)).toEqual(["2026-11", "2026-10"]);
    expect(t.months[1].items.map((i) => i.id)).toEqual(["p2", "p3"]);
    expect(t.months[1].total).toMatchObject({ known: 20, unknownCount: 1 });
    expect(t.paid.find((i) => i.id === "p1")!.paidOn).toBe("2026-11-11");
  });
  it("parses the tab param", () => {
    expect([parseTab("next"), parseTab("paid"), parseTab("zzz"), parseTab(undefined)]).toEqual(["next", "paid", "this", "this"]);
  });
});
