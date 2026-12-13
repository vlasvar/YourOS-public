import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/sheets/client", () => ({ createSheetsClient: () => mocks.client }));
vi.mock("@/lib/integrations/payment-lock", () => ({
  createPaymentLock: () => ({ withBillLock: async (_key: string, fn: () => Promise<unknown>) => fn() }),
}));
vi.mock("@/lib/demo-mode", () => ({ isCommandCenterDemo: () => false }));
vi.mock("@/auth", () => ({ requireAllowedSession: async () => undefined }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { cosBatchGetResponse, isCosRequest } from "@/test/cos-fixture";
import { headerRowFor } from "@/test/sheet-headers";
import { acknowledgeDailyItem } from "@/app/actions/daily";

type Cell = string | number | null;
const NATIVE_TABS = ["Accounts", "Transactions", "Schedule", "Obligations", "Insurance", "INBOX", "Cases"];
const colIndex = (letters: string) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** A Sheet in memory: Budget (header on row 4) and the native tabs the repository reads. */
function sheet(budgetLines: Cell[][], cos: Parameters<typeof cosBatchGetResponse>[0] = {}) {
  const budget: Cell[][] = [headerRowFor("Budget") as Cell[], ...budgetLines];
  const tabs: Record<string, Cell[][]> = Object.fromEntries(NATIVE_TABS.map((t) => [t, [headerRowFor(t) as Cell[]]]));
  const bill: Cell[] = Array(26).fill(null);
  Object.assign(bill, { 0: "bill-1", 1: "Power", 2: 46361, 3: 120, 4: "open", 12: "bills", 13: "Alex", 22: 1, 23: 1, 24: "resolved" });
  tabs.Schedule.push(bill);
  const writes: string[] = [];
  const get = vi.fn(async ({ range }: { range: string }) => {
    const [, tab, a1] = /^'([^']+)'!(.+)$/.exec(range) ?? [];
    if (tab === "Budget") {
      if (a1 === "A4:N600") return { data: { values: budget } };
      if (a1 === "A4:AA4") return { data: { values: [budget[0]] } };
      const m = /^G(\d+):N\d+$/.exec(a1);
      if (m) return { data: { values: [budget[Number(m[1]) - 4].slice(6, 14)] } };
    }
    if (a1 === "A1:AA1") return { data: { values: [tabs[tab][0]] } };
    throw new Error("unexpected values.get " + range);
  });
  const batchGet = vi.fn(async (args: { ranges?: string[] }) =>
    isCosRequest(args) ? cosBatchGetResponse(cos) : { data: { valueRanges: NATIVE_TABS.map((t) => ({ values: tabs[t] })) } });
  const batchUpdate = vi.fn(async (request: { requestBody: { data: { range: string; values: Cell[][] }[] } }) => {
    for (const item of request.requestBody.data) {
      const [, tab, letters, rowText] = /^'([^']+)'!([A-Z]+)(\d+)$/.exec(item.range)!;
      writes.push(`${tab}!${letters}${rowText}`);
      const rows = tab === "Budget" ? budget : tabs[tab];
      const rowIndex = tab === "Budget" ? Number(rowText) - 4 : Number(rowText) - 1;
      rows[rowIndex] ??= Array(27).fill(null);
      rows[rowIndex][colIndex(letters)] = item.values[0][0];
    }
    return { data: {} };
  });
  mocks.client = { spreadsheets: { values: { get, batchGet, batchUpdate } } };
  return { budget, tabs, writes, batchUpdate };
}

const line = (id: string, tier: string, planned: Cell, extra: Partial<Record<number, Cell>> = {}): Cell[] => {
  const r: Cell[] = Array(14).fill(null);
  Object.assign(r, { 0: id, 1: "2026-12", 2: tier, 3: id, 4: planned, 5: "2026-12-05", 6: "Active planned", 7: "Auto monthly planning", 8: "YourOS", 9: "", 10: "" }, extra);
  return r;
};

const BUDGET_ROW = (n: number) => n - 4; // Budget row number -> index in the fake
beforeEach(() => vi.clearAllMocks());

