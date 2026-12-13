import type { sheets_v4 } from "googleapis";
import { describe, expect, it, vi } from "vitest";

import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";

const clientWith = (impl: () => Promise<unknown>) => {
  const batchGet = vi.fn(impl);
  return { batchGet, client: { spreadsheets: { values: { batchGet } } } as unknown as sheets_v4.Sheets };
};

describe("listPortfolio", () => {
  it("reads both tabs in ONE batchGet and parses them", async () => {
    const { listPortfolio } = await import("./investments");
    const { batchGet, client } = clientWith(async () => ({
      data: {
        valueRanges: [
          { values: [["Ticker"], ["tst", "Test", "ETF", "P", "EUR", 2, 10, 20, "01/09/2026", "Open", 46000, ""]] },
          { values: [["Date"], ["14/11/2026", "TST", 2, 12, "EUR", 1, "24,00", 20, "t", ""]] },
        ],
      },
    }));
    const result = await listPortfolio(client);
    expect(batchGet).toHaveBeenCalledTimes(1);
    expect(batchGet).toHaveBeenCalledWith(
      expect.objectContaining({ spreadsheetId: ACTIVE_REGISTER_ID, ranges: ["'Portfolio'!A1:L200", "'Portfolio_Log'!A1:J5000"] }),
    );
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      expect(result.positions[0]).toMatchObject({ ticker: "TST", opened: "2026-09-01" });
      expect(result.log[0]).toMatchObject({ date: "2026-11-14", valueEur: 24 });
    }
  });

  it("header-only tabs are an empty, successful result", async () => {
    const { listPortfolio } = await import("./investments");
    const { client } = clientWith(async () => ({ data: { valueRanges: [{ values: [["Ticker"]] }, {}] } }));
    expect(await listPortfolio(client)).toEqual({ ok: true, positions: [], log: [] });
  });

  it("a missing tab is a typed error naming it, never a throw", async () => {
    const { listPortfolio } = await import("./investments");
    const log = clientWith(async () => {
      throw new Error("Unable to parse range: 'Portfolio_Log'!A1:J5000");
    });
    expect(await listPortfolio(log.client)).toMatchObject({ ok: false, tab: "Portfolio_Log" });
    const pf = clientWith(async () => {
      throw new Error("Unable to parse range: 'Portfolio'!A1:L200");
    });
    expect(await listPortfolio(pf.client)).toMatchObject({ ok: false, tab: "Portfolio" });
    const other = clientWith(async () => {
      throw new Error("503");
    });
    expect(await listPortfolio(other.client)).toMatchObject({ ok: false, tab: "Portfolio, Portfolio_Log" });
  });

  it("demo mode returns the synthetic fixture and never touches the client", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "");
    try {
      const { listPortfolio } = await import("./investments");
      const { batchGet, client } = clientWith(async () => ({ data: {} }));
      const result = await listPortfolio(client);
      expect(batchGet).not.toHaveBeenCalled();
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.positions.map((p) => p.ticker)).toEqual(["DEMO-ETF", "DEMO-STK", "DEMO-BND"]);
      expect(result.log.filter((r) => r.ticker === "DEMO-ETF").length).toBeGreaterThanOrEqual(89);
      expect(result.log.filter((r) => r.valueEur === null)).toHaveLength(1);
      const { investmentsModel } = await import("./investments-model");
      const { athensToday } = await import("./insights/dates");
      const m = investmentsModel(result.positions, result.log, athensToday(new Date()));
      expect(m.incompleteDays).toBe(1);
      expect(m.headline?.complete).toBe(true);
      // DEMO-STK opens part-way through: earlier days are complete without it.
      expect(m.series[0].complete).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
