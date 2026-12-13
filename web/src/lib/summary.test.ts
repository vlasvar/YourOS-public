import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DailyPicture } from "@/lib/active-register/daily-budget";
import { BUCKET_NEXT, BUCKET_NONE, BUCKET_THIS } from "@/lib/insights/obligation-buckets";
import {
  balanceEvidence,
  buildSummary,
  parseOperatorStamp,
  staleBalances,
  statementSummary,
  summaryTransactions,
  type SummaryInput,
} from "@/lib/summary-model";

const batchGet = vi.hoisted(() => vi.fn());
vi.mock("@/lib/sheets/client", () => ({
  createSheetsClient: () => ({ spreadsheets: { values: { batchGet } } }),
}));
const listStatementFiles = vi.hoisted(() => vi.fn());
vi.mock("@/lib/integrations/drive", () => ({ listStatementFiles }));

import { loadSummary } from "@/lib/summary";
import { cosBatchGetResponse, isCosRequest, serialOf } from "@/test/cos-fixture";
import { CosUnreadableError } from "@/lib/active-register/cos";

const cosOverrides = {
  cos_cycle_start: serialOf("2026-10-23"), cos_cycle_end: serialOf("2026-11-24"), cos_next_payday: serialOf("2026-11-25"),
  cos_last_update: "14/11/2026 06:47", cos_last_note: "Νυχτερινός έλεγχος",
};

const NOW = new Date("2026-11-14T10:00:00Z"); // Saturday, Athens 12:00
const TODAY = "2026-11-14";

const picture = {
  cycle: "2026-11", cycleLabel: "νοέμβριος 2026", start: "2026-10-25", end: "2026-11-24", payday: "2026-10-23", asOf: TODAY,
  income: 2200, incomeReceived: 2000, incomeExpected: 200, essential: 570, livingBudget: 1630, livingSpent: 188.9,
  livingRemaining: 275, budgetRemaining: 1440, dailyAllowance: 25, availableCash: 550, obligationsToPayroll: 275,
  daysLeft: 11, dueRemaining: 80, duePaid: 490, refreshedAt: NOW.toISOString(), items: [],
  level2: { monthlyEssentials: null, target: null, saved: 0, savingsAccountFound: false, remaining: null, percent: null, nextDebt: null },
} satisfies DailyPicture;

const scheduleRow = (id: string, item: string, due: string, amount: number | string, status = "open", category = "utility", owner = "self") => {
  const r: (string | number)[] = new Array(25).fill("");
  r[0] = id; r[1] = item; r[2] = due; r[3] = amount; r[4] = status; r[12] = category; r[13] = owner; r[23] = 1;
  return r;
};

const tx = (id: string, date: string, desc: string, amount: number | string, type = "Expense", status = "Confirmed", scope = "Alex") =>
  [id, date, desc, type, status, amount, "Checking Account", "", "Groceries", scope];

const accounts = [
  ["a1", "Checking", "Checking", "", "", 1, "", "", "", "", 550, "", "", "", "", "", "", "", "", "", "", "", "", "13/11/2026"],
  ["a2", "Old Savings", "Savings", "", "", 1, "", "", "", "", 900, "", "", "", "", "", "", "", "", "", "", "", "", "01/10/2026"],
  ["a3", "Card", "Credit Card", "", "", 0, "", "", "", "", -10, "", "", "", "", "", "", "", "", "", "", "", "", "01/01/2026"],
];

