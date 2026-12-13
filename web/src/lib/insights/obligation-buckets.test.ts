import { describe, expect, it } from "vitest";

import { BUCKET_NEXT, BUCKET_NONE, BUCKET_THIS, bucketObligations, bucketTotals, parseSheetDate, scheduleRowsFromMatrix, type ScheduleRow } from "./obligation-buckets";

const row = (id: string, over: Partial<ScheduleRow> = {}): ScheduleRow => ({
  id, item: id, due: "2026-11-30", amount: 10, status: "open", category: "bills", owner: "Alex", required: "1", ...over,
});

describe("bucketObligations", () => {
  const rows = [
    row("a", { due: "2026-12-05", amount: 100 }),
    row("b", { due: "2026-11-24", amount: 50 }), // == cycle end -> this cycle
    row("c", { due: null, amount: null }),
    row("d", { due: "2026-11-10", amount: 20, status: "needs-review" }),
    row("e", { status: "paid" }),
    row("f", { required: "0" }),
    row("g", { owner: "reference", required: "0" }),
    row("h", { category: "card_minimum", required: "0" }),
    row("i", { due: "2026-11-01", status: "disputed", amount: null }),
    row("j", { required: "" }), // only "0" excludes
  ];
  const out = bucketObligations(rows, "2026-11-24");
  it("filters and buckets like the artifact", () => {
    expect(Object.fromEntries(out.map((o) => [o.id, o.bucket]))).toEqual({
      i: BUCKET_THIS, d: BUCKET_THIS, b: BUCKET_THIS, j: BUCKET_NEXT, a: BUCKET_NEXT, c: BUCKET_NONE,
    });
  });
  it("sorts by due date, undated last", () => {
    expect(out.map((o) => o.id)).toEqual(["i", "d", "b", "j", "a", "c"]);
  });
  it("totals never treat unknown as 0", () => {
    const t = Object.fromEntries(bucketTotals(out).map((b) => [b.bucket, b]));
    expect(t[BUCKET_THIS]).toEqual({ bucket: BUCKET_THIS, count: 3, knownTotal: 70, unknownCount: 1, complete: false });
    expect(t[BUCKET_NEXT]).toMatchObject({ count: 2, knownTotal: 110, unknownCount: 0, complete: true });
    expect(t[BUCKET_NONE]).toMatchObject({ count: 1, knownTotal: 0, unknownCount: 1, complete: false });
  });
  it("without a readable cycle end everything dated is next cycle", () => {
    expect(bucketObligations([row("x")], null)[0].bucket).toBe(BUCKET_NEXT);
  });
});

describe("scheduleRowsFromMatrix / parseSheetDate", () => {
  it("parses dd/mm/yyyy, ISO and serial dates", () => {
    expect(parseSheetDate("05/12/2026")).toBe("2026-12-05");
    expect(parseSheetDate("2026-12-05")).toBe("2026-12-05");
    expect(parseSheetDate(46361)).toBe("2026-12-05");
    expect(parseSheetDate("31/02/2026")).toBeNull();
    expect(parseSheetDate("")).toBeNull();
  });
  it("reads the Schedule columns", () => {
    const header = Array(25).fill("h");
    const r = Array(25).fill(null);
    Object.assign(r, { 0: "id1", 1: "Test bill", 2: 46361, 3: 12.5, 4: "open", 12: "bills", 13: "Alex", 23: 1 });
    const skipped = Array(25).fill(null);
    expect(scheduleRowsFromMatrix([header, r, skipped])).toEqual([
      { id: "id1", item: "Test bill", due: "2026-12-05", amount: 12.5, status: "open", category: "bills", owner: "Alex", required: "1" },
    ]);
  });
});
