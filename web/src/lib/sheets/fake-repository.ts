import { randomUUID } from "node:crypto";

import type {
  ReadableTableName,
  SheetRecord,
  SheetsRepository,
  WritableTableName,
} from "@/lib/sheets/contracts";

type Seed = Partial<Record<ReadableTableName, SheetRecord[]>>;
type Matrices = Partial<Record<ReadableTableName, import("@/lib/finance/normalizers").SheetCell[][]>>;

export class FakeSheetsRepository implements SheetsRepository {
  private readonly tables = new Map<ReadableTableName, SheetRecord[]>();
  private readonly corruptAfterWrite: boolean;
  private readonly matrices: Matrices;

  constructor(seed: Seed = {}, options: { corruptAfterWrite?: boolean; matrices?: Matrices } = {}) {
    for (const [table, records] of Object.entries(seed)) {
      this.tables.set(table as ReadableTableName, structuredClone(records ?? []));
    }
    this.corruptAfterWrite = options.corruptAfterWrite ?? false;
    this.matrices = structuredClone(options.matrices ?? {});
  }

  async readTable(table: ReadableTableName): Promise<SheetRecord[]> {
    return structuredClone(this.tables.get(table) ?? []);
  }

  async readMatrix(table: ReadableTableName) {
    const explicit = this.matrices[table];
    if (explicit) return structuredClone(explicit);
    const records = await this.readTable(table);
    if (!records.length) return [];
    const headers = Object.keys(records[0]).filter((key) => key !== "__rowNumber");
    return [headers, ...records.map((record) => headers.map((header) => record[header]))];
  }

  async findByRecordId(table: WritableTableName, recordId: string): Promise<SheetRecord | null> {
    const identityHeader = table === "Bill Intake" ? "Candidate ID" : "Record ID";
    const record = (this.tables.get(table) ?? []).find((row) => row[identityHeader] === recordId);
    return record ? structuredClone(record) : null;
  }

  async appendInputRow(table: WritableTableName, fields: SheetRecord): Promise<SheetRecord> {
    const records = this.tables.get(table) ?? [];
    const record: SheetRecord = table === "Bill Intake"
      ? { "Candidate ID": String(fields["Candidate ID"] ?? randomUUID()), ...fields }
      : {
          "Record ID": String(fields["Record ID"] ?? randomUUID()),
          "Source Row ID": fields["Source Row ID"] ?? records.length + 1,
          ...fields,
        };
    records.push(record);
    this.tables.set(table, records);
    if (this.corruptAfterWrite) record[Object.keys(fields)[0] ?? "Status"] = "corrupted";
    return structuredClone(record);
  }

  async updateInputFields(
    table: WritableTableName,
    recordId: string,
    fields: SheetRecord,
  ): Promise<SheetRecord> {
    const records = this.tables.get(table) ?? [];
    const identityHeader = table === "Bill Intake" ? "Candidate ID" : "Record ID";
    const index = records.findIndex((row) => row[identityHeader] === recordId);
    if (index < 0) throw new Error(`Record ${recordId} not found in ${table}`);
    records[index] = { ...records[index], ...fields };
    if (table === "Accounts") {
      // The real Sheet shows the snapshot edit as the account's balance once it recalculates.
      if ("Snapshot Balance" in fields) records[index]["Reported Balance"] = fields["Snapshot Balance"];
      if ("Snapshot As Of" in fields) records[index]["Balance As Of"] = fields["Snapshot As Of"];
    }
    if (this.corruptAfterWrite) records[index][Object.keys(fields)[0] ?? "Status"] = "corrupted";
    return structuredClone(records[index]);
  }
}
