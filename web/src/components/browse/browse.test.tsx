import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  refresh: vi.fn(),
  saveGoal: vi.fn(),
  saveInsurance: vi.fn(),
  fail: { ok: false as const, message: "Check the highlighted fields." },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }), usePathname: () => "/browse" }));
vi.mock("@/app/actions/finance", () => ({
  saveGoal: m.saveGoal,
  saveInsurance: m.saveInsurance,
  saveAccount: vi.fn(async () => m.fail),
  saveObligation: vi.fn(async () => m.fail),
  saveBill: vi.fn(async () => m.fail),
  saveTransaction: vi.fn(async () => m.fail),
}));
vi.mock("@/app/actions/calendar", () => ({ addPayableToCalendarAction: vi.fn() }));

import { demoFinanceTables } from "@/lib/finance/fixtures";
import { debtModel, goalRows, insuranceModel } from "@/lib/browse-model";
import { demoProperties } from "@/lib/properties-fixtures";
import { propertiesModel } from "@/lib/properties-model";

import { BrowseIndex } from "./browse-index";
import { CategoryPage } from "./category-page";
import { DebtScreen } from "./debt-screen";
import { GoalsScreen } from "./goals-screen";
import { InsuranceScreen } from "./insurance-screen";
import { LeasesScreen } from "./leases-screen";

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

