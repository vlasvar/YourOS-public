import type { Cos, CosName } from "@/lib/active-register/cos";
import { COS_NAMES } from "@/lib/active-register/cos";

export const serialOf = (iso: string) => (Date.parse(iso + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86_400_000;

/** Synthetic eleven values as the Sheet returns them (UNFORMATTED_VALUE, SERIAL_NUMBER). */
export function cosValues(overrides: Partial<Record<CosName, unknown>> = {}): Record<CosName, unknown> {
  return {
    cos_cycle_start: serialOf("2026-01-01"),
    cos_cycle_end: serialOf("2026-01-30"),
    cos_next_payday: serialOf("2026-01-31"),
    cos_cash_now: 1000,
    cos_to_pay: 250,
    cos_free: 750,
    cos_per_day: 25,
    cos_holdback: 100,
    cos_revision: "active-test",
    cos_last_update: "01/01/2026 08:00",
    cos_last_note: "test note",
    ...overrides,
  };
}

/** A `values.batchGet` response for the eleven names, in request order. */
export function cosBatchGetResponse(overrides: Partial<Record<CosName, unknown>> = {}) {
  const values = cosValues(overrides);
  return { data: { valueRanges: COS_NAMES.map((name) => ({ values: values[name] === undefined ? undefined : [[values[name]]] })) } };
}

export const isCosRequest = (args: { ranges?: string[] }) => args.ranges?.[0] === "cos_cycle_start";

/** What `readCos` returns for `cosValues()`. */
export const expectedCos: Cos = {
  cycleStart: "2026-01-01", cycleEnd: "2026-01-30", nextPayday: "2026-01-31",
  cashNow: 1000, toPay: 250, free: 750, perDay: 25, holdback: 100,
  revision: "active-test", lastUpdate: "01/01/2026 08:00", lastNote: "test note",
};
