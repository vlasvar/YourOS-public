import { act, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => {
  const failure = { ok: false as const, message: "Check the highlighted fields." };
  return {
    failure,
    saveTransaction: vi.fn(async (...args: unknown[]) => (args.length >= 0 ? failure : null) as unknown),
    saveBill: vi.fn(async (...args: unknown[]) => (args.length >= 0 ? failure : null) as unknown),
    saveInsurance: vi.fn(async (...args: unknown[]) => (args.length >= 0 ? failure : null) as unknown),
    saveGoal: vi.fn(async (...args: unknown[]) => (args.length >= 0 ? failure : null) as unknown),
    saveAccount: vi.fn(async (...args: unknown[]) => (args.length >= 0 ? failure : null) as unknown),
    saveObligation: vi.fn(async (...args: unknown[]) => (args.length >= 0 ? failure : null) as unknown),
    getQuickAddOptions: vi.fn(async () => ({ accounts: ["Κύριος", "Savings"], categories: ["Σούπερ μάρκετ"] })),
    getQuickAddRecords: vi.fn(async () => ({
      accounts: [{ recordId: "acc-1", name: "Κύριος", status: "Active", reportedBalance: 100, balanceAsOf: "2026-11-01", includeInLiquidity: true, notes: "σημ." }],
      obligations: [{ recordId: "obl-1", name: "Κάρτα", status: "Active", priority: "Medium", currentBalance: 300, knownPayment: 35, nextDueDate: "2026-12-01", strategy: null, lastVerified: null, notes: null }],
    })),
  };
});

vi.mock("@/app/actions/finance", () => ({
  saveTransaction: m.saveTransaction,
  saveBill: m.saveBill,
  saveInsurance: m.saveInsurance,
  saveGoal: m.saveGoal,
  saveAccount: m.saveAccount,
  saveObligation: m.saveObligation,
  getQuickAddOptions: m.getQuickAddOptions,
}));
vi.mock("@/components/quick-add/records", () => ({ getQuickAddRecords: m.getQuickAddRecords }));

import { athensToday } from "@/components/glass";

// userEvent typing through a whole form is slow when the suite runs in parallel.
configure({ asyncUtilTimeout: 4000 });
import { QuickAddButton, QuickAddProvider } from "@/components/quick-add/quick-add";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

function setup() {
  const user = userEvent.setup();
  render(
    <QuickAddProvider>
      <header>
        <QuickAddButton />
      </header>
    </QuickAddProvider>,
  );
  return user;
}

async function openTile(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(screen.getByRole("button", { name: "Quick add" }));
  const dialog = screen.getByRole("dialog", { name: "Quick add" });
  await user.click(within(dialog).getByRole("button", { name }));
  return screen.getByRole("dialog");
}

