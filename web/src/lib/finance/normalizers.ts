export type SheetCell = string | number | boolean | null | undefined;
export type NormalizedRow = Record<string, string | number | boolean | null> & {
  __rowNumber: number;
};

export class SheetContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SheetContractError";
  }
}

const sheetEpoch = Date.UTC(1899, 11, 30);
const millisecondsPerDay = 86_400_000;

export function sheetSerialToIsoDate(value: number): string {
  if (!Number.isFinite(value)) {
    throw new SheetContractError("Sheet date must be a finite serial number");
  }

  return new Date(sheetEpoch + Math.floor(value) * millisecondsPerDay)
    .toISOString()
    .slice(0, 10);
}

function normalizeCell(value: SheetCell): string | number | boolean | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return value;
}

export function normalizeTable(
  headers: string[],
  rows: SheetCell[][],
  requiredHeaders: string[],
): NormalizedRow[] {
  const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
  if (missingHeaders.length > 0) {
    throw new SheetContractError(`Missing required headers: ${missingHeaders.join(", ")}`);
  }

  return rows.map((row, rowIndex) => {
    const normalized = Object.fromEntries(
      headers.map((header, columnIndex) => [header, normalizeCell(row[columnIndex])]),
    ) as NormalizedRow;
    normalized.__rowNumber = rowIndex + 2;
    return normalized;
  });
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

export function asNullableString(value: unknown): string | null {
  const normalized = asString(value);
  return normalized || null;
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function asNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function asBoolean(value: unknown): boolean {
  return value === true || value === "TRUE" || value === "true";
}

export function asIsoDate(value: unknown): string | null {
  if (typeof value === "number") return sheetSerialToIsoDate(value);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return null;
}
