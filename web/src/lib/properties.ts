import "server-only";

import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { athensToday } from "@/lib/insights/dates";
import { demoProperties } from "@/lib/properties-fixtures";
import { PROPERTIES_RANGE, parsePropertyRows, type PropertyRecord } from "@/lib/properties-model";
import { createSheetsClient } from "@/lib/sheets/client";
import type { SheetsClient } from "@/lib/sheets/client";

export type PropertiesResult = { ok: true; properties: PropertyRecord[] } | { ok: false; tab: "Properties"; message: string };

/**
 * Ακίνητα & μισθώσεις: ONE values.get of the `Properties` tab. Never throws:
 * a missing tab or a failed read is a typed error naming the tab. Demo mode
 * returns fixtures and constructs no Google client.
 */
export async function listProperties(client?: SheetsClient): Promise<PropertiesResult> {
  if (isCommandCenterDemo()) return { ok: true, properties: demoProperties(athensToday(new Date())) };
  try {
    const res = await (client ?? createSheetsClient()).spreadsheets.values.get({
      spreadsheetId: ACTIVE_REGISTER_ID,
      range: PROPERTIES_RANGE,
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "SERIAL_NUMBER",
    });
    return { ok: true, properties: parsePropertyRows((res.data.values ?? []) as unknown[][]) };
  } catch (error) {
    return { ok: false, tab: "Properties", message: error instanceof Error ? error.message : "Read failed" };
  }
}
