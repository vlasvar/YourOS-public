import { describe, expect, it } from "vitest";

import { cycleFor, planCycleSeed, type Cell } from "@/lib/active-register/daily-budget";
import { buildObligations, deriveTab, visibleCandidates } from "@/lib/obligations-model";
import { buildSummary } from "@/lib/summary-model";

import { isIncomeLike, nextCycleLines, nextCycleTotal } from "./next-cycle";

// Synthetic data in the live shapes (names and amounts invented).
const serial = (iso: string) => (Date.parse(iso + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000;
const b = (id: string, cycle: string, tier: string, item: string, planned: Cell, due: Cell, status: string, source = "Hand", sched = ""): Cell[] =>
  [id, cycle, tier, item, planned, due, status, source, "Owner", "", sched];

const current: Cell[][] = [
  b("202611-salary", "2026-11", "INCOME", "Acme payroll", 2500, "2026-10-23", "Received"),
  b("202611-rent", "2026-11", "INCOME", "Parent support", 300, "2026-10-26", "Received"),
  b("202611-car-allowance", "2026-11", "INCOME", "Car allowance", 150, "2026-11-10", "Planned"),
  b("202611-mortgage", "2026-11", "HARD", "Harbor mortgage", "€520,50", "2026-11-05", "Paid"),
  b("202611-arrangement-a", "2026-11", "HARD", "Social insurance arrangement A", 300, serial("2026-10-30"), "Paid"),
  b("202611-arrangement-b", "2026-11", "HARD", "Social insurance arrangement B", 50, "2026-10-30", "Paid"),
  b("202611-tax", "2026-11", "HARD", "Tax office instalment", 225, "2026-10-30", "Paid"),
  b("202611-family", "2026-11", "HARD", "Family contribution", 200, "2026-11-01", "Paid"),
  b("202611-instalment", "2026-11", "HARD", "Gadget Instalment 2/3", 150, "2026-11-13", "Paid"),
  b("202611-electricity", "2026-11", "BILLS", "Power utility", 70, "2026-11-03", "Paid"),
  b("202611-water", "2026-11", "BILLS", "Water utility", 30, "2026-11-18", "Active planned"),
  b("202611-fuel", "2026-11", "TRANSPORT", "Fuel", 120, "2026-11-08", "Active planned"),
  b("202611-tolls", "2026-11", "TRANSPORT", "Tolls", 40, "2026-11-08", "Active planned"),
  b("202611-repair", "2026-11", "EXCEPTIONAL", "Gearbox repair", 300, "2026-11-11", "Paid"),
];
// The next cycle holds only two hand-entered rows, each linked to a Schedule row.
const preEntered: Cell[][] = [
  b("hand-road", "2026-12", "HARD", "Road tax", 255, "2026-12-23", "Active planned", "Manual", "s-road"),
  b("hand-home", "2026-12", "HARD", "Home cover instalment", "€190,00", "2026-12-10", "Active planned", "Manual", "s-home"),
];

const s = (id: string, name: string, due: Cell, amount: Cell, status: string, category: string, extra: Record<number, Cell> = {}): Cell[] => {
  const r: Cell[] = new Array(25).fill("");
  Object.assign(r, { 0: id, 1: name, 2: due, 3: amount, 4: status, 12: category, 13: "Owner", 22: 1, 23: 1 }, extra);
  return r;
};
const scheduleMatrix: Cell[][] = [
  ["ID"],
  s("s-moto", "Moto cover", "29/11/2026", "60,00", "open", "insurance_installment"),
  s("s-instalment", "Gadget Instalment 3/3", "13/12/2026", 150, "open", "loan_installment"),
  s("s-road", "Road tax", "31/12/2026", 255, "open", "tax_installment"),
  s("s-home", "Home cover instalment", "10/12/2026", "€190,00", "open", "insurance_installment"),
  s("forecast-salary-2026-11-25", "Payroll ACME", "25/11/2026", 2500, "open", "bills"),
  s("forecast-rent-2026-11-26", "Οικονομική υποστήριξη of γονέα", "26/11/2026", 300, "open", "bills"),
  s("s-cardmin", "Card minimum", "", 25, "open", "card_minimum", { 22: 0 }),
  // history
  s("forecast-salary-2026-10-23", "Payroll ACME", "23/10/2026", 2500, "paid", "bills"),
  s("forecast-rent-2026-10-26", "Οικονομική υποστήριξη of γονέα", "26/10/2026", 300, "paid", "bills"),
  s("s-power-oct", "Power utility", "03/11/2026", 70, "paid", "bills", { 6: "02/11/2026" }),
  s("s-cardmin-paid", "Card minimum", "05/11/2026", 25, "paid", "card_minimum", {22: 0}),
];
const pol = (id: string, name: string, due: string, premium: Cell) => {
  const r: Cell[] = new Array(11).fill("");
  r[0] = id; r[1] = name; r[9] = due; r[10] = premium;
  return r;
};
const insuranceMatrix: Cell[][] = [["ID"], pol("pol-home", "Home cover", "2026-12-10", "190,00"), pol("pol-moto", "Moto policy", "2026-11-29", 60)];

const plan = (records = [...current, ...preEntered], end = "2026-11-24") =>
  nextCycleLines({ currentCycleEnd: end, budgetRecords: records, scheduleMatrix, insuranceMatrix });
const titles = (p: ReturnType<typeof plan>) => p.lines.map((l) => `${l.title} ${l.amount ?? "?"} ${l.due}`);

describe("nextCycleLines", () => {
  it("shows every recurring line plus the open Schedule items, without income or duplicates", () => {
    const p = plan();
    expect(p.cycle).toMatchObject({ id: "2026-12", start: "2026-11-25", end: "2026-12-23" });
    expect(titles(p)).toEqual([
      "Moto cover 60 2026-11-29",
      "Social insurance arrangement A 300 2026-11-30",
      "Social insurance arrangement B 50 2026-11-30",
      "Tax office instalment 225 2026-11-30",
      "Family contribution 200 2026-12-01",
      "Power utility 70 2026-12-03",
      "Harbor mortgage 520.5 2026-12-05",
      "Fuel 120 2026-12-08",
      "Tolls 40 2026-12-08",
      "Home cover instalment 190 2026-12-10",
      "Gadget Instalment 3/3 150 2026-12-13",
      "Road tax 255 2026-12-23",
    ]);
    // the projection follows planCycleSeed: due dates move one month
    expect(p.lines.every((l) => !isIncomeLike(l.key, l.title))).toBe(true);
    const keys = p.lines.map((l) => l.scheduleId ?? l.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(p.lines.filter((l) => /road tax/i.test(l.title))).toHaveLength(1);
    expect(p.lines.filter((l) => /home cover/i.test(l.title))).toHaveLength(1);
    expect(p.lines.filter((l) => /moto/i.test(l.title))).toHaveLength(1);
  });

  it("labels hand-written / Schedule rows as registered and the copied lines as projected", () => {
    const p = plan();
    const by = (t: string) => p.lines.find((l) => l.title.startsWith(t))!;
    expect(by("Road tax")).toMatchObject({ source: "registered", budgetId: "hand-road", scheduleId: "s-road", due: "2026-12-23" });
    expect(by("Home cover")).toMatchObject({ source: "registered", budgetId: "hand-home", scheduleId: "s-home" });
    expect(by("Gadget Instalment")).toMatchObject({ source: "registered", scheduleId: "s-instalment", budgetId: null });
    expect(by("Moto")).toMatchObject({ source: "registered", scheduleId: "s-moto" });
    expect(by("Harbor mortgage")).toMatchObject({ source: "projected", scheduleId: null, budgetId: null, tier: "HARD" });
    expect(by("Fuel")).toMatchObject({ source: "projected", tier: "TRANSPORT" });
  });

  it("totals the known amounts and counts the unknown ones separately (never as 0)", () => {
    const p = plan();
    expect(nextCycleTotal(p.lines)).toMatchObject({ count: 12, known: 2180.5, unknownCount: 0 });
    const unknown = nextCycleLines({
      currentCycleEnd: "2026-11-24", budgetRecords: [...current, ...preEntered], scheduleMatrix,
      insuranceMatrix: [...insuranceMatrix, pol("pol-car", "Car cover", "2026-12-05", "")],
    });
    expect(nextCycleTotal(unknown.lines)).toMatchObject({ count: 13, known: 2180.5, unknownCount: 1, allUnknown: false });
  });

  it("switch-over: once the next cycle's real rows exist, nothing is doubled", () => {
    const seeded = planCycleSeed({ records: [...current, ...preEntered], cycle: cycleFor("2026-11-25"), scheduleMatrix, insuranceMatrix });
    const after = plan([...current, ...preEntered, ...seeded]);
    expect(titles(after)).toEqual(titles(plan()));
    expect(after.lines.every((l) => l.source === "registered")).toBe(true);
    // the same rows entered by hand (no auto-planning marker) are not doubled either
    const byHand = plan([...current, ...preEntered, ...seeded.map((r) => [...r.slice(0, 7), "Hand", ...r.slice(8)])]);
    // (a hand-written row keeps its own name; amounts and dates are the same lines)
    const shape = (p: ReturnType<typeof plan>) => p.lines.map((l) => `${l.amount} ${l.due}`);
    expect(shape(byHand)).toEqual(shape(plan()));
  });

  it("after payday the next cycle is the one after, projected from the seeded rows", () => {
    const seeded = planCycleSeed({ records: [...current, ...preEntered], cycle: cycleFor("2026-11-25"), scheduleMatrix, insuranceMatrix });
    const p = plan([...current, ...preEntered, ...seeded], "2026-12-23");
    expect(p.cycle.id).toBe("2027-01");
    const names = p.lines.map((l) => l.title);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(["Harbor mortgage", "Fuel", "Tolls", "Family contribution"]));
    expect(names.some((n) => /payroll|support|allowance/i.test(n))).toBe(false);
  });

  it("drops a paid / suspended / optional line and keeps a paid one out of the total", () => {
    const records = [
      ...current,
      ...preEntered,
      b("202611-gym", "2026-11", "OPTIONAL", "Gym", 30, "2026-11-04", "Active planned"),
      b("hand-paid", "2026-12", "BILLS", "Phone prepaid", 15, "2026-11-28", "Paid"),
      b("hand-off", "2026-12", "HARD", "Paused plan", 99, "2026-11-28", "Suspended"),
    ];
    const p = plan(records);
    expect(p.lines.find((l) => l.title === "Gym")).toBeUndefined();
    expect(p.lines.find((l) => l.title === "Paused plan")).toBeUndefined();
    expect(p.lines.find((l) => l.title === "Phone prepaid")).toMatchObject({ paid: true });
    expect(nextCycleTotal(p.lines).known).toBe(2180.5);
  });
});

const obligationsInput = (next = plan()) => ({
  today: "2026-11-15",
  scheduleMatrix: scheduleMatrix as never,
  todayCells: { cycleStart: "25/10/2026", cycleEnd: "24/11/2026" },
  picture: { payday: "2026-10-23", start: "2026-10-25", end: "2026-11-24", cycleLabel: "νοέμβριος 2026" },
  lines: [],
  next,
});

describe("obligations screen and home row agree", () => {
  it("the next tab lists the next-cycle lines; its total equals the home row's", () => {
    const model = buildObligations(obligationsInput());
    const tab = deriveTab(model, "next");
    const names = tab.groups.flatMap((g) => g.items.map((i) => i.name));
    expect(names).toHaveLength(12);
    expect(names).not.toContain("Payroll ACME");
    expect(tab.later).toEqual([]); // the 31/12 road tax row is the Budget's 24/12 line
    const summary = buildSummary({
      now: new Date("2026-11-15T10:00:00Z"), today: "2026-11-15",
      picture: { end: "2026-11-24", payday: "2026-10-23" } as never,
      scheduleMatrix, transactionRows: [], accountRows: [],
      todayCells: { cycleStart: "25/10/2026", cycleEnd: "24/11/2026", lastUpdate: "", lastNote: "" },
      drive: { status: "error" }, next: plan(),
    });
    expect(summary.nextCycle!.total).toEqual(tab.open);
    expect(summary.nextCycle!.lines.map((l) => l.title).sort()).toEqual([...names].sort());
  });

  it("ticks: Schedule-linked → form, projection → none (not in the Sheet yet)", () => {
    const items = buildObligations(obligationsInput()).items.filter((i) => i.bucket === "next");
    expect(items.find((i) => i.name === "Road tax")).toMatchObject({ id: "s-road", tick: { kind: "bill" }, source: "registered" });
    expect(items.find((i) => i.name === "Fuel")).toMatchObject({ tick: { kind: "none" }, source: "projected" });
  });

  it("this cycle and the paid tab never show income, forecasts or card minimums", () => {
    const model = buildObligations(obligationsInput());
    const thisTab = deriveTab(model, "this");
    expect(thisTab.groups.flatMap((g) => g.items)).toEqual([]);
    const paid = deriveTab(model, "paid");
    expect(paid.paid.map((i) => i.id)).toEqual(["s-power-oct"]);
    expect(paid.months.map((m) => m.key)).toEqual(["2026-11"]);
  });
});

describe("visibleCandidates", () => {
  const cand = (id: string, over: Record<string, unknown> = {}) => ({
    candidateId: id, scanStatus: "Pending review", receivedAt: "2026-11-10T08:00:00Z", dueDate: null as string | null,
    amount: null as number | null, provider: "Prov", bill: `Bill ${id}`, linkedBillRecordId: null as string | null, ...over,
  });
  const today = "2026-11-15";
  it("keeps recent or still-due pending candidates and hides the rest", () => {
    const list = [
      cand("recent"),
      cand("old-but-due", { receivedAt: "2026-09-01T08:00:00Z", dueDate: "2026-11-20", amount: 40 }),
      cand("old", { receivedAt: "2026-07-26T08:00:00Z" }),
      cand("old-past-due", { receivedAt: "2026-10-13T08:00:00Z", dueDate: "2026-11-03", amount: 70 }),
      cand("resolved", { scanStatus: "Resolved - already registered" }),
      cand("approved", { scanStatus: "Approved" }),
      cand("linked-paid", { linkedBillRecordId: "s-power-oct" }),
      cand("matches-paid", { provider: "Power co", bill: "Power utility", dueDate: "2026-11-03", receivedAt: "2026-11-01T08:00:00Z" }),
      cand("boundary", { receivedAt: "2026-10-25T09:00:00Z" }),
    ];
    expect(visibleCandidates(list, today, scheduleMatrix).map((c) => c.candidateId)).toEqual(["recent", "old-but-due", "boundary"]);
    expect(visibleCandidates([cand("old", { receivedAt: "2026-07-26T08:00:00Z" })], today, scheduleMatrix)).toEqual([]);
  });
});

describe("review fixes", () => {
  const row = (id: string, cycle: string, tier: string, item: string, amount: number, due: string): unknown[] =>
    [id, cycle, tier, item, amount, due, "Active planned", "Hand", "YourOS", "", ""];
  it("keeps two separately registered next-cycle rows that share a due date and an amount", () => {
    const plan = nextCycleLines({
      currentCycleEnd: "2030-03-24",
      budgetRecords: [
        row("a-salary", "2030-04", "INCOME", "Demo salary", 2000, "2030-03-25"),
        row("a-one", "2030-04", "BILLS", "Demo bill one", 50, "2030-04-05"),
        row("a-two", "2030-04", "HARD", "Demo bill two", 50, "2030-04-05"),
      ] as never,
      scheduleMatrix: [["ID"]] as never,
      insuranceMatrix: [["ID"]] as never,
    });
    expect(plan.lines.map((l) => l.title).sort()).toEqual(["Demo bill one", "Demo bill two"]);
    expect(nextCycleTotal(plan.lines).known).toBe(100);
  });
});
