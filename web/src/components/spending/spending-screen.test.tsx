import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildSpending, type SpendingParams } from "@/lib/spending-model";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }), usePathname: () => "/spending" }));
const saveTransaction = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/finance", () => ({ saveTransaction, saveBill: vi.fn(), saveInsurance: vi.fn(), saveGoal: vi.fn(), saveAccount: vi.fn(), saveObligation: vi.fn(), getQuickAddOptions: vi.fn(async () => ({ accounts: [], categories: [] })) }));

import { PAGE_SIZE, SpendingScreen } from "./spending-screen";

const TODAY = "2026-11-14";
const row = (id: string, date: string, desc: string, amount: number, category = "Groceries", type = "Expense", status = "Confirmed", account = "Checking Account", dest = "") =>
  [id, date, desc, type, status, amount, account, dest, category, "Alex"];

const baseRows = [
  row("t1", "10/11/2026", "Blue Door Bistro", 30, "Dining Out"),
  row("t2", "12/11/2026", "Corner Basket — 09:12", 20),
  row("t3", "12/11/2026", "Nimbus Cafe", 5.5, "Dining Out", "Expense", "Confirmed", "Harbor Card"),
  row("t4", "13/11/2026", "Fern Pharmacy", 12.3, "Health"),
  row("t5", "13/11/2026", "Synthetic Payroll — salary", 2000, "Salary", "Income"),
  row("t6", "13/11/2026", "Lantern Cinema", 14, "Leisure", "Expense", "Pending"),
  row("t7", "11/11/2026", "Move to savings", 100, "", "Transfer", "Confirmed", "Checking Account", "Savings Account"),
];

const data = (rows = baseRows) => buildSpending({ today: TODAY, transactionRows: rows, todayCells: { lastUpdate: "14/11/2026 06:47", lastNote: "" } });
const params = (p: Partial<SpendingParams> = {}): SpendingParams => ({ view: "month", metric: "amount", day: null, ...p });
const allList = () => screen.getByRole("region", { name: "All transactions" });
const dayCard = () => screen.getByRole("region", { name: "Transactions of the day" });
const pills = () => screen.getByRole("list", { name: "Selection details" });