function input(overrides: Partial<SummaryInput> = {}): SummaryInput {
  return {
    now: NOW,
    today: TODAY,
    picture,
    scheduleMatrix: [
      ["Record ID"],
      scheduleRow("s1", "Power", "20/11/2026", 75),
      scheduleRow("s2", "Water", "28/11/2026", ""), // unknown amount, next cycle
      scheduleRow("s3", "Loan", "12/12/2026", 620),
      scheduleRow("s4", "Accountant", "", 180),
      scheduleRow("s5", "Card minimum", "20/11/2026", 35, "open", "card_minimum"),
      scheduleRow("s6", "Paid thing", "10/11/2026", 10, "paid"),
    ],
    transactionRows: [
      tx("t1", "12/11/2026", "Corner Basket — 09:12 card", 20),
      tx("t2", "12/11/2026", "Nimbus Cafe", 5.5),
      tx("t3", "13/11/2026", "Fern Pharmacy", "12,30"),
      tx("t4", "13/11/2026", "Refund", 4, "Reimbursement"),
      tx("t5", "13/11/2026", "Other person", 99, "Expense", "Confirmed", "Partner"),
      tx("t6", "13/11/2026", "Cancelled one", 7, "Expense", "Cancelled"),
    ],
    accountRows: accounts,
    todayCells: { cycleStart: "23/10/2026", cycleEnd: "24/11/2026", lastUpdate: "14/11/2026 06:47", lastNote: "Πρωινός έλεγχος." },
    drive: {
      status: "ok",
      files: [
        { id: "f1", name: "X_2026-11-12_y.csv", createdTime: "2026-11-13T07:00:00Z", modifiedTime: null },
        { id: "f2", name: "X_2026-11-13_y.csv", createdTime: "2026-11-14T07:00:00Z", modifiedTime: null },
        { id: "f3", name: "no date here.csv", createdTime: null, modifiedTime: null },
      ],
    },
    ...overrides,
  };
}

describe("buildSummary", () => {
  it("passes the DailyPicture through untouched (headline figures are not recomputed)", () => {
    const s = buildSummary(input());
    expect(s.picture).toBe(picture);
  });

  it("builds the daily series from confirmed Alex expenses only", () => {
    const s = buildSummary(input());
    expect(s.daily.map((d) => [d.date, d.spent, d.count])).toEqual([
      ["2026-11-12", 25.5, 2],
      ["2026-11-13", 12.3, 1],
      ["2026-11-14", 0, 0],
    ]);
    expect(s.daily[0].maxWhat).toBe("Corner Basket");
    expect(s.stats.find((x) => x.key === "month:2026-11")).toEqual({ key: "month:2026-11", total: 37.8, days: 3, avg: 12.6 });
    expect(s.comparisons.map((c) => c.id)).toEqual(["trend", "month", "week"]);
    expect(s.weeks).toEqual([{ key: "week:2026-11-09", value: 12.6 }]);
  });

  it("keeps day-list transactions (incl. refunds) but drops other scopes and cancelled rows", () => {
    const s = buildSummary(input());
    expect(s.transactions.map((t) => t.id)).toEqual(["t1", "t2", "t3", "t4"]);
    expect(s.transactions[2].amount).toBe(12.3);
  });

  it("buckets obligations by Today!B5 and never counts an unknown amount as 0", () => {
    const s = buildSummary(input());
    expect(s.obligations.items.map((i) => [i.id, i.bucket])).toEqual([
      ["s1", BUCKET_THIS], ["s5", BUCKET_THIS], ["s2", BUCKET_NEXT], ["s3", BUCKET_NEXT], ["s4", BUCKET_NONE],
    ]);
    const next = s.obligations.totals.find((t) => t.bucket === BUCKET_NEXT)!;
    expect(next).toMatchObject({ count: 2, knownTotal: 620, unknownCount: 1, complete: false });
    expect(s.cycle).toEqual({ start: "2026-10-23", end: "2026-11-24", fromSheet: true });
  });

  it("falls back to the computed cycle when Today!B4/B5 are unreadable", () => {
    const s = buildSummary(input({ todayCells: { cycleStart: "", cycleEnd: "??", lastUpdate: "", lastNote: "" } }));
    expect(s.cycle).toEqual({ start: "2026-10-23", end: "2026-11-24", fromSheet: false });
    expect(s.operator).toEqual({ date: null, time: null, raw: null, note: null });
  });

  it("reads statement freshness from file names and handles no access", () => {
    const s = buildSummary(input());
    expect(s.statements).toMatchObject({ status: "ok", latest: "2026-11-13" });
    // Saturday: Thursday's statement is the expected one, Friday's is newer → ok.
    expect(s.statements.status === "ok" && s.statements.freshness.state).toBe("ok");
    expect(s.statements.status === "ok" && s.statements.files.map((f) => f.id)).toEqual(["f2", "f1"]);
    expect(statementSummary({ status: "no-access" }, TODAY)).toEqual({ status: "no-access" });
    expect(statementSummary({ status: "error" }, TODAY)).toEqual({ status: "error" });
  });

  it("carries the balance evidence date and flags estimates", () => {
    const s = buildSummary(input());
    expect(s.evidence).toEqual({ account: "Old Savings", date: "2026-10-01", ageDays: 44, estimate: true, stale: true });
    expect(balanceEvidence(accounts.slice(1), TODAY)).toMatchObject({ account: "Old Savings", ageDays: 44, estimate: true, stale: true });
    expect(balanceEvidence([], TODAY)).toMatchObject({ date: null, estimate: true, stale: true });
    expect(staleBalances(accounts, TODAY)).toEqual([{ account: "Old Savings", date: "2026-10-01", ageDays: 44 }]);
  });

  it("parses the operator stamp from text, serials and ISO instants", () => {
    expect(parseOperatorStamp("14/11/2026 06:47", " ok ")).toEqual({ date: TODAY, time: "06:47", raw: "14/11/2026 06:47", note: "ok" });
    // 46340.28125 = 14/11/2026 06:45 (sheet wall clock)
    expect(parseOperatorStamp(46340.28125, "")).toMatchObject({ date: TODAY, time: "06:45" });
    expect(parseOperatorStamp(46340, "")).toMatchObject({ date: TODAY, time: null, raw: "14/11/2026" });
    expect(parseOperatorStamp("2026-11-14T04:47:00Z", "")).toMatchObject({ date: TODAY, time: "06:47" });
  });

  it("maps raw transaction cells like the artifact's tx loader", () => {
    expect(summaryTransactions([["", "1/1/2026"], tx("t9", "bad", "x", 1)])).toEqual([]);
  });
});