describe("acknowledgeDailyItem: the tick", () => {
  it("writes the actual amount to N with status G and note J, and never touches E", async () => {
    const s = sheet([line("202612-fuel", "HARD", 100)]);
    const result = await acknowledgeDailyItem("202612-fuel", "92,50");
    expect(result.ok).toBe(true);
    expect(s.writes.sort()).toEqual(["Budget!G5", "Budget!J5", "Budget!N5"]);
    const row = s.budget[BUDGET_ROW(5)];
    expect(row[6]).toBe("Paid");
    expect(row[13]).toBe(92.5);
    expect(row[4]).toBe(100);
    expect(String(row[9])).toContain("ποσό 92,50 € (προϋπ. 100,00 €)");
  });

  it("defaults the actual amount to the planned one", async () => {
    const s = sheet([line("202612-tolls", "HARD", 45)]);
    await acknowledgeDailyItem("202612-tolls");
    const row = s.budget[BUDGET_ROW(5)];
    expect(row[13]).toBe(45);
    expect(String(row[9])).not.toContain("προϋπ.");
  });

  it("reads a planned amount stored as Greek text, so an unchanged amount is not 'changed'", async () => {
    const s = sheet([line("202612-mortgage", "HARD", "495,98")]);
    await acknowledgeDailyItem("202612-mortgage", 495.98);
    const row = s.budget[BUDGET_ROW(5)];
    expect(row[13]).toBe(495.98);
    expect(row[4]).toBe("495,98");
    expect(String(row[9])).not.toContain("προϋπ.");
  });

  it("an income line becomes Received and records the amount that actually arrived", async () => {
    const s = sheet([line("202612-salary", "INCOME", 2800)]);
    const result = await acknowledgeDailyItem("202612-salary", 2700);
    expect(result).toMatchObject({ ok: true, message: "The receipt was recorded." });
    const row = s.budget[BUDGET_ROW(5)];
    expect([row[6], row[13], row[4]]).toEqual(["Received", 2700, 2800]);
  });

  it("on a line linked to Schedule: Schedule gets status, date and note only; Budget gets G, J, N; no amounts rewritten", async () => {
    const s = sheet([line("202612-power", "BILLS", 137.43, { 10: "bill-1" })]);
    const result = await acknowledgeDailyItem("202612-power", 130);
    expect(result.ok).toBe(true);
    const schedule = s.writes.filter((w) => w.startsWith("Schedule!")).map((w) => w.replace(/\d+$/, ""));
    expect(schedule.sort()).toEqual(["Schedule!E", "Schedule!G", "Schedule!K"]);
    expect(s.writes.filter((w) => w.startsWith("Budget!")).sort()).toEqual(["Budget!G5", "Budget!J5", "Budget!N5"]);
    expect(s.tabs.Schedule[1][3]).toBe(120); // Schedule amount untouched
    expect(s.tabs.Schedule[1][4]).toBe("paid");
    expect(s.budget[BUDGET_ROW(5)][4]).toBe(137.43); // planned untouched
    expect(s.budget[BUDGET_ROW(5)][13]).toBe(130);
  });

  it("creates no Transactions row and writes nothing outside Budget G/J/N and Schedule E/G/K", async () => {
    const s = sheet([line("202612-power", "BILLS", 137.43, { 10: "bill-1" })]);
    await acknowledgeDailyItem("202612-power", 130);
    expect(s.writes.some((w) => w.startsWith("Transactions!"))).toBe(false);
    for (const w of s.writes) expect(w).toMatch(/^(Budget!(G|J|N)5|Schedule!(E|G|K)2)$/);
  });

  it("is a no-op the second time: nothing is rewritten", async () => {
    const s = sheet([line("202612-fuel", "HARD", 100)]);
    await acknowledgeDailyItem("202612-fuel", 92.5);
    s.batchUpdate.mockClear();
    const again = await acknowledgeDailyItem("202612-fuel", 92.5);
    expect(again.ok).toBe(true);
    expect(s.batchUpdate).not.toHaveBeenCalled();
  });

  it("does not guess an amount when the plan is unknown and none was entered", async () => {
    const s = sheet([line("202612-water", "HARD", null)]);
    await acknowledgeDailyItem("202612-water");
    expect(s.budget[BUDGET_ROW(5)][6]).toBe("Paid");
    expect(s.budget[BUDGET_ROW(5)][13]).toBeNull();
  });

  it("refuses a bad amount before touching the Sheet", async () => {
    const s = sheet([line("202612-fuel", "HARD", 100)]);
    expect((await acknowledgeDailyItem("202612-fuel", "abc")).ok).toBe(false);
    expect((await acknowledgeDailyItem("202612-fuel", 0)).ok).toBe(false);
    expect(s.batchUpdate).not.toHaveBeenCalled();
  });

  it("does nothing when a cos_* name is unreadable", async () => {
    const s = sheet([line("202612-fuel", "HARD", 100)], { cos_free: "#REF!" });
    const result = await acknowledgeDailyItem("202612-fuel", 92.5);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/cos_free/);
    expect(s.batchUpdate).not.toHaveBeenCalled();
  });

  it("refuses when the Budget header no longer has actual_paid_eur in N", async () => {
    const s = sheet([line("202612-fuel", "HARD", 100)]);
    s.budget[0][13] = "something else";
    const result = await acknowledgeDailyItem("202612-fuel", 92.5);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/header row does not match/);
    expect(s.batchUpdate).not.toHaveBeenCalled();
  });
});
