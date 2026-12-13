import type { sheets_v4 } from "googleapis";
import { describe, expect, it, vi } from "vitest";

import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";

const clientWith = (impl: () => Promise<unknown>) => {
  const get = vi.fn(impl);
  const update = vi.fn();
  const append = vi.fn();
  const batchUpdate = vi.fn();
  return {
    get, update, append, batchUpdate,
    client: { spreadsheets: { values: { get, update, append, batchUpdate } } } as unknown as sheets_v4.Sheets,
  };
};

describe("listNutrition", () => {
  it("reads the Nutrition tab with ONE values.get and never writes", async () => {
    const { listNutrition } = await import("./nutrition");
    const c = clientWith(async () => ({
      data: { values: [["Date"], ["21/11/2026", 1, "Ομελέτα", 220, 350, 18, 21, 1, 3, 120, "estimate", "Chat", ""]] },
    }));
    const result = await listNutrition(c.client);
    expect(c.get).toHaveBeenCalledTimes(1);
    expect(c.get).toHaveBeenCalledWith(expect.objectContaining({ spreadsheetId: ACTIVE_REGISTER_ID, range: "'Nutrition'!A1:M5000" }));
    expect(c.update).not.toHaveBeenCalled();
    expect(c.append).not.toHaveBeenCalled();
    expect(c.batchUpdate).not.toHaveBeenCalled();
    expect(result).toMatchObject({ ok: true });
    if (result.ok) expect(result.meals[0]).toMatchObject({ date: "2026-11-21", kcal: { min: 220, max: 350 }, weightKg: 120 });
  });

  it("a failed read is a typed error naming the tab, never a throw", async () => {
    const { listNutrition } = await import("./nutrition");
    const c = clientWith(async () => {
      throw new Error("Unable to parse range: 'Nutrition'!A1:M5000");
    });
    expect(await listNutrition(c.client)).toMatchObject({ ok: false, tab: "Nutrition" });
  });

  it("demo mode returns the synthetic fixture and never touches the client", async () => {
    vi.stubEnv("COMMAND_CENTER_DEMO", "true");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "");
    try {
      const { listNutrition } = await import("./nutrition");
      const c = clientWith(async () => ({ data: {} }));
      const result = await listNutrition(c.client);
      expect(c.get).not.toHaveBeenCalled();
      expect(result.ok).toBe(true);
      if (result.ok) expect(new Set(result.meals.map((m) => m.date)).size).toBe(21);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
