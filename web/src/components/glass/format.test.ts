import { describe, expect, it } from "vitest";

import { athensToday, formatEuro, formatLongDate, formatShortDate } from "@/components/glass/format";

describe("glass format", () => {
  it("formats euros the European way and unknowns as —", () => {
    expect(formatEuro(1234.56)).toBe("€1.234,56");
    expect(formatEuro(0)).toMatch(/^€0,00$/);
    expect(formatEuro(null)).toBe("—");
    expect(formatEuro(Number.NaN)).toBe("—");
  });

  it("formats ISO days in English", () => {
    expect(formatShortDate("2026-11-14")).toBe("14 Nov");
    expect(formatLongDate("2026-11-14")).toBe("Saturday 14 November");
    expect(formatShortDate("nope")).toBe("—");
  });

  it("uses the Athens calendar day", () => {
    expect(athensToday(new Date("2026-11-14T22:30:00Z"))).toBe("2026-11-15");
  });
});
