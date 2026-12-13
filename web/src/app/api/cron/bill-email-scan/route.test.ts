import { describe, expect, it, vi } from "vitest";

import { runBillEmailCron } from "@/app/api/cron/bill-email-scan/route";

describe("bill email cron", () => {
  it("rejects a missing or incorrect Bearer secret", async () => {
    const scan = vi.fn();
    const response = await runBillEmailCron(new Request("https://example.test/api/cron/bill-email-scan"), {
      cronSecret: "correct-secret-value-that-is-long-enough", scan,
    });
    expect(response.status).toBe(401);
    expect(scan).not.toHaveBeenCalled();
  });

  it("returns a no-store scan summary for the valid secret", async () => {
    const secret = "correct-secret-value-that-is-long-enough";
    const response = await runBillEmailCron(new Request("https://example.test/api/cron/bill-email-scan", {
      headers: { authorization: `Bearer ${secret}` },
    }), {
      cronSecret: secret,
      scan: async () => ({ searched: 2, created: 1, updated: 0, duplicates: 1, needsReview: 0, notices: 0 }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({ ok: true, created: 1 });
  });
});
