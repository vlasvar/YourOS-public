import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/browse/investments" }));
vi.mock("@/app/actions/finance", () => ({
  saveGoal: vi.fn(), saveInsurance: vi.fn(), saveAccount: vi.fn(), saveObligation: vi.fn(), saveBill: vi.fn(), saveTransaction: vi.fn(), markBillPaid: vi.fn(), getQuickAddOptions: vi.fn(),
}));
vi.mock("@/app/actions/calendar", () => ({ addPayableToCalendarAction: vi.fn() }));

import type { PortfolioLogRow, PortfolioPosition } from "@/lib/investments-model";

import { InvestmentsScreen } from "./investments-screen";

const TODAY = "2026-11-15";
const positions: PortfolioPosition[] = [
  { ticker: "TST-A", name: "Test Alpha", type: "ETF", platform: "Test Platform", currency: "EUR", quantity: 2, avgCost: 50, costBasisEur: 100, opened: "2026-10-01", status: "Open", lastUpdated: null, notes: "σημείωση" },
  { ticker: "TST-B", name: "Test Beta", type: "Μετοχή", platform: "Test Platform", currency: "EUR", quantity: 1, avgCost: 80, costBasisEur: 80, opened: "2026-10-01", status: "Open", lastUpdated: null, notes: null },
];
const row = (date: string, ticker: string, valueEur: number | null, cost: number): PortfolioLogRow => ({
  date, ticker, quantity: 1, price: valueEur, currency: "EUR", fxToEur: 1, valueEur, costBasisEur: cost, source: null, note: null,
});
const log = [
  row("2026-11-12", "TST-A", 100, 100), row("2026-11-12", "TST-B", 100, 80),
  row("2026-11-13", "TST-A", 110, 100), row("2026-11-13", "TST-B", 90, 80),
  row("2026-11-14", "TST-A", 130, 100), row("2026-11-14", "TST-B", 70, 80),
  row("2026-11-15", "TST-A", 140, 100), row("2026-11-15", "TST-B", null, 80), // incomplete today
];
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

describe("InvestmentsScreen", () => {
  it("one h1, pins from the latest complete day with its date, signed gain", () => {
    render(<InvestmentsScreen positions={positions} log={log} today={TODAY} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Investments");
    expect(screen.getByRole("link", { name: /Browse/ })).toHaveAttribute("href", "/browse");
    const value = screen.getByRole("region", { name: "Portfolio value" });
    expect(value).toHaveTextContent(/€200,00/);
    expect(value).toHaveTextContent("14 Nov");
    expect(value).toHaveTextContent("is incomplete");
    expect(screen.getByRole("region", { name: "Cost basis" })).toHaveTextContent(/€180,00/);
    const gain = screen.getByRole("region", { name: "Gain / Loss" });
    expect(gain).toHaveTextContent(/\+€20,00/);
    expect(gain).toHaveTextContent("▲");
    expect(gain.querySelector('[data-direction="up"]')).not.toBeNull();
  });

  it("shows a loss with a minus sign and a down marker, not colour alone", () => {
    render(<InvestmentsScreen positions={positions} log={[row("2026-11-14", "TST-A", 60, 100), row("2026-11-14", "TST-B", 60, 80)]} today={TODAY} />);
    const gain = screen.getByRole("region", { name: "Gain / Loss" });
    expect(gain).toHaveTextContent(/−€60,00/);
    expect(gain).toHaveTextContent("▼");
    expect(gain.querySelector('[data-direction="down"]')).not.toBeNull();
  });

  it("scrubbing (keyboard) updates the readout and the Value / Cost / Gain pills; incomplete day is skipped", async () => {
    const user = userEvent.setup();
    render(<InvestmentsScreen positions={positions} log={log} today={TODAY} />);
    const pills = screen.getByRole("list", { name: "Selection details" });
    expect(pills).toHaveTextContent(/€200,00/);
    const slider = screen.getByRole("slider");
    slider.focus();
    await user.keyboard("{ArrowLeft}");
    expect(pills).toHaveTextContent(/€200,00/); // 13 Nov: 110 + 90
    expect(within(pills).getByText(/€180,00/)).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(slider.getAttribute("aria-valuetext")).toMatch(/12/);
    expect(within(pills).getByText(/\+€20,00/)).toBeInTheDocument();
    expect(screen.getByTestId("invest-gap-note")).toHaveTextContent("1 day");
  });

  it("lists positions with ticker glyph, platform · type and a gain with sign", () => {
    render(<InvestmentsScreen positions={positions} log={log} today={TODAY} />);
    const row = screen.getByRole("button", { name: /TST-A/ });
    expect(row).toHaveTextContent("Test Platform · ETF");
    expect(row).toHaveTextContent(/\+€40,00/);
    const b = screen.getByRole("button", { name: /TST-B/ });
    expect(b).toHaveTextContent("—"); // latest value unknown, not 0
  });

  it("opens a detail sheet with the fields and the last log rows; Esc returns focus", async () => {
    render(<InvestmentsScreen positions={positions} log={log} today={TODAY} />);
    const trigger = screen.getByRole("button", { name: /TST-A/ });
    await userEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "TST-A" });
    expect(within(dialog).getByText("σημείωση")).toBeInTheDocument();
    expect(within(dialog).getByText("Average cost")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("row")).toHaveLength(1 + 4);
    expect(within(dialog).queryByRole("button", { name: "Edit" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await frame();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("empty tabs: a calm empty state, dashes in the pins, no chart", () => {
    render(<InvestmentsScreen positions={[]} log={[]} today={TODAY} />);
    expect(screen.getByText("No positions have been entered yet")).toBeInTheDocument();
    expect(screen.getByText(/Portfolio_Log/)).toBeInTheDocument();
    for (const name of ["Portfolio value", "Cost basis", "Gain / Loss"]) {
      expect(screen.getByRole("region", { name })).toHaveTextContent("—");
    }
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(/This is not investment advice/)).toBeInTheDocument();
  });

  it("error state names the tab that failed", () => {
    render(<InvestmentsScreen positions={[]} log={[]} today={TODAY} error="Portfolio_Log" />);
    expect(screen.getByRole("alert")).toHaveTextContent("“Portfolio_Log”");
    expect(screen.queryByText("No positions have been entered yet")).toBeNull();
  });

  it("stale log gets the estimate and stale chips", () => {
    render(<InvestmentsScreen positions={positions} log={log} today="2026-11-25" />);
    expect(screen.getAllByText("estimate").length).toBeGreaterThan(0);
    expect(screen.getAllByText("stale").length).toBeGreaterThan(0);
  });
});
