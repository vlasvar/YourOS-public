import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  ack: vi.fn(async () => ({ ok: true, message: "Paid ✓" })),
  paid: vi.fn(async () => ({ ok: true, data: {} })),
  approve: vi.fn(async (_p: unknown, f: FormData) => ({ ok: true, data: { candidateId: String(f.get("candidateId")) } })),
  reject: vi.fn(async (_p: unknown, f: FormData) => ({ ok: true, data: { candidateId: String(f.get("candidateId")) } })),
  scan: vi.fn(async () => ({ ok: true, data: { searched: 3, created: 1, duplicates: 2 } })),
  refresh: vi.fn(),
}));
vi.mock("@/app/actions/daily", () => ({ acknowledgeDailyItem: m.ack }));
vi.mock("@/app/actions/finance", () => ({ markBillPaid: m.paid, saveTransaction: vi.fn(), saveBill: vi.fn(), saveInsurance: vi.fn(), saveGoal: vi.fn(), saveAccount: vi.fn(), saveObligation: vi.fn(), getQuickAddOptions: vi.fn(async () => ({ accounts: [], categories: [] })) }));
vi.mock("@/app/actions/calendar", () => ({ addPayableToCalendarAction: vi.fn() }));
vi.mock("@/app/actions/bill-intake", () => ({
  approveBillCandidateAction: m.approve, rejectBillCandidateAction: m.reject, scanBillEmailAction: m.scan,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));

import { buildObligations } from "@/lib/obligations-model";
import type { ObligationsPageData } from "@/lib/obligations";
import { ObligationsScreen } from "./obligations-screen";

const row = (id: string, over: Record<number, unknown> = {}) => {
  const r: unknown[] = Array(25).fill("");
  Object.assign(r, { 0: id, 1: `Item ${id}`, 2: "2026-11-20", 3: 10, 4: "open", 12: "bills", 13: "Alex", 23: 1 }, over);
  return r;
};
const model = buildObligations({
  today: "2026-11-14",
  scheduleMatrix: [["h"], row("a", { 3: 100 }), row("b", { 2: "2026-12-05" }), row("d", { 3: "", 4: "needs-review" }), row("p", { 4: "paid", 2: "2026-11-02" })] as never,
  todayCells: { cycleStart: "25/10/2026", cycleEnd: "24/11/2026" },
  picture: { payday: "2026-10-23", start: "2026-10-25", end: "2026-11-24", cycleLabel: "νοέμβριος 2026" },
  lines: [{ id: "L1", paymentId: "a", name: "Item a", dueDate: "2026-11-20", amount: 100, paid: false, type: "BILLS" }],
});
const cand = (id: string, over = {}) => ({
  candidateId: id, gmailMessageId: id, threadId: "t", receivedAt: "2026-11-13T07:00:00Z", provider: "Prov", bill: `Bill ${id}`,
  dueDate: "2026-11-30", amount: 20, currency: "EUR", evidenceStatus: "Confirmed candidate", scanStatus: "Pending review",
  sourceEvidence: "", notes: null, createdAt: "", updatedAt: "", reviewedAt: null, linkedBillRecordId: null, fingerprint: id, ...over,
});
const data = (candidates: unknown[] = []) =>
  ({ ok: true, model, paymentAccounts: ["Main"], refreshedAt: "2026-11-14T06:00:00Z", candidates: { ok: true, candidates } }) as unknown as Extract<ObligationsPageData, { ok: true }>;

beforeEach(() => vi.clearAllMocks());

describe("ObligationsScreen", () => {
  it("opens on ?tab and switches tabs without a server call", () => {
    render(<ObligationsScreen data={data()} initialTab="next" />);
    expect(screen.getByRole("heading", { level: 1, name: "Obligations" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Next cycle" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Item b")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Paid" }));
    expect(screen.getByText("Item p")).toBeVisible();
    expect(m.refresh).not.toHaveBeenCalled();
  });

  it("shows — for a total of unknown amounts and never 0", () => {
    render(<ObligationsScreen data={data()} initialTab="this" />);
    expect(screen.getByTestId("head-total")).toHaveTextContent("100,00");
    expect(screen.getByText(/\+ 1 with an unknown amount/)).toBeVisible();
  });

  it("ticking a daily line confirms, calls acknowledgeDailyItem and settles the row", async () => {
    render(<ObligationsScreen data={data()} initialTab="this" />);
    fireEvent.click(screen.getByRole("button", { name: "Paid Item a" }));
    const dialog = screen.getByRole("dialog", { name: "Paid" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, paid" }));
    await waitFor(() => expect(m.ack).toHaveBeenCalledWith("L1", null));
    expect(await screen.findByText("Paid ✓")).toBeVisible();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: "Paid Item a" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Paid \(2\)/ })).toBeVisible();
  });

  it("ticking a daily line with an edited amount sends that amount", async () => {
    render(<ObligationsScreen data={data()} initialTab="this" />);
    fireEvent.click(screen.getByRole("button", { name: "Paid Item a" }));
    const dialog = screen.getByRole("dialog", { name: "Paid" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Amount paid/ }), { target: { value: "12,5" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, paid" }));
    await waitFor(() => expect(m.ack).toHaveBeenCalledWith("L1", 12.5));
  });

  it("mark-paid sheet validates before calling the action", async () => {
    render(<ObligationsScreen data={data()} initialTab="this" />);
    fireEvent.click(screen.getByRole("button", { name: "Paid Item d" }));
    const dialog = screen.getByRole("dialog", { name: "Paid" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Record payment" }));
    expect(await within(dialog).findByText("Choose a payment account.")).toBeVisible();
    expect(within(dialog).getByText(/Enter the amount/)).toBeVisible();
    expect(m.paid).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "Main" } });
    fireEvent.change(within(dialog).getByLabelText(/Amount paid/), { target: { value: "12,5" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Record payment" }));
    await waitFor(() => expect(m.paid).toHaveBeenCalledTimes(1));
    const form = (m.paid.mock.calls[0] as unknown as [null, FormData])[1];
    expect(form.get("recordId")).toBe("d");
    expect(form.get("amount")).toBe("12.5");
  });

  it("approve, reject and scan call the existing actions", async () => {
    render(<ObligationsScreen data={data([cand("c1"), cand("c2", { amount: null })])} initialTab="this" />);
    expect(screen.getByRole("button", { name: "Approve Bill c2" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Approve Bill c1" }));
    await waitFor(() => expect(m.approve).toHaveBeenCalled());
    expect((m.approve.mock.calls[0] as unknown as [null, FormData])[1].get("candidateId")).toBe("c1");
    expect(await screen.findByText("Approved")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button", { name: "Dismiss Bill c2" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Bill c2" }));
    await waitFor(() => expect(m.reject).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole("button", { name: "Scan now" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Scan now" }));
    await waitFor(() => expect(m.scan).toHaveBeenCalled());
    expect(await screen.findByText(/Checked 3 messages/)).toBeVisible();
  });

  it("the next tab shows each line's origin and no tick for a projection not yet in the Sheet", () => {
    const withNext = buildObligations({
      today: "2026-11-14",
      scheduleMatrix: [["h"], row("s-road", { 1: "Road tax", 2: "2026-12-31", 3: 255 }), row("forecast-salary-2026-11-25", { 1: "Payroll ACME", 2: "2026-11-25", 3: 2000 })] as never,
      todayCells: { cycleStart: "25/10/2026", cycleEnd: "24/11/2026" },
      picture: { payday: "2026-10-23", start: "2026-10-25", end: "2026-11-24", cycleLabel: "νοέμβριος 2026" },
      lines: [],
      next: {
        cycle: { id: "2026-12", label: "δεκέμβριος 2026", start: "2026-11-25", end: "2026-12-24", payday: "2026-11-25" },
        lines: [
          { key: "202612-fuel", title: "Fuel", amount: 120, due: "2026-12-08", tier: "TRANSPORT", category: null, source: "projected", scheduleId: null, budgetId: null, paid: false },
          { key: "hand-road", title: "Road tax", amount: 255, due: "2026-12-24", tier: "HARD", category: null, source: "registered", scheduleId: "s-road", budgetId: "hand-road", paid: false },
          { key: "202612-ins", title: "Car cover", amount: null, due: "2026-12-05", tier: "HARD", category: null, source: "projected", scheduleId: null, budgetId: null, paid: false },
        ],
      },
    });
    render(<ObligationsScreen data={{ ...data(), model: withNext }} initialTab="next" />);
    expect(screen.getByTestId("head-total")).toHaveTextContent("375,00");
    expect(screen.getByText(/\+ 1 with an unknown amount/)).toBeVisible();
    expect(screen.getAllByText("Projected from the current cycle")).toHaveLength(2);
    expect(screen.getByText("Registered")).toBeVisible();
    expect(screen.queryByText("Payroll ACME")).toBeNull();
    expect(screen.getAllByText("Road tax")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Paid Fuel" })).toBeNull();
    expect(screen.getByRole("button", { name: "Paid Road tax" })).toHaveAttribute("data-tick-kind", "form");
  });

  it("hides the e-mail section entirely when no candidate is left", () => {
    render(<ObligationsScreen data={data([])} initialTab="this" />);
    expect(screen.queryByText("From e-mail")).toBeNull();
    expect(screen.queryByRole("button", { name: "Scan now" })).toBeNull();
  });
});
