import type { SheetCell } from "@/lib/finance/normalizers";

export type WritableTableName =
  | "Accounts"
  | "Transactions"
  | "Bills"
  | "Obligations"
  | "Insurance Policies"
  | "Financial Goals"
  | "Bill Intake";

export type ReadableTableName =
  | WritableTableName
  | "Accounts"
  | "Categories"
  | "Obligations"
  | "Investments"
  | "Monthly Budget"
  | "Annual Plan"
  | "Checks"
  | "Properties & Leases";

export type SheetRecord = Record<string, SheetCell>;

export interface SheetsRepository {
  loadActiveSnapshot?(now?: Date): Promise<import("@/lib/finance/types").CommandCenterSnapshot>;
  readTable(table: ReadableTableName): Promise<SheetRecord[]>;
  readMatrix(table: ReadableTableName): Promise<SheetCell[][]>;
  findByRecordId(table: WritableTableName, recordId: string): Promise<SheetRecord | null>;
  appendInputRow(table: WritableTableName, fields: SheetRecord): Promise<SheetRecord>;
  updateInputFields(
    table: WritableTableName,
    recordId: string,
    fields: SheetRecord,
  ): Promise<SheetRecord>;
}
