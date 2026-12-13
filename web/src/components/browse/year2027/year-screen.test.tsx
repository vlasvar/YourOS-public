import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { YearView } from "@/components/budget/year-view";
import { syntheticOutlook } from "@/lib/finance/year-fixture.test-data";
import type { AnnualOutlook } from "@/lib/finance/year-outlook";

import { YearScreen } from "./year-screen";

vi.mock("@/components/budget/cashflow-chart", () => ({ BudgetCashflowChart: () => null }));
vi.mock("next/image", () => ({ default: (props: { alt: string }) => <span role="img" aria-label={props.alt} /> }));

afterEach(cleanup);

/** "25.440 €" / "€25.440,00" / "-€80,00" / "−€80,00" → number. */
const euro = (text: string | null | undefined): number => {
  const cleaned = (text ?? "").replace(/[^\d,.\-−]/g, "").replace("−", "-").replace(/\./g, "").replace(",", ".");
  const n = Number(cleaned);
  if (!cleaned || !Number.isFinite(n)) throw new Error(`not an amount: ${text}`);
  return n;
};

type Totals = { income: number; fixed: number; spending: number; leftover: number | null; periods: number[] };

/** Totals as the OLD /budget YearView shows them. */
function oldTotals(container: HTMLElement): Totals {
  const after = (label: string) => euro(screen.getByText(label, { exact: true }).nextElementSibling?.textContent);
  const leftoverP = [...container.querySelectorAll("p")].find((p) => p.textContent?.includes("theoretical annual margin"));
  return {
    income: after("Total income"),
    fixed: after("Obligations, bills and taxes"),
    spending: after("Indicative personal margin · 2027"),
    leftover: leftoverP ? euro(leftoverP.querySelector("strong")?.textContent) : null,
    periods: [...container.querySelectorAll("details > summary .font-mono")].map((el) => euro(el.textContent)),
  };
}

const rowAmount = (list: HTMLElement, title: string) => {
  const li = within(list).getByText(title, { exact: true }).closest("li") as HTMLElement;
  const spans = li.querySelectorAll("span");
  return spans[spans.length - 1].textContent;
};

/** Totals as the NEW /browse/2027 screen shows them. */
function newTotals(): Totals {
  const totals = screen.getByRole("list", { name: "Totals 2027" });
  const leftover = rowAmount(totals, "After the personal target");
  const periods = screen.getByRole("list", { name: "The 12 cycles · margin" });
  return {
    income: euro(document.querySelector("#pin-income [class*=pinVal]")?.textContent),
    fixed: euro(document.querySelector("#pin-fixed [class*=pinVal]")?.textContent),
    spending: euro(rowAmount(totals, "Indicative personal margin")),
    leftover: leftover === "—" ? null : euro(leftover),
    periods: within(periods)
      .getAllByRole("button")
      .map((b) => {
        const spans = b.querySelectorAll(":scope > span");
        return euro(spans[spans.length - 2].textContent);
      }),
  };
}

type Change = { label: string; value?: string; toggle?: boolean };

/** Apply the same what-if changes through each screen's own controls. */
function apply(changes: Change[]) {
  for (const c of changes) {
    const control = screen.getByLabelText(c.label) as HTMLInputElement;
    if (c.toggle) fireEvent.click(control);
    else fireEvent.change(control, { target: { value: c.value } });
  }
}

const SCENARIOS: { name: string; changes: Change[] }[] = [
  { name: "default", changes: [] },
  { name: "bonus off", changes: [{ label: "Count the bonus in the annual scenario", toggle: true }] },
  {
    name: "everything changed",
    changes: [
      { label: "Electricity · €/month", value: "95" },
      { label: "Mobile · €/month", value: "41" },
      { label: "Landline · €/month", value: "12" },
      { label: "Water · €/quarter", value: "130" },
      { label: "Yearly property tax · €", value: "730" },
      { label: "Number of instalments", value: "12" },
      { label: "First cycle month", value: "4" },
      { label: "Goal personal spending · €/month", value: "480" },
      { label: /Possible extra tax instalment/ as unknown as string, toggle: true },
      { label: "Bonus June 2027 · planning amount €", value: "2200" },
    ],
  },
  { name: "no target, negative months", changes: [{ label: "Electricity · €/month", value: "2500" }, { label: "Goal personal spending · €/month", value: "" }] },
];

function withActual(): AnnualOutlook {
  const d = syntheticOutlook();
  d.incomeEvents = d.periods.flatMap((p) => p.incomeEvents);
  d.periods[0].actual = { income: 3100, expenses: 2950.5, delta: 149.5 };
  return d;
}

describe("parity with the old /budget YearView", () => {
  it.each(SCENARIOS)("$name: identical totals and per-period room", ({ changes }) => {
    const data = withActual();
    const old = render(<YearView data={data} />);
    apply(changes);
    const before = oldTotals(old.container);
    cleanup();

    render(<YearScreen data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "Scenarios" }));
    apply(changes);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const after = newTotals();

    expect(after).toEqual(before);
    expect(before.periods).toHaveLength(12);
  });

  it("pins the default totals", () => {
    render(<YearScreen data={syntheticOutlook()} />);
    expect(newTotals()).toMatchObject({ income: 40000, fixed: 14560, spending: 25440, leftover: 17640 });
  });
});

