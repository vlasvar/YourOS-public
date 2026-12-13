import { asNullableNumber, asNullableString, asString, sheetSerialToIsoDate, SheetContractError, type SheetCell } from "@/lib/finance/normalizers";
import type { AnnualPlanPoint, WorkbookCheck } from "@/lib/finance/types";

function rowByLabel(matrix: SheetCell[][], label: string): SheetCell[] {
  const row = matrix.find((candidate) => asString(candidate[0]) === label);
  if (!row) throw new SheetContractError(`Annual Plan is missing ${label}`);
  return row;
}

export function parseAnnualPlan(matrix: SheetCell[][]): AnnualPlanPoint[] {
  const headerIndex = matrix.findIndex((row) => asString(row[0]) === "Line Item");
  if (headerIndex < 0) throw new SheetContractError("Annual Plan is missing Line Item headers");
  const headers = matrix[headerIndex];
  const inflows = rowByLabel(matrix, "Total Known Inflows");
  const outflows = rowByLabel(matrix, "Total Known Outflows");
  const surplus = rowByLabel(matrix, "Base Surplus (includes groceries)");
  return headers.slice(1).flatMap((header, index) => {
    const month = typeof header === "number"
      ? sheetSerialToIsoDate(header).slice(0, 7)
      : asString(header);
    if (!month || month === "Annual Total") return [];
    return [{ month, income: asNullableNumber(inflows[index + 1]), commitments: asNullableNumber(outflows[index + 1]), baseSurplus: asNullableNumber(surplus[index + 1]) }];
  });
}

export function parseWorkbookChecks(matrix: SheetCell[][]): WorkbookCheck[] {
  const headerIndex = matrix.findIndex((row) => asString(row[0]) === "Check");
  if (headerIndex < 0) throw new SheetContractError("Checks is missing its header row");
  return matrix.slice(headerIndex + 1).flatMap((row) => {
    const name = asString(row[0]);
    const status = asString(row[5]);
    if (!name || !status || status === "OK") return [];
    return [{ name, actual: asNullableNumber(row[1]), expected: asNullableNumber(row[2]), status, notes: asNullableString(row[6]) }];
  });
}
