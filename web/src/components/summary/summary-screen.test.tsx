import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DailyPicture } from "@/lib/active-register/daily-budget";
import { buildSummary, type SummaryInput } from "@/lib/summary-model";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }), usePathname: () => "/" }));
const acknowledgeDailyItem = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/daily", () => ({ acknowledgeDailyItem }));
vi.mock("@/app/actions/statements", () => ({ recheckStatementsAction: vi.fn(async () => ({ ok: true, message: "ok" })) }));

import { SummaryScreen } from "./summary-screen";

const TODAY = "2026-11-14";

const picture: DailyPicture = {
  cycle: "2026-11", cycleLabel: "νοέμβριος 2026", start: "2026-10-25", end: "2026-11-24", payday: "2026-10-23", asOf: TODAY,
  income: 2200, incomeReceived: 2000, incomeExpected: 200, essential: 570, livingBudget: 1630, livingSpent: 188.9,
  livingRemaining: 275, budgetRemaining: 1440, dailyAllowance: 12.5, availableCash: 550, obligationsToPayroll: 275,
  daysLeft: 11, dueRemaining: 80, duePaid: 490, refreshedAt: "2026-11-14T08:00:00Z",
  level2: { monthlyEssentials: 2425.54, target: 7276.62, saved: 0, savingsAccountFound: false, remaining: 7276.62, percent: 0,
    nextDebt: { name: "Demo Watch — Instalment Plan", ends: "2026-12-13", monthly: 150 } },
  items: [
    { id: "salary", type: "INCOME", name: "Salary", amount: 2000, plannedAmount: 2000, dueDate: "2026-10-23", paymentId: null, paid: false, received: true, source: "budget" },
    { id: "allowance", type: "INCOME", name: "Car allowance", amount: 200, plannedAmount: 200, dueDate: "2026-11-15", paymentId: null, paid: false, received: false, source: "budget" },
    { id: "mortgage", type: "HARD", name: "Mortgage", amount: 490, plannedAmount: 500, dueDate: "2026-11-05", paymentId: null, paid: true, received: false, source: "budget" },
    { id: "power", type: "BILLS", name: "Power bill", amount: 80, plannedAmount: 80, dueDate: "2026-11-20", paymentId: null, paid: false, received: false, source: "budget" },
    { id: "fuel", type: "TRANSPORT", name: "Fuel", amount: 80, plannedAmount: 80, dueDate: null, paymentId: null, paid: false, received: false, source: "budget" },
  ],
};

const tx = (id: string, date: string, desc: string, amount: number, category = "Groceries", type = "Expense") =>
  [id, date, desc, type, "Confirmed", amount, "Checking Account", "", category, "Alex"];

function data(overrides: Partial<SummaryInput> = {}) {
  return buildSummary({
    now: new Date("2026-11-14T10:00:00Z"),
    today: TODAY,
    picture,
    scheduleMatrix: [["Record ID"]],
    transactionRows: [
      tx("t1", "10/11/2026", "Blue Door Bistro", 30, "Dining Out"),
      tx("t2", "12/11/2026", "Corner Basket — 09:12", 20),
      tx("t3", "12/11/2026", "Nimbus Cafe", 5.5, "Dining Out"),
      tx("t4", "13/11/2026", "Fern Pharmacy", 12.3, "Health"),
      tx("t5", "13/11/2026", "Shop refund", 4, "Refund", "Reimbursement"),
    ],
    accountRows: [["a1", "Checking", "", "", "", 1, "", "", "", "", 550, "", "", "", "", "", "", "", "", "", "", "", "", "13/11/2026"]],
    todayCells: { cycleStart: "23/10/2026", cycleEnd: "24/11/2026", lastUpdate: "14/11/2026 06:47", lastNote: "Πρωινός έλεγχος." },
    drive: { status: "ok", files: [{ id: "f", name: "S_2026-11-13_x.csv", createdTime: null, modifiedTime: null }] },
    ...overrides,
  });
}

const pin = (id: string) => document.getElementById(id) as HTMLElement;

