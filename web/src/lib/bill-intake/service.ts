import "server-only";

import type { BillCandidate } from "@/lib/bill-intake/types";
import type { BillIntakeStore } from "@/lib/bill-intake/repository";
import type { SheetRecord, SheetsRepository } from "@/lib/sheets/contracts";
import type { CommandCenterService } from "@/lib/sheets/service";

function comparable(value: unknown): string {
  if (typeof value === "number") return value.toFixed(2);
  return String(value ?? "").trim().toLowerCase();
}

function comparableDate(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(Math.round((value - 25569) * 86_400_000)).toISOString().slice(0, 10);
  }
  return comparable(value);
}

function matchingBill(candidate: BillCandidate, bills: SheetRecord[]): SheetRecord | null {
  return bills.find((bill) =>
    comparable(bill.Provider) === comparable(candidate.provider) &&
    comparableDate(bill["Due Date"]) === comparableDate(candidate.dueDate) &&
    comparable(bill.Amount) === comparable(candidate.amount),
  ) ?? null;
}

export class BillIntakeService {
  constructor(
    private readonly intake: BillIntakeStore,
    private readonly finance: CommandCenterService,
    private readonly sheets: SheetsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async approve(candidateId: string): Promise<BillCandidate> {
    const candidate = (await this.intake.list()).find((item) => item.candidateId === candidateId);
    if (!candidate) throw new Error("Bill candidate was not found");
    if (candidate.scanStatus === "Rejected") throw new Error("Rejected candidates cannot be approved");
    if (candidate.scanStatus === "Approved") return candidate;
    if (
      candidate.evidenceStatus !== "Confirmed candidate" ||
      !candidate.dueDate ||
      candidate.amount === null ||
      candidate.amount <= 0
    ) {
      throw new Error("Candidate needs a complete amount and due date before approval");
    }

    const bills = await this.sheets.readTable("Bills");
    const existing = matchingBill(candidate, bills);
    const bill = existing ?? await this.finance.createBill({
      Bill: candidate.bill,
      Provider: candidate.provider,
      "Due Date": candidate.dueDate,
      Amount: candidate.amount,
      Currency: candidate.currency,
      Status: "Upcoming",
      "Payment Type": "Email bill",
      Frequency: "One-off",
      Priority: "Medium",
      Essentiality: null,
      "Evidence Status": "Confirmed",
      "Payment Account": null,
      Category: null,
      "Source Evidence": candidate.sourceEvidence,
      Notes: `Approved from email intake received ${candidate.receivedAt.slice(0, 10)}`,
    });
    const recordId = String(bill["Record ID"] ?? "");
    if (!recordId) throw new Error("Approved Bill could not be verified");
    return this.intake.updateReviewStatus(candidateId, "Approved", {
      reviewedAt: this.now().toISOString(),
      linkedBillRecordId: recordId,
    });
  }

  async reject(candidateId: string): Promise<BillCandidate> {
    const candidate = (await this.intake.list()).find((item) => item.candidateId === candidateId);
    if (!candidate) throw new Error("Bill candidate was not found");
    if (candidate.scanStatus === "Approved") throw new Error("Approved candidates cannot be rejected");
    if (candidate.scanStatus === "Rejected") return candidate;
    return this.intake.updateReviewStatus(candidateId, "Rejected", {
      reviewedAt: this.now().toISOString(),
    });
  }
}