describe("YearScreen", () => {
  it("has one h1 and the three pinned cards", () => {
    render(<YearScreen data={syntheticOutlook()} />);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["2027"]);
    expect(document.getElementById("pin-income")).toHaveTextContent("Annual income");
    expect(document.getElementById("pin-fixed")).toHaveTextContent("Fixed");
    expect(document.getElementById("pin-room")).toHaveTextContent("Living margin/month");
    expect(document.getElementById("pin-room")).toHaveTextContent("2.120,00");
  });

  it("scrubbing (keyboard and pointer) updates the readout pills", () => {
    render(<YearScreen data={withActual()} />);
    const pills = () => screen.getByRole("list", { name: /^(Cycle details|Year details)/ });
    expect(pills()).toHaveAccessibleName("Year details 2027");
    expect(pills()).toHaveTextContent("40.000,00");

    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "End" });
    expect(pills()).toHaveAccessibleName("Cycle details December");
    expect(within(pills()).getByText("Margin").nextElementSibling).toHaveTextContent("2.890,00");
    expect(within(pills()).getByText("Income").nextElementSibling).toHaveTextContent("4.000,00");
    expect(within(pills()).getByText("Obligations").nextElementSibling).toHaveTextContent("1.110,00");

    // Pointer: a 1200px-wide plot; the first band sits near the left edge.
    slider.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1200, height: 250, right: 1200, bottom: 250, x: 0, y: 0, toJSON: () => ({}) });
    fireEvent.pointerDown(slider, { clientX: 60, pointerId: 1, pointerType: "touch" });
    expect(pills()).toHaveAccessibleName("Cycle details January");
    expect(pills()).toHaveTextContent("Income · actual");
    expect(pills()).toHaveTextContent("149,50");
    expect(screen.getByText("Margin of the cycle")).toBeInTheDocument();
  });

  it("changing the scenario recalculates the pins", () => {
    render(<YearScreen data={syntheticOutlook()} />);
    const income = () => document.querySelector("#pin-income [class*=pinVal]")?.textContent;
    expect(income()).toContain("40.000,00");
    fireEvent.click(screen.getByRole("button", { name: "Scenarios" }));
    const dialog = screen.getByRole("dialog", { name: "Scenarios" });
    fireEvent.click(within(dialog).getByRole("switch", { name: "Count the bonus in the annual scenario" }));
    expect(within(dialog).getByText("Total income").nextElementSibling).toHaveTextContent("37.000,00");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(income()).toContain("37.000,00");
    // Reset brings the defaults back.
    fireEvent.click(screen.getByRole("button", { name: "Scenarios" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(income()).toContain("40.000,00");
  });

  it("draws negative room below zero instead of clamping", () => {
    const { container } = render(<YearScreen data={syntheticOutlook()} />);
    expect(container.querySelectorAll("rect[data-negative]")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Scenarios" }));
    fireEvent.change(screen.getByLabelText("Electricity · €/month"), { target: { value: "2500" } });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(container.querySelectorAll("rect[data-negative]").length).toBeGreaterThan(0);
    expect(screen.getByText(/cycles have a negative margin/)).toBeInTheDocument();
  });

  it("a period row opens its detail sheet with income events, charges and actuals", () => {
    render(<YearScreen data={withActual()} />);
    const periods = screen.getByRole("list", { name: "The 12 cycles · margin" });
    fireEvent.click(within(periods).getAllByRole("button")[3]);
    const dialog = screen.getByRole("dialog", { name: "April 2027" });
    expect(dialog).toHaveTextContent("Test annual charge");
    expect(dialog).toHaveTextContent("Property tax · instalment (scenario)");
    expect(dialog).toHaveTextContent("Difference · Actual");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    fireEvent.click(within(periods).getAllByRole("button")[0]);
    expect(screen.getByRole("dialog", { name: "January 2027" })).toHaveTextContent("149,50");
  });

  it("the income pin opens where the money comes from", () => {
    const data = syntheticOutlook();
    data.incomeEvents = data.periods.flatMap((p) => p.incomeEvents);
    render(<YearScreen data={data} />);
    fireEvent.click(document.getElementById("pin-income") as HTMLElement);
    const dialog = screen.getByRole("dialog", { name: "Where the money comes from" });
    expect(dialog).toHaveTextContent("Salary · 12×");
    expect(dialog).toHaveTextContent("Test bonus");
    expect(dialog).toHaveTextContent("Bonus by assumption");
    expect(dialog).toHaveTextContent("does not constitute guaranteed income.");
  });

  it("keeps notes and unpriced items in the footnote", () => {
    const data = syntheticOutlook();
    data.notes = ["Note δοκιμής"];
    data.unpriced = ["Unknown ασφάλιστρο"];
    render(<YearScreen data={data} />);
    const foot = screen.getByRole("region", { name: "Assumptions and exclusions" });
    expect(foot).toHaveTextContent("Note δοκιμής");
    expect(foot).toHaveTextContent("Unknown ασφάλιστρο");
    expect(foot).toHaveTextContent("They are not treated as zero.");
  });
});
