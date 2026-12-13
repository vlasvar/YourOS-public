import { describe, expect, it } from "vitest";

import { parseAnnualPlan, parseWorkbookChecks } from "@/lib/finance/matrix-parsers";

describe("matrix-shaped finance tabs", () => {
  it("extracts monthly totals from the Annual Plan without treating it as a row table", () => {
    const matrix = [
      ["Rolling plan"], [],
      ["Line Item", "Σεπ 2026", "Oct 2026", "Annual Total"],
      ["Total Known Inflows", 3115, 5815, 8930],
      ["Total Known Outflows", 3032, 3032, 6064],
      ["Base Surplus (includes groceries)", 83, 2783, 2866],
    ];
    expect(parseAnnualPlan(matrix)).toEqual([
      { month: "Σεπ 2026", income: 3115, commitments: 3032, baseSurplus: 83 },
      { month: "Oct 2026", income: 5815, commitments: 3032, baseSurplus: 2783 },
    ]);
  });

  it("converts numeric Sheet month headers instead of dropping the annual plan", () => {
    const matrix = [
      ["Line Item", 46266, 46296, "Annual Total"],
      ["Total Known Inflows", 3115, 3115, 6230],
      ["Total Known Outflows", 3031.54, 3031.54, 6063.08],
      ["Base Surplus (includes groceries)", 83.46, 83.46, 166.92],
    ];

    expect(parseAnnualPlan(matrix)).toEqual([
      {
        month: "2026-09",
        income: 3115,
        commitments: 3031.54,
        baseSurplus: 83.46,
      },
      {
        month: "2026-10",
        income: 3115,
        commitments: 3031.54,
        baseSurplus: 83.46,
      },
    ]);
  });

  it("returns only non-OK workbook checks", () => {
    const matrix = [
      ["Workbook Integrity Checks"], [],
      ["Check", "Actual", "Expected", "Difference", "Tolerance", "Status", "Notes"],
      ["Liquidity", 569.48, 569.48, 0, 0.01, "OK", "Tied out"],
      ["Pending pairs", 4, 0, 4, 0, "REVIEW", "Needs settlement review"],
    ];
    expect(parseWorkbookChecks(matrix)).toEqual([{ name: "Pending pairs", actual: 4, expected: 0, status: "REVIEW", notes: "Needs settlement review" }]);
  });
});