describe("SpendingScreen", () => {
  beforeEach(() => {
    refresh.mockClear();
    saveTransaction.mockReset();
    window.history.replaceState(null, "", "/spending");
  });

  it("renders one h1 and the month readout", () => {
    render(<SpendingScreen data={data()} initial={params()} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Transactions");
    expect(screen.getByTestId("period-label")).toHaveTextContent("November 2026");
    expect(screen.getByText("Average")).toBeInTheDocument();
  });

  it("switches views, mirrors them in the URL and changes the period label", () => {
    render(<SpendingScreen data={data()} initial={params()} />);
    fireEvent.click(screen.getByRole("button", { name: "Week" }));
    expect(screen.getByTestId("period-label")).toHaveTextContent(/9 Nov – 15 Nov/);
    expect(window.location.search).toContain("view=week");
    fireEvent.click(screen.getByRole("button", { name: "Year" }));
    expect(screen.getByTestId("period-label")).toHaveTextContent("2026");
    expect(window.location.search).toContain("view=year");
    fireEvent.click(screen.getByRole("button", { name: "Purchases" }));
    expect(window.location.search).toContain("metric=count");
    expect(screen.getByText("purchases per day")).toBeInTheDocument();
  });

  it("opens on the day and view from the query params", () => {
    render(<SpendingScreen data={data()} initial={params({ view: "week", day: "2026-11-10" })} />);
    expect(screen.getByTestId("period-label")).toHaveTextContent(/9 Nov – 15 Nov/);
    expect(within(dayCard()).getByText("Blue Door Bistro")).toBeInTheDocument();
  });

  it("scrubbing updates the readout, pills and the day list", () => {
    render(<SpendingScreen data={data()} initial={params()} />);
    // Default selection: latest day with spending (13/11).
    expect(within(dayCard()).getByText("Fern Pharmacy")).toBeInTheDocument();
    const slider = screen.getByRole("slider");
    act(() => slider.focus());
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(screen.getByText("Day total")).toBeInTheDocument();
    expect(within(pills()).getByText("€25,50")).toBeInTheDocument();
    expect(within(pills()).getByText("2")).toBeInTheDocument();
    expect(within(pills()).getByText("€20,00")).toBeInTheDocument();
    expect(within(dayCard()).getByText("Nimbus Cafe")).toBeInTheDocument();
    expect(within(dayCard()).queryByText("Fern Pharmacy")).toBeNull();
    fireEvent.keyDown(slider, { key: "Escape" });
    expect(screen.getByText("Average")).toBeInTheDocument();
    expect(window.location.search).toContain("day=2026-11-12");
  });

  it("a category filters the day list and the full list; tapping again clears it", () => {
    render(<SpendingScreen data={data()} initial={params({ day: "2026-11-12" })} />);
    const food = screen.getByRole("button", { name: /^Food/ });
    fireEvent.click(food);
    expect(food).toHaveAttribute("aria-pressed", "true");
    expect(within(allList()).queryByText("Fern Pharmacy")).toBeNull();
    expect(within(allList()).getByText("Blue Door Bistro")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Health/ }));
    expect(within(dayCard()).getByText("No transactions on this day.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Health/ }));
    expect(within(allList()).getByText("Fern Pharmacy")).toBeInTheDocument();
    expect(within(allList()).getByText("Blue Door Bistro")).toBeInTheDocument();
  });

  it("lists every type with status chips, and searches / filters it", () => {
    render(<SpendingScreen data={data()} initial={params()} />);
    expect(within(allList()).getByText("Synthetic Payroll")).toBeInTheDocument();
    expect(within(allList()).getByText("+€2.000,00")).toBeInTheDocument();
    expect(within(allList()).getByText("Move to savings")).toBeInTheDocument();
    expect(within(allList()).getByText("Pending")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search transactions" }), { target: { value: "cafe" } });
    expect(within(allList()).getAllByRole("button")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search transactions" }), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Transaction type" }), { target: { value: "Transfer" } });
    expect(within(allList()).getAllByRole("button")).toHaveLength(1);
    fireEvent.change(screen.getByRole("combobox", { name: "Transaction type" }), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Account" }), { target: { value: "Harbor Card" } });
    expect(within(allList()).getByText("Nimbus Cafe")).toBeInTheDocument();
    expect(within(allList()).getAllByRole("button")).toHaveLength(1);
  });

  it("paginates at 100 rows with More", () => {
    const many = Array.from({ length: 130 }, (_, i) =>
      row(`m${i}`, `${String((i % 28) + 1).padStart(2, "0")}/10/2026`, `Shop ${i}`, 1 + i),
    );
    render(<SpendingScreen data={data(many)} initial={params()} />);
    expect(within(allList()).getAllByRole("button", { name: /Edit/ })).toHaveLength(PAGE_SIZE);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(within(allList()).getAllByRole("button", { name: /Edit/ })).toHaveLength(130);
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("a row opens the edit sheet with its values and shows the read-back on success", async () => {
    saveTransaction.mockResolvedValue({ ok: true, data: { Transaction: "Fern Pharmacy", Amount: 15, Status: "Confirmed", Account: "Checking Account", Category: "Health" } });
    render(<SpendingScreen data={data()} initial={params()} />);
    fireEvent.click(within(dayCard()).getByRole("button", { name: /Fern Pharmacy/ }));
    const dialog = screen.getByRole("dialog", { name: "Fern Pharmacy" });
    expect(within(dialog).getByLabelText("Amount (€)")).toHaveValue(12.3);
    expect(within(dialog).getByLabelText("Account")).toHaveValue("Checking Account");
    expect(within(dialog).getByLabelText("Category")).toHaveValue("Health");
    expect(within(dialog).getByLabelText("Status")).toHaveValue("Confirmed");
    const form = dialog.querySelector("form")!;
    expect((form.querySelector('input[name="recordId"]') as HTMLInputElement).value).toBe("t4");
    expect((form.querySelector('input[name="effectiveDate"]') as HTMLInputElement).value).toBe("2026-11-13");
    fireEvent.change(within(dialog).getByLabelText("Amount (€)"), { target: { value: "15" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(within(dialog).getByRole("status")).toHaveTextContent("Saved and verified"));
    expect(saveTransaction).toHaveBeenCalledTimes(1);
    const sent = saveTransaction.mock.calls[0][1] as FormData;
    expect(sent.get("amount")).toBe("15");
    expect(sent.get("recordId")).toBe("t4");
    // saveTransaction revalidates /spending itself: no client refresh.
    expect(refresh).not.toHaveBeenCalled();
  });

  it("keeps the sheet open with the server message and typed values on failure", async () => {
    saveTransaction.mockResolvedValue({ ok: false, message: "Unknown source account." });
    render(<SpendingScreen data={data()} initial={params()} />);
    fireEvent.click(within(dayCard()).getByRole("button", { name: /Fern Pharmacy/ }));
    const dialog = screen.getByRole("dialog", { name: "Fern Pharmacy" });
    fireEvent.change(within(dialog).getByLabelText("Account"), { target: { value: "Nowhere Bank" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent("Unknown source account."));
    expect(screen.getByRole("dialog", { name: "Fern Pharmacy" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Account")).toHaveValue("Nowhere Bank");
  });

  it("shows the empty state and the error state", () => {
    const { unmount } = render(<SpendingScreen data={data([])} initial={params()} />);
    expect(screen.getByText("No transactions")).toBeInTheDocument();
    unmount();
    render(<SpendingScreen data={{ status: "error", today: TODAY, source: "Transactions" }} initial={params()} />);
    expect(screen.getByRole("alert")).toHaveTextContent("“Transactions”");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refresh).toHaveBeenCalled();
  });
});
