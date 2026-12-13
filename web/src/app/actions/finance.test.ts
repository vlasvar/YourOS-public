import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const requireAllowedSession = vi.fn();
vi.mock("@/auth", () => ({ requireAllowedSession }));

function transactionForm() {
  const form = new FormData();
  Object.entries({ effectiveDate: "2026-08-12", name: "Test groceries", type: "Expense", status: "Confirmed", amount: "12.50", currency: "EUR", account: "Checking Account" }).forEach(([key, value]) => form.set(key, value));
  return form;
}

describe("finance Server Actions", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.COMMAND_CENTER_DEMO;
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("does not write when the allowed session check fails", async () => {
    requireAllowedSession.mockRejectedValueOnce(new Error("Unauthorized"));
    const { saveTransaction } = await import("@/app/actions/finance");
    const result = await saveTransaction(null, transactionForm());
    expect(requireAllowedSession).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: false, message: "The live Sheet could not verify this change. Nothing is being reported as saved." });
  });

  it("returns the re-read verified row in isolated browser-test mode", async () => {
    process.env.COMMAND_CENTER_DEMO = "true";
    const { saveTransaction } = await import("@/app/actions/finance");
    const result = await saveTransaction(null, transactionForm());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toMatchObject({ Transaction: "Test groceries", Amount: 12.5, Status: "Confirmed" });
  });

  it("fails closed when NODE_ENV is production even if demo is requested", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "production");
    requireAllowedSession.mockRejectedValueOnce(new Error("Unauthorized"));

    const { saveTransaction } = await import("@/app/actions/finance");
    const result = await saveTransaction(null, transactionForm());

    expect(requireAllowedSession).toHaveBeenCalledOnce();
    expect(result).toEqual({
      ok: false,
      message:
        "The live Sheet could not verify this change. Nothing is being reported as saved.",
    });
  });

  it("fails closed when VERCEL_ENV is production even in development", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "production");
    requireAllowedSession.mockRejectedValueOnce(new Error("Unauthorized"));

    const { saveTransaction } = await import("@/app/actions/finance");
    const result = await saveTransaction(null, transactionForm());

    expect(requireAllowedSession).toHaveBeenCalledOnce();
    expect(result.ok).toBe(false);
  });

  it("fails closed in a self-hosted production runtime", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "");
    requireAllowedSession.mockRejectedValueOnce(new Error("Unauthorized"));

    const { saveTransaction } = await import("@/app/actions/finance");
    const result = await saveTransaction(null, transactionForm());

    expect(requireAllowedSession).toHaveBeenCalledOnce();
    expect(result.ok).toBe(false);
  });

  it("fails closed in a Vercel production runtime", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    requireAllowedSession.mockRejectedValueOnce(new Error("Unauthorized"));

    const { saveTransaction } = await import("@/app/actions/finance");
    const result = await saveTransaction(null, transactionForm());

    expect(requireAllowedSession).toHaveBeenCalledOnce();
    expect(result.ok).toBe(false);
  });

  it("blocks a blind Paid bill status change", async () => {
    process.env.COMMAND_CENTER_DEMO = "true";
    const { saveBill } = await import("@/app/actions/finance");
    const form = new FormData();
    form.set("status", "Paid");
    const result = await saveBill(null, form);
    expect(result).toEqual({ ok: false, message: "Use the confirmed payment flow to mark a bill paid." });
  });
});
