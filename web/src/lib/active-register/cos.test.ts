import { describe, expect, it, vi } from "vitest";

import { cosBatchGetResponse, cosValues, expectedCos, serialOf } from "@/test/cos-fixture";
import { COS_NAMES, CosUnreadableError, parseCos, readCos } from "./cos";

type Values = Parameters<typeof parseCos>[0];
const values = (overrides = {}) => cosValues(overrides) as Values;
const clientFor = (response: unknown) => {
  const batchGet = vi.fn(async () => response);
  return { client: { spreadsheets: { values: { batchGet } } } as never, batchGet };
};

describe("parseCos", () => {
  it("reads the 28/11/2026 values: dates as ISO, money as numbers", () => {
    expect(parseCos(values())).toEqual(expectedCos);
  });

  it("rounds the Sheet's floating-point noise to the cent", () => {
    const cos = parseCos(values({ cos_to_pay: 511.39000000000004, cos_free: 389.38999999999993 }));
    expect([cos.toPay, cos.free]).toEqual([511.39, 389.39]);
  });

  it("shows UNKNOWN as null, never 0", () => {
    const cos = parseCos(values({ cos_cash_now: "UNKNOWN", cos_free: " unknown ", cos_per_day: "UNKNOWN", cos_to_pay: "UNKNOWN" }));
    expect([cos.cashNow, cos.free, cos.perDay, cos.toPay]).toEqual([null, null, null, null]);
  });

  it("refuses text that is neither a number nor UNKNOWN, and Sheet errors", () => {
    expect(() => parseCos(values({ cos_free: "€407,33" }))).toThrow(/cos_free/);
    expect(() => parseCos(values({ cos_to_pay: "#REF!" }))).toThrow(/cos_to_pay/);
    expect(() => parseCos(values({ cos_per_day: "" }))).toThrow(/cos_per_day/);
    expect(() => parseCos(values({ cos_cash_now: undefined }))).toThrow(/cos_cash_now/);
  });

  it("refuses dates that are text or errors", () => {
    expect(() => parseCos(values({ cos_cycle_start: "25/11/2026" }))).toThrow(/cos_cycle_start/);
    expect(() => parseCos(values({ cos_cycle_end: "#N/A" }))).toThrow(/cos_cycle_end/);
  });

  it("refuses an inconsistent cycle: next payday must be the day after the cycle end", () => {
    expect(() => parseCos(values({ cos_next_payday: serialOf("2026-12-25") }))).toThrow(/day after cos_cycle_end/);
    expect(() => parseCos(values({ cos_cycle_start: serialOf("2026-12-30") }))).toThrow(/after cos_cycle_end/);
  });

  it("reports every bad name at once", () => {
    try {
      parseCos(values({ cos_free: "x", cos_to_pay: "y" }));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(CosUnreadableError);
      expect((error as CosUnreadableError).names).toEqual(["cos_to_pay", "cos_free"]);
    }
  });

  it("allows an empty last update / note, but not an empty revision or a Sheet error in them", () => {
    expect(parseCos(values({ cos_last_note: "", cos_last_update: undefined })).lastNote).toBeNull();
    expect(() => parseCos(values({ cos_revision: "" }))).toThrow(/cos_revision/);
    expect(() => parseCos(values({ cos_last_note: "#REF!" }))).toThrow(/cos_last_note/);
  });

  it("switches to the new cycle when the Sheet does (24/12/2026)", () => {
    const cos = parseCos(values({ cos_cycle_start: serialOf("2026-12-24"), cos_cycle_end: serialOf("2027-01-24"), cos_next_payday: serialOf("2027-01-25") }));
    expect(cos).toMatchObject({ cycleStart: "2026-12-24", cycleEnd: "2027-01-24", nextPayday: "2027-01-25" });
  });
});

describe("readCos", () => {
  it("requests the eleven names, by name, unformatted with serial dates", async () => {
    const { client, batchGet } = clientFor(cosBatchGetResponse());
    await expect(readCos(client, "sheet")).resolves.toEqual(expectedCos);
    const call = batchGet.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(call[0]).toMatchObject({ spreadsheetId: "sheet", ranges: [...COS_NAMES], valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" });
  });

  it("turns a missing name (Google refuses the request) into CosUnreadableError naming it", async () => {
    const client = { spreadsheets: { values: { batchGet: vi.fn(async () => { throw new Error("Unable to parse range: cos_free"); }) } } } as never;
    await expect(readCos(client, "sheet")).rejects.toMatchObject({ names: ["cos_free"] });
  });

  it("refuses a short answer", async () => {
    await expect(readCos(clientFor({ data: { valueRanges: [] } }).client, "sheet")).rejects.toThrow(/expected 11 values/);
  });
});
