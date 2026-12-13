import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BillEmailScanner } from "@/lib/bill-intake/scanner";
import type { BillCandidate, GmailBillMessage } from "@/lib/bill-intake/types";
import type { BillIntakeStore } from "@/lib/bill-intake/repository";

class MemoryStore implements BillIntakeStore {
  rows: BillCandidate[] = [];
  async list() { return structuredClone(this.rows); }
  async upsert(candidate: Omit<BillCandidate, "candidateId">) {
    const existing = this.rows.find((row) => row.gmailMessageId === candidate.gmailMessageId);
    if (existing) return { candidate: existing, created: false };
    const created = { ...candidate, candidateId: `candidate-${this.rows.length + 1}` };
    this.rows.push(created);
    return { candidate: created, created: true };
  }
  async updateReviewStatus(): Promise<BillCandidate> { throw new Error("unused"); }
}

const message: GmailBillMessage = {
  messageId: "gmail-1", threadId: "thread-1", receivedAt: "2026-08-14T06:00:00Z",
  sender: "billing@power.example", subject: "Power bill", body: "Power bill amount €80.00 due 20/08/2026",
};

describe("BillEmailScanner", () => {
  beforeEach(() => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", JSON.stringify([
      { provider: "Example Power", domains: ["power.example"], markers: ["power bill"], bill: "Electricity bill" },
    ]));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("stages one candidate and suppresses the same Gmail message on a second scan", async () => {
    const store = new MemoryStore();
    const scanner = new BillEmailScanner({ searchRecent: async () => [message] }, store, async () => []);
    expect(await scanner.scan()).toMatchObject({ searched: 1, created: 1, duplicates: 0 });
    expect(await scanner.scan()).toMatchObject({ searched: 1, created: 0, duplicates: 1 });
    expect(store.rows).toHaveLength(1);
  });

  it("suppresses a provider/date/amount match already in Bills", async () => {
    const store = new MemoryStore();
    const scanner = new BillEmailScanner({ searchRecent: async () => [message] }, store, async () => [{
      provider: "Example Power", dueDate: "2026-08-20", amount: 80,
    }]);
    expect(await scanner.scan()).toMatchObject({ created: 0, duplicates: 1 });
  });

  it("uses AI only for incomplete trusted messages and degrades safely when AI fails", async () => {
    const store = new MemoryStore();
    let aiCalls = 0;
    const scanner = new BillEmailScanner(
      { searchRecent: async () => [{ ...message, body: "Power bill notification without payment facts" }] },
      store,
      async () => [],
      { extract: async () => { aiCalls += 1; return null; } },
    );
    expect(await scanner.scan()).toMatchObject({ created: 1, needsReview: 1 });
    expect(aiCalls).toBe(1);
    expect(store.rows[0].evidenceStatus).toBe("Needs review");
  });
});
