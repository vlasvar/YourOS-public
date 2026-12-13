import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { syntheticOutlook } from "@/lib/finance/year-fixture.test-data";
import { YearView } from "./year-view";

vi.mock("./cashflow-chart", () => ({ BudgetCashflowChart: () => null }));

// Pinned BEFORE the maths moved to year-projection.ts: default-scenario totals.
describe("YearView default scenario", () => {
  it("shows the hand-computed totals", () => {
    const { container } = render(<YearView data={syntheticOutlook()} />);
    const text = (container.textContent ?? "").replace(/\s/g, " ");
    expect(text).toContain("25.440"); // spending margin
    expect(text).toContain("40.000"); // income incl. 3000 bonus + 1000 gift
    expect(text).toContain("14.560"); // fixed + bills + enfia + charges
    expect(text).toContain("17.640"); // after 650/month target
  });
});
