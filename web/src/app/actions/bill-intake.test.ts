import { describe, expect, it, vi } from "vitest";

import {
  runCandidateReviewAction,
  runScanBillEmailAction,
} from "@/app/actions/bill-intake";

describe("bill intake Server Actions", () => {
  it("requires the allowed owner session before scanning Gmail", async () => {
    const scan = vi.fn();
    expect(await runScanBillEmailAction({
      requireSession: async () => { throw new Error("Unauthorized"); }, scan,
    })).toEqual({ ok: false, message: "Email bills could not be checked." });
    expect(scan).not.toHaveBeenCalled();
  });

  it("returns the verified scan summary", async () => {
    expect(await runScanBillEmailAction({
      requireSession: async () => undefined,
      scan: async () => ({ searched: 4, created: 1, updated: 0, duplicates: 2, needsReview: 1, notices: 0 }),
    })).toMatchObject({ ok: true, data: { searched: 4, created: 1 } });
  });

  it("validates candidate identity before approval", async () => {
    const review = vi.fn();
    const form = new FormData();
    expect(await runCandidateReviewAction(form, "approve", {
      requireSession: async () => undefined, review,
    })).toEqual({ ok: false, message: "Choose a valid bill candidate." });
    expect(review).not.toHaveBeenCalled();
  });
});
