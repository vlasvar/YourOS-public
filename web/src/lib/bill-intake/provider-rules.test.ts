import { afterEach, describe, expect, it, vi } from "vitest";

import {
  billGmailQuery,
  configuredBillProviders,
  extractKnownProviderBill,
} from "@/lib/bill-intake/provider-rules";

const PROVIDERS = JSON.stringify([
  { provider: "Example Water", domains: ["water.example"], markers: ["water bill"], bill: "Water bill" },
  { provider: "Example Tax", domains: ["tax.example"], markers: ["tax notice"], bill: "Tax notice", noticeOnly: true },
]);

afterEach(() => vi.unstubAllEnvs());

describe("owner-configured bill provider extraction", () => {
  it("recognises no provider until the owner configures one", () => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", "");
    expect(configuredBillProviders()).toEqual([]);
    expect(extractKnownProviderBill({
      sender: "noreply@water.example",
      subject: "Your water bill",
      body: "Amount €40.00 due 20/08/2026",
    })).toBeNull();
  });

  it("extracts a bill from a configured provider", () => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", PROVIDERS);
    expect(extractKnownProviderBill({
      sender: "noreply@water.example",
      subject: "Your water bill",
      body: "Amount €40.00 due 20/08/2026",
    })).toMatchObject({
      provider: "Example Water", amount: 40, dueDate: "2026-08-20",
      evidenceStatus: "Confirmed candidate",
    });
  });

  it("keeps notice-only provider messages without amount and date as notices", () => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", PROVIDERS);
    expect(extractKnownProviderBill({
      sender: "no-reply@tax.example",
      subject: "Tax notice",
      body: "Sign in to see the new notice.",
    })).toMatchObject({ provider: "Example Tax", amount: null, dueDate: null, evidenceStatus: "Notice only" });
  });

  it("rejects an untrusted sender and impossible or non-positive values", () => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", PROVIDERS);
    expect(extractKnownProviderBill({
      sender: "attacker@example.com",
      subject: "Water bill",
      body: "Pay €40 by 20/08/2026",
    })).toBeNull();
    expect(extractKnownProviderBill({
      sender: "noreply@water.example",
      subject: "Water bill",
      body: "Pay €0 by 31/02/2026",
    })).toMatchObject({ amount: null, dueDate: null, evidenceStatus: "Needs review" });
  });

  it("ignores invalid provider configuration", () => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", "not json");
    expect(configuredBillProviders()).toEqual([]);
    vi.stubEnv("YOUROS_BILL_PROVIDERS", JSON.stringify([{ provider: "Incomplete" }]));
    expect(configuredBillProviders()).toEqual([]);
  });

  it("builds the Gmail query from configured providers only", () => {
    vi.stubEnv("YOUROS_BILL_PROVIDERS", PROVIDERS);
    const query = billGmailQuery();
    expect(query).toContain("water.example");
    expect(query).toContain("tax.example");
  });
});
