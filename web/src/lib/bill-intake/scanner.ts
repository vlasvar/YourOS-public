import "server-only";

import { createHash } from "node:crypto";

import type { BillAiExtractor } from "@/lib/bill-intake/ai-extractor";
import { extractKnownProviderBill } from "@/lib/bill-intake/provider-rules";
import type { BillIntakeStore } from "@/lib/bill-intake/repository";
import type { BillCandidate, ExtractedBill } from "@/lib/bill-intake/types";
import type { BillGmailSource } from "@/lib/bill-intake/gmail-client";

type ExistingBill = { provider: string | null; dueDate: string | null; amount: number | null };

export type ScanSummary = {
  searched: number;
  created: number;
  updated: number;
  duplicates: number;
  needsReview: number;
  notices: number;
};

export function billFingerprint(provider: string, dueDate: string | null, amount: number | null): string {
  const value = `${provider.trim().toLowerCase()}|${dueDate ?? "missing"}|${amount?.toFixed(2) ?? "missing"}`;
  return createHash("sha256").update(value).digest("hex");
}

function mergeExtraction(known: ExtractedBill, ai: Partial<ExtractedBill> | null): ExtractedBill {
  if (!ai) return known;
  const amount = known.amount ?? (typeof ai.amount === "number" && ai.amount > 0 ? ai.amount : null);
  const dueDate = known.dueDate ?? ai.dueDate ?? null;
  const complete = amount !== null && dueDate !== null;
  return {
    ...known,
    bill: ai.bill || known.bill,
    amount,
    dueDate,
    currency: ai.currency === "EUR" ? "EUR" : known.currency,
    evidenceStatus: complete ? "Confirmed candidate" : known.evidenceStatus,
  };
}

export class BillEmailScanner {
  constructor(
    private readonly gmail: BillGmailSource,
    private readonly intake: BillIntakeStore,
    private readonly listBills: () => Promise<ExistingBill[]>,
    private readonly ai?: BillAiExtractor,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async scan(): Promise<ScanSummary> {
    const [messages, existingCandidates, bills] = await Promise.all([
      this.gmail.searchRecent(),
      this.intake.list(),
      this.listBills(),
    ]);
    const knownMessageIds = new Set(existingCandidates.map((candidate) => candidate.gmailMessageId));
    const knownFingerprints = new Set([
      ...existingCandidates.map((candidate) => candidate.fingerprint),
      ...bills.map((bill) => billFingerprint(bill.provider ?? "", bill.dueDate, bill.amount)),
    ]);
    const summary: ScanSummary = {
      searched: messages.length, created: 0, updated: 0, duplicates: 0, needsReview: 0, notices: 0,
    };

    for (const message of messages) {
      if (knownMessageIds.has(message.messageId)) {
        summary.duplicates += 1;
        continue;
      }
      let extracted = extractKnownProviderBill(message);
      if (!extracted) continue;
      if (
        this.ai &&
        extracted.evidenceStatus !== "Notice only" &&
        (extracted.amount === null || extracted.dueDate === null)
      ) {
        extracted = mergeExtraction(extracted, await this.ai.extract(message, extracted));
      }
      const fingerprint = billFingerprint(extracted.provider, extracted.dueDate, extracted.amount);
      if (knownFingerprints.has(fingerprint)) {
        summary.duplicates += 1;
        continue;
      }
      const timestamp = this.now().toISOString();
      const candidate: Omit<BillCandidate, "candidateId"> = {
        gmailMessageId: message.messageId,
        threadId: message.threadId,
        receivedAt: message.receivedAt,
        provider: extracted.provider,
        bill: extracted.bill,
        dueDate: extracted.dueDate,
        amount: extracted.amount,
        currency: extracted.currency,
        evidenceStatus: extracted.evidenceStatus,
        scanStatus: "Pending review",
        sourceEvidence: extracted.sourceEvidence,
        notes: null,
        createdAt: timestamp,
        updatedAt: timestamp,
        reviewedAt: null,
        linkedBillRecordId: null,
        fingerprint,
      };
      const result = await this.intake.upsert(candidate);
      if (result.created) summary.created += 1;
      else summary.updated += 1;
      if (candidate.evidenceStatus === "Needs review") summary.needsReview += 1;
      if (candidate.evidenceStatus === "Notice only") summary.notices += 1;
      knownMessageIds.add(message.messageId);
      knownFingerprints.add(fingerprint);
    }
    return summary;
  }
}
