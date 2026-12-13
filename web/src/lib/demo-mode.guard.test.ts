/**
 * Gate for loosening isCommandCenterDemo(): with demo mode on, no loader and
 * no Server Action may construct a Google (Sheets/Gmail/Calendar/OAuth) or
 * Redis client, or even look for credentials.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const spies = vi.hoisted(() => {
  const trip = (name: string) =>
    vi.fn(() => {
      throw new Error(`demo guard: ${name} must not be constructed in demo mode`);
    });
  return {
    sheets: trip("google.sheets"),
    drive: trip("google.drive"),
    calendar: trip("google.calendar"),
    gmail: trip("google.gmail"),
    jwt: trip("google.auth.JWT"),
    oauth2: trip("google.auth.OAuth2"),
    redis: trip("Redis"),
    session: vi.fn(async () => {
      throw new Error("demo guard: demo must not require a session");
    }),
  };
});

vi.mock("googleapis", () => ({
  google: {
    sheets: spies.sheets,
    drive: spies.drive,
    calendar: spies.calendar,
    gmail: spies.gmail,
    auth: { JWT: spies.jwt, OAuth2: spies.oauth2 },
  },
}));
vi.mock("@upstash/redis", () => ({ Redis: spies.redis }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/auth", () => ({ requireAllowedSession: spies.session }));
vi.mock("@/lib/integrations/google-oauth", () => ({
  createUserGoogleAuth: spies.oauth2,
}));
vi.mock("@/lib/bill-intake/live", () => ({
  createLiveBillIntegration: spies.gmail,
}));
vi.mock("@/lib/sheets/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/sheets/client")>();
  return { ...actual, createSheetsClient: spies.sheets };
});

import { addPayableToCalendarAction } from "@/app/actions/calendar";
import { acknowledgeDailyItem } from "@/app/actions/daily";
import {
  approveBillCandidateAction,
  rejectBillCandidateAction,
  scanBillEmailAction,
} from "@/app/actions/bill-intake";
import {
  getQuickAddOptions,
  markBillPaid,
  saveAccount,
  saveBill,
  saveGoal,
  saveInsurance,
  saveObligation,
  saveTransaction,
} from "@/app/actions/finance";
import { loadDailyPicture } from "@/lib/active-register/daily-budget";
import { loadCommandCenterSnapshot } from "@/lib/command-center-data";
import { recheckStatementsAction } from "@/app/actions/statements";
import { loadSummary } from "@/lib/summary";
import { listDebts } from "@/lib/active-register/repository";
import { listPortfolio } from "@/lib/investments";
import { listProperties } from "@/lib/properties";
import { loadBrowseIndex } from "@/lib/browse-data";
import { listStatementFiles } from "@/lib/integrations/drive";
import { loadObligations } from "@/lib/obligations";
import { loadSpending } from "@/lib/spending";
import { getQuickAddRecords } from "@/components/quick-add/records";

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

function expectNothingExternal() {
  for (const [name, spy] of Object.entries(spies)) {
    expect(spy, name).not.toHaveBeenCalled();
  }
}

describe("demo mode never reaches external services", () => {
  beforeEach(() => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "");
    Object.values(spies).forEach((spy) => spy.mockClear());
    return () => vi.unstubAllEnvs();
  });

  it("loadDailyPicture serves a fixture picture", async () => {
    const picture = await loadDailyPicture();
    expect(picture.items.length).toBeGreaterThan(5);
    expect(picture.items.some((item) => item.paid)).toBe(true);
    expect(picture.items.some((item) => !item.paid && item.type !== "INCOME")).toBe(true);
    expectNothingExternal();
  });

  it("loadSummary serves the whole home screen from fixtures", async () => {
    const summary = await loadSummary();
    expect(summary.picture.items.length).toBeGreaterThan(5);
    expect(summary.daily.length).toBeGreaterThan(30);
    expect(summary.transactions.length).toBeGreaterThan(30);
    expect(summary.obligations.items.length).toBeGreaterThan(0);
    expect(summary.statements).toMatchObject({ status: "ok", latest: expect.any(String) });
    expect(summary.operator.date).not.toBeNull();
    expect(summary.evidence.date).not.toBeNull();
    expectNothingExternal();
  });

  it("recheckStatementsAction re-reads fixtures without Redis or a session", async () => {
    await expect(recheckStatementsAction()).resolves.toMatchObject({ ok: true });
    await expect(recheckStatementsAction()).resolves.toMatchObject({ ok: false });
    expectNothingExternal();
  });



  it("loadCommandCenterSnapshot serves fixtures", async () => {
    const snapshot = await loadCommandCenterSnapshot();
    expect(snapshot.transactions.length).toBeGreaterThan(50);
    expectNothingExternal();
  });

  it("acknowledgeDailyItem succeeds without Sheets, Redis or a session", async () => {
    await expect(acknowledgeDailyItem("demo-item-1")).resolves.toMatchObject({ ok: true });
    await expect(acknowledgeDailyItem("!!")).resolves.toMatchObject({ ok: false });
    expectNothingExternal();
  });

  it("finance actions use the fake repository", async () => {
    await expect(getQuickAddOptions()).resolves.toMatchObject({ accounts: expect.any(Array) });
    const saved = await saveTransaction(null, form({
      effectiveDate: "2026-11-01", name: "Demo coffee", type: "Expense", status: "Confirmed",
      amount: "3.5", currency: "EUR", account: "Demo Current", category: "Dining Out",
    }));
    expect(saved.ok, JSON.stringify(saved)).toBe(true);
    await saveBill(null, form({ name: "Demo bill", dueDate: "2026-12-01", amount: "10", currency: "EUR", status: "Upcoming" }));
    await saveInsurance(null, form({ name: "Demo policy", status: "Active" }));
    await saveGoal(null, form({ name: "Demo goal", status: "Active" }));
    await saveAccount(null, form({ recordId: "demo-acc-current", status: "Active", reportedBalance: "100", balanceAsOf: "2026-11-01", includeInLiquidity: "true" }));
    await saveObligation(null, form({ recordId: "demo-obl-card", status: "Active", currentBalance: "100" }));
    const paid = await markBillPaid(null, form({
      recordId: "demo-priority-bill", paymentAccount: "Demo Current",
      effectiveDate: "2026-11-02", transactionName: "Demo electricity", amount: "75",
    }));
    expect(paid.ok, JSON.stringify(paid)).toBe(true);
    expectNothingExternal();
  });

  it("bill intake actions return synthetic results", async () => {
    await expect(scanBillEmailAction()).resolves.toMatchObject({ ok: true });
    const candidateId = "6f1c2b7e-8a3d-4c55-9a4e-0d6b7a1e2f90";
    await expect(approveBillCandidateAction(null, form({ candidateId }))).resolves.toMatchObject({ ok: true });
    await expect(rejectBillCandidateAction(null, form({ candidateId }))).resolves.toMatchObject({ ok: true });
    expectNothingExternal();
  });

  it("calendar action fakes the event", async () => {
    await expect(
      addPayableToCalendarAction(null, form({ sourceKind: "bill", recordId: "demo-priority-bill" })),
    ).resolves.toMatchObject({ ok: true, data: { reused: false } });
    expectNothingExternal();
  });

  it("loadSpending serves /spending from fixtures", async () => {
    const data = await loadSpending();
    expect(data.status).toBe("ok");
    expectNothingExternal();
  });

  it("loadObligations serves /obligations, including the e-mail candidates, from fixtures", async () => {
    const data = await loadObligations();
    expect(data.ok).toBe(true);
    if (!data.ok) return;
    expect(data.model.items.length).toBeGreaterThan(5);
    expect(data.candidates).toMatchObject({ ok: true, candidates: expect.any(Array) });
    // stale, resolved and already-paid e-mail candidates are hidden
    if (data.candidates.ok) expect(data.candidates.candidates.map((c) => c.bill)).toEqual(["Lumen Power bill", "Nimbus Mobile plan"]);
    // the next cycle repeats the recurring Budget lines; income forecasts never appear
    const next = data.model.items.filter((i) => i.bucket === "next").map((i) => i.name);
    expect(next).toEqual(expect.arrayContaining(["Harbor Bank mortgage", "Family contribution", "Orbit Fuel budget", "Motorway tolls", "Road tax (synthetic)"]));
    expect(next.filter((n) => n === "Road tax (synthetic)")).toHaveLength(1);
    expect(data.model.items.some((i) => i.id.startsWith("forecast-"))).toBe(false);
    expectNothingExternal();
  });

  it("the Browse loaders (index, debts, documents listing) serve fixtures", async () => {
    const index = await loadBrowseIndex();
    expect(Object.keys(index.summaries)).toHaveLength(8);
    expect(index.summaries.nutrition.value).toMatch(/kcal$/);
    expect((await listDebts()).length).toBeGreaterThan(0);
    await expect(listStatementFiles()).resolves.toMatchObject({ status: "ok" });
    expectNothingExternal();
  });

  it("listProperties serves the synthetic properties and constructs no client", async () => {
    const result = await listProperties();
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.properties.every((p) => p.name.startsWith("Demo"))).toBe(true);
    expectNothingExternal();
  });

  it("listPortfolio serves the synthetic portfolio and constructs no client", async () => {
    const result = await listPortfolio();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.positions.every((p) => p.ticker.startsWith("DEMO-"))).toBe(true);
      expect(result.log.length).toBeGreaterThan(200);
    }
    expectNothingExternal();
  });

  it("getQuickAddRecords (Quick Add account / obligation pickers) serves fixtures without a session", async () => {
    const records = await getQuickAddRecords();
    expect(records.accounts.length).toBeGreaterThan(0);
    expect(records.obligations.length).toBeGreaterThan(0);
    expectNothingExternal();
  });

  it("markBillPaid finds the Schedule rows /obligations shows (fixture ids agree)", async () => {
    const data = await loadObligations();
    if (!data.ok) throw new Error("obligations fixture failed");
    const bill = data.model.items.find((item) => item.id === "sch-gym-disputed");
    expect(bill?.tick.kind).toBe("bill");
    const paid = await markBillPaid(null, form({
      recordId: "sch-gym-disputed", paymentAccount: "Demo Current",
      effectiveDate: "2026-11-02", transactionName: "Payment Summit Gym", amount: "120",
    }));
    expect(paid.ok, JSON.stringify(paid)).toBe(true);
    if (paid.ok) expect(paid.data.Status).toBe("Paid");
    // Every Schedule id the screen can open a mark-paid sheet for exists in the write layer.
    // (Next-cycle projections that are not in the Sheet yet have no Schedule id and no tick.)
    for (const item of data.model.items.filter((i) => i.status !== "paid" && i.scheduleId)) {
      const result = await markBillPaid(null, form({
        recordId: item.scheduleId!, paymentAccount: "Demo Current", effectiveDate: "2026-11-02", transactionName: `Payment ${item.name}`, amount: "10",
      }));
      expect(result.ok, `${item.id}: ${JSON.stringify(result)}`).toBe(true);
    }
    expectNothingExternal();
  });

  it("the trap works: outside demo the loaders do try to reach Google", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "");
    await expect(loadDailyPicture()).rejects.toThrow(/demo guard/);
    expect(spies.sheets).toHaveBeenCalled();
  });
});