describe("SummaryScreen", () => {
  beforeEach(() => {
    refresh.mockClear();
    acknowledgeDailyItem.mockReset();
  });

  it("shows a failed rollover and a calendar/Sheet disagreement, and nothing when all is well", () => {
    const { rerender } = render(<SummaryScreen data={data()} />);
    expect(screen.queryByRole("alert", { name: "Cycle warning" })).not.toBeInTheDocument();
    const base = data();
    rerender(<SummaryScreen data={{ ...base, picture: { ...base.picture, rolloverError: "The rollover of cycle 2027-01 did not complete: boom", cycleCheck: "The Sheet applies; tell your assistant." } }} />);
    const alert = screen.getByRole("alert", { name: "Cycle warning" });
    expect(alert).toHaveTextContent("did not complete: boom");
    expect(alert).toHaveTextContent("The Sheet applies");
  });

  it("shows the DailyPicture headline figures with their evidence date", () => {
    render(<SummaryScreen data={data()} />);
    expect(screen.getByRole("heading", { level: 1, name: "ALEX" })).toBeInTheDocument();
    expect(screen.getByText("Updated: Today at 06:47")).toBeInTheDocument();
    // Headline = cash now (cos_cash_now); after-obligations and per-day are the Sheet's own figures.
    expect(pin("pin-available")).toHaveTextContent("Available now");
    expect(pin("pin-available")).toHaveTextContent("550,00");
    expect(pin("pin-available")).toHaveTextContent("until 24/11");
    expect(pin("pin-available")).toHaveTextContent("Checking · 13/11");
    expect(pin("pin-available")).toHaveTextContent("After obligations until 24/11: €275,00");
    expect(pin("pin-available")).toHaveTextContent("− €275,00 cycle obligations");
    expect(pin("pin-perday")).toHaveTextContent("12,50");
    expect(pin("pin-perday")).toHaveTextContent("for 11 days");
    // Unpaid lines of the cycle (Budget + Schedule).
    expect(pin("pin-obligations")).toHaveTextContent("80,00");
    expect(pin("pin-statement")).toHaveTextContent("13/11");
  });

  it("selects the latest day with spending by default and fills the day pins and list", () => {
    render(<SummaryScreen data={data()} />);
    // Today (14/11) has no spending; 13/11 is the latest day that has.
    expect(pin("pin-spent")).toHaveTextContent("13 Nov");
    expect(pin("pin-spent")).toHaveTextContent("12,30");
    expect(pin("pin-count")).toHaveTextContent("1");
    expect(pin("pin-max")).toHaveTextContent("Fern Pharmacy");
    const list = screen.getByRole("list", { name: "Transactions of the day" });
    expect(within(list).getByText("Fern Pharmacy")).toBeInTheDocument();
    expect(within(list).getByText("+€4,00")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(/Friday 13 November/);
  });

  it("scrubbing a bar swaps the readout and updates the Spending / Transactions / Largest pins and the day list", () => {
    render(<SummaryScreen data={data()} />);
    expect(screen.getByText("Average")).toBeInTheDocument();
    const slider = screen.getByRole("slider");
    act(() => slider.focus());
    // Step left from 13/11 to 12/11.
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(screen.getByText("Day total")).toBeInTheDocument();
    expect(screen.getByText(/Thursday 12 November/, { selector: "div" })).toBeInTheDocument();
    expect(pin("pin-spent")).toHaveTextContent("12 Nov");
    expect(pin("pin-spent")).toHaveTextContent("25,50");
    expect(pin("pin-count")).toHaveTextContent("2");
    expect(pin("pin-max")).toHaveTextContent("Corner Basket");
    expect(within(screen.getByRole("list", { name: "Transactions of the day" })).getByText("Nimbus Cafe")).toBeInTheDocument();
    fireEvent.keyDown(slider, { key: "Escape" });
    expect(screen.getByText("Average")).toBeInTheDocument();
    expect(pin("pin-spent")).toHaveTextContent("12 Nov"); // the picked day stays, as in the artifact
  });

  it("‹ steps to the previous period and 'Current month' comes back", () => {
    render(<SummaryScreen data={data({ transactionRows: [tx("o1", "20/10/2026", "October thing", 10), tx("n1", "13/11/2026", "Nov", 3)] })} />);
    expect(screen.queryByRole("button", { name: "Current month" })).toBeNull();
    expect(screen.getByRole("button", { name: "Next period" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Previous period" }));
    expect(screen.getByText(/October 2026 · total/)).toBeInTheDocument();
    expect(pin("pin-spent")).toHaveTextContent("20 Oct");
    fireEvent.click(screen.getByRole("button", { name: "Current month" }));
    expect(screen.getByText(/November 2026 · total/)).toBeInTheDocument();
  });

  it("ticking an obligation opens a confirm step, calls acknowledgeDailyItem and shows the read-back message", async () => {
    acknowledgeDailyItem.mockResolvedValue({ ok: true, message: "Paid ✓" });
    render(<SummaryScreen data={data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Paid Power bill" }));
    const dialog = screen.getByRole("dialog", { name: "Paid" });
    expect(dialog).toHaveTextContent("Power bill · €80,00");
    expect(acknowledgeDailyItem).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, paid" }));
    expect(await screen.findByText("Paid ✓")).toBeInTheDocument();
    expect(acknowledgeDailyItem).toHaveBeenCalledWith("power", null);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByText("All payments are done!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Paid \(2\)/ })).toBeInTheDocument();
  });

  it("sends the amount actually paid when it was edited in the confirm sheet", async () => {
    acknowledgeDailyItem.mockResolvedValue({ ok: true, message: "Paid ✓" });
    render(<SummaryScreen data={data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Paid Power bill" }));
    const dialog = screen.getByRole("dialog", { name: "Paid" });
    const input = within(dialog).getByRole("textbox", { name: /Amount paid/ });
    expect(input).toHaveValue("80");
    fireEvent.change(input, { target: { value: "78,45" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, paid" }));
    await waitFor(() => expect(acknowledgeDailyItem).toHaveBeenCalledWith("power", 78.45));
  });

  it("rejects a non-positive edited amount without calling the action", async () => {
    render(<SummaryScreen data={data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Paid Power bill" }));
    const dialog = screen.getByRole("dialog", { name: "Paid" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Amount paid/ }), { target: { value: "0" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, paid" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Enter the amount you paid");
    expect(acknowledgeDailyItem).not.toHaveBeenCalled();
  });

  it("keeps the confirm sheet open with the server message when the tick fails", async () => {
    acknowledgeDailyItem.mockResolvedValue({ ok: false, message: "The update was not saved." });
    render(<SummaryScreen data={data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Received Car allowance" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, received" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("The update was not saved."));
    expect(screen.getByRole("dialog", { name: "Received" })).toBeInTheDocument();
  });

  it("keeps everything the old home screen showed", () => {
    render(<SummaryScreen data={data()} />);
    expect(screen.getByRole("heading", { name: /What I need to pay until 24 Nov/ })).toBeInTheDocument();
    expect(screen.getByText(/Unpaid obligations until the next payday: €80,00/)).toBeInTheDocument();
    expect(screen.getByText(/Budgeted for transport: €80,00/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Expected income" })).toBeInTheDocument();
    expect(screen.getByText(/Already received: €2.000,00/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Budget status" })).toBeInTheDocument();
    expect(screen.getByText("€1.630,00")).toBeInTheDocument();
    // The plan remainder is not shown as "what I can spend"; the Sheet's per-day figure is.
    expect(screen.queryByText("€1.440,00")).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Emergency fund progress" })).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByText("there is no savings account yet")).toBeInTheDocument();
    expect(screen.getByText(/last instalment 13\/12\/2026/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Paid \(1\)/ }));
    expect(screen.getByText(/planned €500,00/)).toBeInTheDocument();
    expect(screen.getByText(/Last entry in the register: 14\/11\/2026 06:47/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open documents folder/ })).toHaveAttribute("href", expect.stringContaining("drive.google.com"));
  });

  it("renders unknown values as — and never as 0", () => {
    render(
      <SummaryScreen
        data={data({
          picture: { ...picture, availableCash: null, dueRemaining: null, livingRemaining: null, dailyAllowance: null, obligationsToPayroll: null, level2: { ...picture.level2, percent: null, target: null } },
          transactionRows: [],
          accountRows: [],
          todayCells: { cycleStart: "", cycleEnd: "", lastUpdate: "", lastNote: "" },
          drive: { status: "no-access" },
        })}
      />,
    );
    expect(pin("pin-available")).toHaveTextContent("—");
    expect(pin("pin-available")).toHaveTextContent("After the cycle's obligations: unknown");
    expect(pin("pin-available")).toHaveTextContent("estimate");
    expect(pin("pin-perday")).toHaveTextContent("—");
    expect(pin("pin-spent")).toHaveTextContent("—");
    expect(pin("pin-max")).toHaveTextContent("—");
    expect(pin("pin-obligations")).toHaveTextContent("—");
    expect(pin("pin-level2")).toHaveTextContent("—");
    expect(pin("pin-statement")).toHaveTextContent("There is no access to the folder");
    for (const id of ["pin-available", "pin-perday", "pin-spent", "pin-obligations"]) {
      expect(pin(id)).not.toHaveTextContent(/0,00/);
    }
    expect(screen.getByText("Updated: —")).toBeInTheDocument();
  });

  it("the next-cycle row shows the projected lines and the same total as the obligations tab", () => {
    const next = {
      cycle: { id: "2026-12", label: "δεκέμβριος 2026", start: "2026-11-25", end: "2026-12-24", payday: "2026-11-25" },
      lines: [
        { key: "202612-mortgage", title: "Harbor mortgage", amount: 520.50, due: "2026-12-05", tier: "HARD", category: null, source: "projected" as const, scheduleId: null, budgetId: null, paid: false },
        { key: "hand-road", title: "Road tax", amount: 255, due: "2026-12-24", tier: "HARD", category: null, source: "registered" as const, scheduleId: "s-road", budgetId: "hand-road", paid: false },
        { key: "202612-ins", title: "Car cover — ασφάλιστρο", amount: null, due: "2026-12-05", tier: "HARD", category: null, source: "projected" as const, scheduleId: null, budgetId: null, paid: false },
        { key: "hand-paid", title: "Prepaid", amount: 10, due: "2026-11-28", tier: "BILLS", category: null, source: "registered" as const, scheduleId: null, budgetId: "hand-paid", paid: true },
      ],
    };
    render(<SummaryScreen data={data({ next })} />);
    const row = screen.getByRole("button", { name: /Obligations of the next cycle/ });
    expect(row).toHaveTextContent("775,50");
    expect(row).toHaveTextContent("+ 1 with an unknown amount");
    fireEvent.click(row);
    const dialog = screen.getByRole("dialog", { name: "Obligations of the next cycle" });
    expect(within(dialog).getByText("Harbor mortgage")).toBeVisible();
    expect(within(dialog).getAllByText("Projected from the current cycle")).toHaveLength(2);
    expect(within(dialog).getByText("Registered")).toBeVisible();
    expect(within(dialog).queryByText("Prepaid")).toBeNull();
  });
});
