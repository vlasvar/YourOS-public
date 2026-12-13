export type BillEvidenceStatus = "Confirmed candidate" | "Needs review" | "Notice only";
export type BillScanStatus = "Pending review" | "Approved" | "Rejected";

export type BillCandidate = {
  candidateId: string;
  gmailMessageId: string;
  threadId: string;
  receivedAt: string;
  provider: string;
  bill: string;
  dueDate: string | null;
  amount: number | null;
  currency: string;
  evidenceStatus: BillEvidenceStatus;
  scanStatus: BillScanStatus;
  sourceEvidence: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  linkedBillRecordId: string | null;
  fingerprint: string;
};

export type GmailBillMessage = {
  messageId: string;
  threadId: string;
  receivedAt: string;
  sender: string;
  subject: string;
  body: string;
};

export type ExtractedBill = Pick<
  BillCandidate,
  "provider" | "bill" | "dueDate" | "amount" | "currency" | "evidenceStatus" | "sourceEvidence"
>;
