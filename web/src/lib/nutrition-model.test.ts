import { describe, expect, it } from "vitest";

import {
  carbsStatus,
  dayPoints,
  kcalStatus,
  nutritionDays,
  nutritionModel,
  nutritionNumber,
  parseNutritionRows,
  proteinStatus,
  weightSeries,
} from "./nutrition-model";

const HEADER = ["Date", "No. γεύματος", "Description", "kcal_min", "kcal_max", "Protein_g_min", "Protein_g_max", "Υδατ_g_min", "Υδατ_g_max", "Weight_kg", "Ακρίβεια", "Source", "Note"];

// The real 21/11/2026 rows as the Sheet holds them (numbers typed as text).
const REAL = [
  HEADER,
  ["21/11/2026", "1", "Ομελέτα 3 αυγών", "220", "350", "18", "21", "1", "3", "120", "estimate", "Chat 21/11/2026", "Weight όπως το δήλωσε"],
  ["21/11/2026", "2", "Τσιπούρα, σαλάτες, κολοκύθια, ταραμοσαλάτα", "450", "750", "32", "42", "15", "25", "", "estimate", "Chat 21/11/2026"],
  ["21/11/2026", "3", "Ομελέτα 2 αυγών, γιαούρτι", "300", "450", "25", "32", "8", "12", "", "estimate", "Chat 21/11/2026"],
];

describe("parsing", () => {
  it("reads text numbers, dd/mm/yyyy dates and skips rows without a date", () => {
    const meals = parseNutritionRows([...REAL, ["", "4", "no date"], ["garbage", 1]]);
    expect(meals).toHaveLength(3);
    expect(meals[0]).toMatchObject({ date: "2026-11-21", seq: 1, kcal: { min: 220, max: 350 }, weightKg: 120, accuracy: "estimate" });
    expect(meals[1]).toMatchObject({ weightKg: null, note: null });
  });

  it("a dot with one or two decimals is a decimal point; Greek thousands still work", () => {
    expect(nutritionNumber("120.5")).toBe(120.5);
    expect(nutritionNumber("120,5")).toBe(120.5);
    expect(nutritionNumber("1.200")).toBe(1200);
    expect(nutritionNumber(119.8)).toBe(119.8);
    expect(nutritionNumber("")).toBeNull();
  });
});

describe("daily totals", () => {
  it("sums the min and max columns per day (the real 21/11 log)", () => {
    const [day] = nutritionDays(parseNutritionRows(REAL));
    expect(day.kcal).toEqual({ min: 970, max: 1550 });
    expect(day.protein).toEqual({ min: 75, max: 95 });
    expect(day.carbs).toEqual({ min: 24, max: 40 });
    expect(day.weightKg).toBe(120);
    expect(day.status).toEqual({ kcal: "under", protein: "under", carbs: "met" });
  });

  it("a missing bound makes that day's bound unknown, never 0", () => {
    const [day] = nutritionDays(parseNutritionRows([HEADER, ["20/11/2026", 1, "a", 100, "", 10, 12, 1, 2], ["20/11/2026", 2, "b", 200, 300, 10, 12, 1, 2]]));
    expect(day.kcal).toEqual({ min: 300, max: null });
    expect(day.status.kcal).toBe("unknown");
  });

  it("orders days newest first and meals by their number", () => {
    const days = nutritionDays(parseNutritionRows([HEADER, ["19/11/2026", 2, "b"], ["20/11/2026", 1, "x"], ["19/11/2026", 1, "a"]]));
    expect(days.map((d) => d.date)).toEqual(["2026-11-20", "2026-11-19"]);
    expect(days[1].meals.map((m) => m.description)).toEqual(["a", "b"]);
  });
});

describe("targets", () => {
  it("kcal 1,900–2,000: met only when the whole range is inside", () => {
    expect(kcalStatus({ min: 1900, max: 2000 })).toBe("met");
    expect(kcalStatus({ min: 1500, max: 1899 })).toBe("under");
    expect(kcalStatus({ min: 2001, max: 2400 })).toBe("over");
    expect(kcalStatus({ min: 1800, max: 2100 })).toBe("unclear");
    expect(kcalStatus({ min: null, max: 2000 })).toBe("unknown");
  });

  it("protein at least 130 g, carbs under 50 g", () => {
    expect(proteinStatus({ min: 130, max: 150 })).toBe("met");
    expect(proteinStatus({ min: 110, max: 129 })).toBe("under");
    expect(proteinStatus({ min: 120, max: 140 })).toBe("unclear");
    expect(carbsStatus({ min: 20, max: 49 })).toBe("met");
    expect(carbsStatus({ min: 50, max: 70 })).toBe("over");
    expect(carbsStatus({ min: 40, max: 50 })).toBe("unclear");
  });
});

describe("weight", () => {
  const rows = [
    HEADER,
    ["10/11/2026", 1, "a", 1, 1, 1, 1, 1, 1, "122"],
    ["14/11/2026", 1, "a", 1, 1, 1, 1, 1, 1, "121"],
    ["17/11/2026", 1, "a", 1, 1, 1, 1, 1, 1, ""],
    ["18/11/2026", 1, "a", 1, 1, 1, 1, 1, 1, "120"],
    ["18/11/2026", 2, "b", 1, 1, 1, 1, 1, 1, "119.6"],
  ];

  it("takes the last weight of each day and a trailing 7-day mean", () => {
    const w = weightSeries(nutritionDays(parseNutritionRows(rows)));
    expect(w.map((p) => [p.date, p.kg])).toEqual([["2026-11-10", 122], ["2026-11-14", 121], ["2026-11-18", 119.6]]);
    expect(w[0].trend).toBe(122);
    expect(w[1].trend).toBe(121.5); // 10/11 and 14/11
    expect(w[2].trend).toBe(120.3); // 14/11 and 18/11; 10/11 is 8 days back
  });

  it("weekly change compares the trend with the last reading at least 7 days earlier", () => {
    const m = nutritionModel(parseNutritionRows(rows));
    expect(m.latestWeight?.kg).toBe(119.6);
    expect(m.weekTrendChange).toBe(-1.7);
    expect(nutritionModel(parseNutritionRows(REAL)).weekTrendChange).toBeNull();
  });
});

describe("chart points", () => {
  it("one point per day, midpoint of the range, gaps for days without a log or in the future", () => {
    const days = nutritionDays(parseNutritionRows(REAL));
    const pts = dayPoints(days, "kcal", "2026-11-20", "2026-11-22", "2026-11-21");
    expect(pts.map((p) => p.mid)).toEqual([null, 1260, null]);
    expect(pts[1]).toMatchObject({ range: { min: 970, max: 1550 }, status: "under" });
  });
});
