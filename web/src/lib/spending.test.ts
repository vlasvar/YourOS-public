import { beforeEach, describe, expect, it, vi } from "vitest";

const loadDailyRegister = vi.hoisted(() => vi.fn());
vi.mock("@/lib/active-register/daily-budget", () => ({ loadDailyRegister }));

import { loadSpending } from "@/lib/spending";

const NOW = new Date("2026-11-14T10:00:00Z");

describe("loadSpending", () => {
  beforeEach(() => {
    loadDailyRegister.mockReset();
  });

  it("reads the daily register once and shapes its Transactions rows", async () => {
    loadDailyRegister.mockResolvedValue({
      transactionRows: [["t1", "13/11/2026", "Corner Basket", "Expense", "Confirmed", 12, "Checking Account", "", "Groceries", "Alex"]],
      today: { cycleStart: "", cycleEnd: "", lastUpdate: "14/11/2026 06:47", lastNote: "" },
    });
    const data = await loadSpending(NOW);
    expect(loadDailyRegister).toHaveBeenCalledTimes(1);
    expect(data.status).toBe("ok");
    if (data.status !== "ok") return;
    expect(data.today).toBe("2026-11-14");
    expect(data.transactions).toHaveLength(1);
    expect(data.daily[0]).toMatchObject({ date: "2026-11-13", spent: 12, count: 1 });
  });

  it("turns a failed read into an error naming the Transactions sheet", async () => {
    loadDailyRegister.mockRejectedValue(new Error("quota"));
    await expect(loadSpending(NOW)).resolves.toEqual({ status: "error", today: "2026-11-14", source: "Transactions" });
  });
});
