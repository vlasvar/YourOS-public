import "server-only";

import type { BillCandidate, BillScanStatus } from "@/lib/bill-intake/types";
import type { SheetRecord, SheetsRepository } from "@/lib/sheets/contracts";

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function nullableText(value: unknown): string | null {
  const normalized = text(value);
  return normalized || null;
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === "" || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function fromRecord(record: SheetRecord): BillCandidate {
  return {
    candidateId: text(record["Candidate ID"]),
    gmailMessageId: text(record["Gmail Message ID"]),
    threadId: text(record["Thread ID"]),
    receivedAt: text(record["Received At"]),
    provider: text(record.Provider),
    bill: text(record.Bill),
    dueDate: nullableText(record["Due Date"]),
    amount: nullableNumber(record.Amount),
    currency: text(record.Currency) || "EUR",
    evidenceStatus: (text(record["Evidence Status"]) || "Needs review") as BillCandidate["evidenceStatus"],
    scanStatus: (text(record["Scan Status"]) || "Pending review") as BillCandidate["scanStatus"],
    sourceEvidence: text(record["Source Evidence"]),
    notes: nullableText(record.Notes),
    createdAt: text(record["Created At"]),
    updatedAt: text(record["Updated At"]),
    reviewedAt: nullableText(record["Reviewed At"]),
    linkedBillRecordId: nullableText(record["Linked Bill Record ID"]),
    fingerprint: text(record.Fingerprint),
  };
}

function toRecord(candidate: Omit<BillCandidate, "candidateId">): SheetRecord {
  return {
    "Gmail Message ID": candidate.gmailMessageId,
    "Thread ID": candidate.threadId,
    "Received At": candidate.receivedAt,
    Provider: candidate.provider,
    Bill: candidate.bill,
    "Due Date": candidate.dueDate,
    Amount: candidate.amount,
    Currency: candidate.currency,
    "Evidence Status": candidate.evidenceStatus,
    "Scan Status": candidate.scanStatus,
    "Source Evidence": candidate.sourceEvidence,
    Notes: candidate.notes,
    "Created At": candidate.createdAt,
    "Updated At": candidate.updatedAt,
    "Reviewed At": candidate.reviewedAt,
    "Linked Bill Record ID": candidate.linkedBillRecordId,
    Fingerprint: candidate.fingerprint,
  };
}

export interface BillIntakeStore {
  list(): Promise<BillCandidate[]>;
  upsert(candidate: Omit<BillCandidate, "candidateId">): Promise<{ candidate: BillCandidate; created: boolean }>;
  updateReviewStatus(
    candidateId: string,
    status: BillScanStatus,
    fields?: { reviewedAt?: string; linkedBillRecordId?: string | null; notes?: string | null },
  ): Promise<BillCandidate>;
}

export class SheetsBillIntakeRepository implements BillIntakeStore {
  constructor(private readonly sheets: SheetsRepository) {}

  async list(): Promise<BillCandidate[]> {
    return (await this.sheets.readTable("Bill Intake"))
      .map(fromRecord)
      .filter((candidate) => candidate.candidateId && candidate.gmailMessageId);
  }

  async upsert(candidate: Omit<BillCandidate, "candidateId">) {
    const existing = (await this.list()).find(
      (item) => item.gmailMessageId === candidate.gmailMessageId,
    );
    if (existing) {
      if (existing.scanStatus !== "Pending review") return { candidate: existing, created: false };
      const updated = await this.sheets.updateInputFields(
        "Bill Intake",
        existing.candidateId,
        toRecord({ ...candidate, createdAt: existing.createdAt }),
      );
      return { candidate: fromRecord(updated), created: false };
    }
    const created = await this.sheets.appendInputRow("Bill Intake", toRecord(candidate));
    return { candidate: fromRecord(created), created: true };
  }

  async updateReviewStatus(
    candidateId: string,
    status: BillScanStatus,
    fields: { reviewedAt?: string; linkedBillRecordId?: string | null; notes?: string | null } = {},
  ): Promise<BillCandidate> {
    const updated = await this.sheets.updateInputFields("Bill Intake", candidateId, {
      "Scan Status": status,
      "Reviewed At": fields.reviewedAt,
      "Linked Bill Record ID": fields.linkedBillRecordId,
      Notes: fields.notes,
      "Updated At": fields.reviewedAt,
    });
    return fromRecord(updated);
  }
}