describe("loadSummary", () => {
  beforeEach(() => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "");
    batchGet.mockReset();
    listStatementFiles.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("reads Today by name in one request, the tabs in another, and lists Drive once", async () => {
    const empty = { values: [] };
    const tabs = { data: { valueRanges: [empty, { values: [["Record ID"]] }, { values: [["h"], ...input().transactionRows] }, empty, { values: [["h"], ...accounts] }, empty] } };
    batchGet.mockImplementation(async (args: { ranges?: string[] }) => (isCosRequest(args) ? cosBatchGetResponse(cosOverrides) : tabs));
    listStatementFiles.mockResolvedValue({ status: "no-access" });

    const s = await loadSummary(NOW);
    expect(batchGet).toHaveBeenCalledTimes(2);
    const tabRanges = batchGet.mock.calls.map((c) => c[0].ranges as string[]).find((r) => r[0] !== "cos_cycle_start");
    expect(tabRanges?.some((r) => r.includes("Today"))).toBe(false);
    expect(batchGet.mock.calls.some((c) => isCosRequest(c[0]))).toBe(true);
    expect(listStatementFiles).toHaveBeenCalledTimes(1);
    expect(s.operator).toMatchObject({ date: TODAY, time: "06:47", note: "Νυχτερινός έλεγχος" });
    expect(s.cycle.end).toBe("2026-11-24");
    expect(s.statements).toEqual({ status: "no-access" });
    expect(s.daily.length).toBe(3);
  });

  it("shows an error instead of numbers when a cos_* name is unreadable", async () => {
    const empty = { values: [] };
    batchGet.mockImplementation(async (args: { ranges?: string[] }) =>
      isCosRequest(args) ? cosBatchGetResponse({ ...cosOverrides, cos_free: "#REF!" }) : { data: { valueRanges: [empty, empty, empty, empty, empty, empty] } });
    listStatementFiles.mockResolvedValue({ status: "no-access" });
    await expect(loadSummary(NOW)).rejects.toThrow(CosUnreadableError);
    await expect(loadSummary(NOW)).rejects.toThrow(/cos_free/);
  });

  it("turns a Drive failure into a calm error state", async () => {
    const empty = { values: [] };
    batchGet.mockImplementation(async (args: { ranges?: string[] }) =>
      isCosRequest(args) ? cosBatchGetResponse(cosOverrides) : { data: { valueRanges: [empty, empty, empty, empty, empty, empty] } });
    listStatementFiles.mockRejectedValue(new Error("boom"));
    const s = await loadSummary(NOW);
    expect(s.statements).toEqual({ status: "error" });
  });
});
