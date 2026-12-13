"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAllowedSession } from "@/auth";
import { createLiveBillIntegration } from "@/lib/bill-intake/live";
import type { ScanSummary } from "@/lib/bill-intake/scanner";
import type { BillCandidate } from "@/lib/bill-intake/types";
import { isCommandCenterDemo } from "@/lib/demo-mode";

export type ScanActionResult =
  | { ok: true; data: ScanSummary }
  | { ok: false; message: string };

export type ReviewActionResult =
  | { ok: true; data: BillCandidate }
  | { ok: false; message: string };

type ScanDependencies = {
  requireSession: () => Promise<unknown>;
  scan: () => Promise<ScanSummary>;
};

export async function runScanBillEmailAction(
  dependencies: ScanDependencies,
): Promise<ScanActionResult> {
  try {
    await dependencies.requireSession();
    return { ok: true, data: await dependencies.scan() };
  } catch {
    return { ok: false, message: "Email bills could not be checked." };
  }
}

const candidateSchema = z.object({ candidateId: z.string().uuid() });

export async function runCandidateReviewAction(
  formData: FormData,
  operation: "approve" | "reject",
  dependencies: {
    requireSession: () => Promise<unknown>;
    review: (candidateId: string, operation: "approve" | "reject") => Promise<BillCandidate>;
  },
): Promise<ReviewActionResult> {
  const parsed = candidateSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, message: "Choose a valid bill candidate." };
  try {
    await dependencies.requireSession();
    return { ok: true, data: await dependencies.review(parsed.data.candidateId, operation) };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The bill candidate could not be reviewed.",
    };
  }
}

export async function scanBillEmailAction(): Promise<ScanActionResult> {
  if (isCommandCenterDemo()) {
    return { ok: true, data: { searched: 3, created: 1, updated: 0, duplicates: 2, needsReview: 1, notices: 0 } };
  }
  return runScanBillEmailAction({
    requireSession: requireAllowedSession,
    scan: async () => (await createLiveBillIntegration()).scanner.scan(),
  }).then((result) => {
    if (result.ok) ["/bills", "/obligations"].forEach((path) => revalidatePath(path));
    return result;
  });
}

async function reviewAction(
  _: ReviewActionResult | null,
  formData: FormData,
  operation: "approve" | "reject",
): Promise<ReviewActionResult> {
  if (isCommandCenterDemo()) {
    // Demo: synthetic read-back, nothing external (no Gmail, no Sheets).
    const parsed = candidateSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return { ok: false, message: "Choose a valid bill candidate." };
    const at = new Date().toISOString();
    return {
      ok: true,
      data: {
        candidateId: parsed.data.candidateId, gmailMessageId: "demo-message", threadId: "demo-thread",
        receivedAt: at, provider: "Lumen Power", bill: "Lumen Power bill", dueDate: null, amount: 75,
        currency: "EUR", evidenceStatus: "Confirmed candidate",
        scanStatus: operation === "approve" ? "Approved" : "Rejected",
        sourceEvidence: "Synthetic demo candidate", notes: null, createdAt: at, updatedAt: at,
        reviewedAt: at, linkedBillRecordId: null, fingerprint: "demo-fingerprint",
      },
    };
  }
  const result = await runCandidateReviewAction(formData, operation, {
    requireSession: requireAllowedSession,
    review: async (candidateId, nextOperation) => {
      const integration = await createLiveBillIntegration();
      return nextOperation === "approve"
        ? integration.service.approve(candidateId)
        : integration.service.reject(candidateId);
    },
  });
  if (result.ok) ["/", "/bills", "/obligations"].forEach((path) => revalidatePath(path));
  return result;
}

export async function approveBillCandidateAction(
  previous: ReviewActionResult | null,
  formData: FormData,
) {
  return reviewAction(previous, formData, "approve");
}

export async function rejectBillCandidateAction(
  previous: ReviewActionResult | null,
  formData: FormData,
) {
  return reviewAction(previous, formData, "reject");
}