describe("Quick Add", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the + only inside the provider", () => {
    const { container } = render(<QuickAddButton />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens a labelled sheet with the six tiles and loads suggestions only then", async () => {
    const user = setup();
    expect(m.getQuickAddOptions).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Quick add" }));
    const dialog = screen.getByRole("dialog", { name: "Quick add" });
    const tiles = within(within(dialog).getByRole("list", { name: "Record type" })).getAllByRole("button");
    expect(tiles.map((t) => t.querySelector("span:nth-child(2)")?.textContent)).toEqual([
      "Transaction",
      "Bill",
      "Insurance",
      "Goal",
      "Bank account",
      "Debt",
    ]);
    await waitFor(() => expect(m.getQuickAddOptions).toHaveBeenCalledTimes(1));
  });

  it("closes with Escape and returns focus to the +", async () => {
    const user = setup();
    const trigger = screen.getByRole("button", { name: "Quick add" });
    await user.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await frame();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("transaction: big amount first, date defaults to today, validation blocks an empty save", async () => {
    const user = setup();
    const dialog = await openTile(user, /^Transaction/);
    expect(dialog).toHaveAccessibleName("New transaction");
    const inputs = dialog.querySelectorAll("form input:not([type=hidden]), form select, form textarea");
    expect(inputs[0]).toHaveAccessibleName("Amount (€)");
    expect(within(dialog).getByLabelText("Date")).toHaveValue(athensToday());
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    expect(m.saveTransaction).not.toHaveBeenCalled();
    expect(within(dialog).getByText("Enter the amount.")).toBeInTheDocument();
    expect(within(dialog).getByText("Fill in the description.")).toBeInTheDocument();
    expect(within(dialog).getByText("Choose an account.")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Amount (€)"), "-3");
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    expect(within(dialog).getByText("The amount must be greater than 0.")).toBeInTheDocument();
  });

  it("transaction: saves the old payload, closes, toasts the read-back and returns focus", async () => {
    m.saveTransaction.mockResolvedValueOnce({ ok: true, data: { Transaction: "Καφές", Amount: 3.5, Status: "Confirmed", __rowNumber: 573 } });
    const user = setup();
    const trigger = screen.getByRole("button", { name: "Quick add" });
    const dialog = await openTile(user, /^Transaction/);
    await waitFor(() => expect(within(dialog).getByRole("option", { name: "Κύριος" })).toBeInTheDocument());
    await user.type(within(dialog).getByLabelText("Amount (€)"), "3.5");
    await user.type(within(dialog).getByLabelText("Description"), "Καφές");
    await user.selectOptions(within(dialog).getByLabelText("Account"), "Κύριος");
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(m.saveTransaction).toHaveBeenCalledTimes(1));
    const sent = m.saveTransaction.mock.calls[0][1] as FormData;
    expect(Object.fromEntries(sent.entries())).toMatchObject({
      amount: "3.5", type: "Expense", name: "Καφές", effectiveDate: athensToday(), account: "Κύριος", status: "Confirmed", currency: "EUR",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("status")).toHaveTextContent("Saved · “Καφές” €3,50 · row 573 confirmed");
    await frame();
    expect(trigger).toHaveFocus();
  });

  it("transaction: a failure keeps the sheet open with the server message and the typed values", async () => {
    const user = setup();
    const dialog = await openTile(user, /^Transaction/);
    await waitFor(() => expect(within(dialog).getByRole("option", { name: "Κύριος" })).toBeInTheDocument());
    await user.type(within(dialog).getByLabelText("Amount (€)"), "12");
    await user.type(within(dialog).getByLabelText("Description"), "Ταξί");
    await user.selectOptions(within(dialog).getByLabelText("Account"), "Κύριος");
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(within(dialog).getByRole("alert")).toHaveTextContent("Check the marked fields."));
    expect(screen.getByRole("dialog", { name: "New transaction" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Description")).toHaveValue("Ταξί");
    expect(within(dialog).getByLabelText("Amount (€)")).toHaveValue(12);
    expect(screen.queryByText(/^Saved/)).toBeNull();
  });

  it("transaction: a transfer needs a different destination account", async () => {
    const user = setup();
    const dialog = await openTile(user, /^Transaction/);
    await waitFor(() => expect(within(dialog).getAllByRole("option", { name: "Κύριος" }).length).toBeGreaterThan(0));
    await user.selectOptions(within(dialog).getByLabelText("Type"), "Transfer");
    await user.type(within(dialog).getByLabelText("Amount (€)"), "50");
    await user.type(within(dialog).getByLabelText("Description"), "Transfer");
    await user.selectOptions(within(dialog).getByLabelText("Account"), "Κύριος");
    await user.selectOptions(within(dialog).getByLabelText("To account"), "Κύριος");
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    expect(within(dialog).getByText("The destination account must be a different one.")).toBeInTheDocument();
    expect(m.saveTransaction).not.toHaveBeenCalled();
  });

  it("bill: a recurring payment sends isRecurring and the frequency", async () => {
    m.saveBill.mockResolvedValueOnce({ ok: true, data: { Bill: "Electricity", Amount: 80, "Due Date": "2026-12-01" } });
    const user = setup();
    const dialog = await openTile(user, /^Bill/);
    await user.type(within(dialog).getByLabelText("Description"), "Electricity");
    await user.click(within(dialog).getByRole("switch", { name: "Recurring" }));
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    expect(within(dialog).getByText("Choose how often it repeats.")).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText("Frequency"), "Monthly");
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(m.saveBill).toHaveBeenCalledTimes(1));
    const sent = Object.fromEntries((m.saveBill.mock.calls[0][1] as FormData).entries());
    expect(sent).toMatchObject({ name: "Electricity", isRecurring: "true", frequency: "Monthly", status: "Upcoming", currency: "EUR", dueDate: athensToday() });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("“Electricity” €80,00 · due 01/12/2026 · confirmed in the sheet"));
  });

  it("bank account: updates an existing record, re-sending every value it does not change", async () => {
    m.saveAccount.mockResolvedValueOnce({ ok: true, data: { Account: "Κύριος", "Reported Balance": 250, "Balance As Of": athensToday(), "Source Row ID": 4 } });
    const user = setup();
    const dialog = await openTile(user, /^Bank account/);
    await waitFor(() => expect(m.getQuickAddRecords).toHaveBeenCalledTimes(1));
    await user.selectOptions(await within(dialog).findByLabelText("Account"), "acc-1");
    const balance = within(dialog).getByLabelText("Confirmed balance (€)");
    expect(within(dialog).getByLabelText("Balance as of")).toHaveValue(athensToday());
    await user.clear(balance);
    await user.type(balance, "250");
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(m.saveAccount).toHaveBeenCalledTimes(1));
    const sent = Object.fromEntries((m.saveAccount.mock.calls[0][1] as FormData).entries());
    expect(sent).toMatchObject({ recordId: "acc-1", name: "Κύριος", status: "Active", reportedBalance: "250", includeInLiquidity: "true", notes: "σημ.", balanceAsOf: athensToday() });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("“Κύριος” €250,00"));
  });

  it("obligation: picks a record and updates it through saveObligation", async () => {
    const user = setup();
    const dialog = await openTile(user, /^Debt/);
    await user.selectOptions(await within(dialog).findByLabelText("Debt"), "obl-1");
    expect(within(dialog).getByLabelText("Current balance (€)")).toHaveValue(300);
    await user.click(within(dialog).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(m.saveObligation).toHaveBeenCalledTimes(1));
    expect(Object.fromEntries((m.saveObligation.mock.calls[0][1] as FormData).entries())).toMatchObject({ recordId: "obl-1", knownPayment: "35", priority: "Medium" });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Not saved.");
  });

  it("suggestions arriving while the user types never move focus out of the field", async () => {
    let release: (value: { accounts: string[]; categories: string[] }) => void = () => {};
    m.getQuickAddOptions.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const user = setup();
    const dialog = await openTile(user, /^Bill/);
    const name = within(dialog).getByLabelText("Description");
    await user.click(name);
    await user.keyboard("El");
    await act(async () => release({ accounts: ["Κύριος"], categories: [] }));
    expect(name).toHaveFocus();
    await user.keyboard("ec");
    expect(name).toHaveValue("Elec");
  });

  it("‹ All types goes back to the tiles", async () => {
    const user = setup();
    const dialog = await openTile(user, /^Goal/);
    expect(dialog).toHaveAccessibleName("New goal");
    await user.click(within(dialog).getByRole("button", { name: /All types/ }));
    expect(screen.getByRole("dialog", { name: "Quick add" })).toBeInTheDocument();
  });
});