describe("CategoryPage template", () => {
  const props = {
    title: "Δοκιμή",
    color: "cash" as const,
    icon: null,
    listLabel: "Εγγραφές",
    groups: [{ key: "g", records: [{ id: "r1", title: "Πρώτη", amount: 12, fields: [{ label: "Πεδίο", value: "value" }, { label: "Κενό", value: null }], edit: { kind: "goal" as const, values: { recordId: "r1", name: "Πρώτη" } } }] }],
  };

  it("has one h1, opens a detail sheet with all fields, switches the same sheet to the edit form, and returns focus on Esc", async () => {
    render(<CategoryPage {...props} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const row = screen.getByRole("button", { name: /Πρώτη/ });
    await userEvent.click(row);
    const dialog = screen.getByRole("dialog", { name: "Πρώτη" });
    expect(within(dialog).getByText("value")).toBeInTheDocument();
    expect(within(dialog).getByText("—")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Edit" }));
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    const edit = screen.getByRole("dialog", { name: "Edit · Πρώτη" });
    const form = edit.querySelector("form")!;
    expect((form.querySelector('input[name="recordId"]') as HTMLInputElement).value).toBe("r1");
    expect((form.querySelector('input[name="name"]') as HTMLInputElement).value).toBe("Πρώτη");
    expect(within(edit).getByLabelText("Target amount (€)")).toBeInTheDocument();
    await userEvent.click(within(edit).getByRole("button", { name: /Details/ }));
    expect(screen.getByRole("dialog", { name: "Πρώτη" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await frame();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(row).toHaveFocus();
  });

  it("saves through the goal action, shows the read-back and never refreshes from the client", async () => {
    m.saveGoal.mockResolvedValue({ ok: true, data: { Goal: "Πρώτη", "Target Amount": 500, Status: "Active", __rowNumber: 12 } });
    render(<CategoryPage {...props} />);
    await userEvent.click(screen.getByRole("button", { name: /Πρώτη/ }));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const edit = screen.getByRole("dialog", { name: "Edit · Πρώτη" });
    await userEvent.type(within(edit).getByLabelText("Target amount (€)"), "500");
    await userEvent.selectOptions(within(edit).getByLabelText("Status"), "Active");
    await userEvent.click(within(edit).getByRole("button", { name: "Save with verification" }));
    await waitFor(() => expect(within(edit).getByRole("status")).toHaveTextContent("Saved and verified"));
    expect(within(edit).getByRole("status")).toHaveTextContent("12");
    const sent = m.saveGoal.mock.calls[0][1] as FormData;
    expect(sent.get("recordId")).toBe("r1");
    expect(sent.get("targetAmount")).toBe("500");
    expect(m.refresh).not.toHaveBeenCalled();
  });

  it("shows the empty and error states instead of the list", () => {
    const { rerender } = render(<CategoryPage {...props} groups={[]} empty={{ title: "Τίποτα" }} />);
    expect(screen.getByText("Τίποτα")).toBeInTheDocument();
    rerender(<CategoryPage {...props} error={{ source: "Goals" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Goals");
  });
});

describe("category screens", () => {
  it("insurance: record sheet hands the policy to the edit form and flags a renewal within 30 days", async () => {
    const policies = demoFinanceTables().insurancePolicies.map((p) => ({ ...p, renewalDate: "2026-12-01" }));
    render(<InsuranceScreen model={insuranceModel(policies, "2026-11-14")} />);
    expect(screen.getAllByText("Renews in 17 d").length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: /Home protection/ }));
    expect(screen.getByRole("button", { name: /to the calendar/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    const form = screen.getByRole("dialog").querySelector("form")!;
    expect((form.querySelector('input[name="recordId"]') as HTMLInputElement).value).toBe("demo-home-policy");
    expect(screen.getByLabelText("Insurer")).toHaveValue("Demo Insurer");
  });

  it("goals: shows level 2 from DailyPicture and edits through the goal form", async () => {
    const level2 = { monthlyEssentials: 800, target: 2400, saved: 600, savingsAccountFound: true, remaining: 1800, percent: 25, nextDebt: { name: "Harbor card", ends: "2027-01-10", monthly: 35 } };
    render(<GoalsScreen goals={goalRows(demoFinanceTables().goals)} level2={level2} />);
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByText("Harbor card")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Emergency reserve/ }));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog").querySelector('input[name="recordId"]')).toHaveValue("demo-emergency-reserve");
  });

  it("leases: grouped by owner, unknown status is a calm chip, no legacy chip, link to the lease", async () => {
    render(<LeasesScreen model={propertiesModel(demoProperties("2026-11-14"), "2026-11-14")} />);
    expect(screen.queryByText(/παλιά πηγή/)).toBeNull();
    expect(screen.getAllByText("Not recorded").length).toBeGreaterThan(0);
    expect(screen.getByText(/income of Demo Σύζυγος/)).toBeInTheDocument();
    expect(screen.getByText("Next lease end")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Demo διαμέρισμα Α/ }));
    expect(screen.getByRole("link", { name: "Open document" })).toHaveAttribute("href", "https://example.com/demo-lease-a.pdf");
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  it("insurance: the policy number is the first field and shows in the row", async () => {
    const policies = demoFinanceTables().insurancePolicies.map((p) => ({ ...p, policyReference: "TST-0042" }));
    render(<InsuranceScreen model={insuranceModel(policies, "2026-11-14")} />);
    expect(screen.getAllByText(/Policy no\. TST-0042/).length).toBeGreaterThan(0);
    await userEvent.click(screen.getAllByRole("button", { name: /Policy no\./ })[0]);
    const labels = [...screen.getByRole("dialog").querySelectorAll("dt")].map((n) => n.textContent);
    expect(labels[0]).toBe("Policy number");
  });

  it("debt: the preserves the card label from the Sheet", () => {
    render(
      <DebtScreen
        model={debtModel([{ id: "x", name: "Reward World Mastercard *0001 (Closing)", currentBalance: 1340.64, monthlyPayment: 50 }])}
      />,
    );
    expect(screen.getByRole("button", { name: /Reward World Mastercard \*0001/ })).toBeInTheDocument();
  });

  it("index: eight category links with live summaries, footer line and Drive link", () => {
    const summaries = Object.fromEntries(
      ["accounts", "debt", "insurance", "goals", "investments", "nutrition", "leases", "documents"].map((id) => [id, { lead: `lead-${id}`, value: id === "debt" ? "12.340 €" : "—" }]),
    ) as never;
    render(<BrowseIndex summaries={summaries} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/browse/"))).toHaveLength(8);
    expect(screen.getByRole("link", { name: /Loans & cards/ })).toHaveTextContent("12.340 €");
    expect(screen.getByText("Contracts, admin: when a source is connected")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open documents folder/ })).toBeInTheDocument();
  });
});
