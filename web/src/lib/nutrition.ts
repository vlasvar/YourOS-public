import "server-only";

import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { athensToday } from "@/lib/insights/dates";
import { demoNutritionMatrix } from "@/lib/insights/demo-fixtures";
import { parseNutritionRows, type NutritionMeal } from "@/lib/nutrition-model";
import { createSheetsClient } from "@/lib/sheets/client";
import type { SheetsClient } from "@/lib/sheets/client";

export const NUTRITION_RANGE = "'Nutrition'!A1:M5000";

export type NutritionResult = { ok: true; meals: NutritionMeal[] } | { ok: false; tab: "Nutrition"; message: string };

/**
 * Meals for the Διατροφή screen: ONE values.get of the Nutrition tab. Read
 * only: nothing in the app writes this tab. Never throws: a missing tab or a
 * failed read is a typed error. Demo mode returns fixtures and constructs no
 * Google client.
 */
export async function listNutrition(client?: SheetsClient): Promise<NutritionResult> {
  if (isCommandCenterDemo()) {
    return { ok: true, meals: parseNutritionRows(demoNutritionMatrix(athensToday(new Date()))) };
  }
  try {
    const res = await (client ?? createSheetsClient()).spreadsheets.values.get({
      spreadsheetId: ACTIVE_REGISTER_ID,
      range: NUTRITION_RANGE,
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "SERIAL_NUMBER",
    });
    return { ok: true, meals: parseNutritionRows((res.data.values ?? []) as unknown[][]) };
  } catch (error) {
    return { ok: false, tab: "Nutrition", message: error instanceof Error ? error.message : "Read failed" };
  }
}
