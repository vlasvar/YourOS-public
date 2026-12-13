import { describe, expect, it } from "vitest";

import { dateFormat, euroFormat, numberFormat } from "@/lib/locale";

describe("interface formats: English words, European numbers", () => {
  it("writes money as €1.234,56 with the sign first", () => {
    const euro = euroFormat();
    expect(euro.format(1234.56)).toBe("€1.234,56");
    expect(euro.format(0)).toBe("€0,00");
    expect(euro.format(-10)).toBe("-€10,00");
    expect(euro.format(1630)).toBe("€1.630,00");
    expect(euro.format(-0.001)).toBe("€0,00");
    expect(euroFormat({ maximumFractionDigits: 0 }).format(12345.6)).toBe("€12.346");
    expect(euroFormat({ minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(-980)).toBe("-€980");
  });

  it("writes numbers with . and ,", () => {
    expect(numberFormat().format(1234567.5)).toBe("1.234.567,5");
    expect(numberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(2.04)).toBe("2,0");
  });

  it("names days and months in English, in UTC or Athens time", () => {
    const day = new Date("2026-11-28T00:00:00Z");
    expect(dateFormat({ weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(day)).toBe("Saturday 28 November");
    expect(dateFormat({ day: "numeric", month: "short", timeZone: "UTC" }).format(day)).toBe("28 Nov");
    expect(dateFormat({ timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit" }).format(new Date("2026-11-28T04:47:00Z"))).toBe("06:47");
  });
});
