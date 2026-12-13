/**
 * The Sheet calculates, the app displays (workbook contract).
 *
 * Everything the app shows about the current cycle and cash comes from the eleven `cos_*`
 * named ranges on Today. They are requested by name, so a row inserted in Today moves the
 * name with its cell. If any name is missing, errored or inconsistent, `readCos` throws and
 * the app shows an error, seeds nothing, rolls nothing over and writes nothing.
 */
import type { sheets_v4 } from "googleapis";

export const COS_NAMES = [
  "cos_cycle_start",
  "cos_cycle_end",
  "cos_next_payday",
  "cos_cash_now",
  "cos_to_pay",
  "cos_free",
  "cos_per_day",
  "cos_holdback",
  "cos_revision",
  "cos_last_update",
  "cos_last_note",
] as const;
export type CosName = (typeof COS_NAMES)[number];

type Cell = string | number | boolean | null | undefined;
type Client = Pick<sheets_v4.Sheets, "spreadsheets">;

export interface Cos {
  /** First day of the current cycle (= payday), ISO. */
  cycleStart: string;
  /** Last day of the current cycle, ISO. */
  cycleEnd: string;
  /** Next salary day = first day of the next cycle, ISO. */
  nextPayday: string;
  /** Total available cash across included accounts right now. null = the Sheet says UNKNOWN. */
  cashNow: number | null;
  /** Open obligations this cycle. */
  toPay: number | null;
  /** Free to spend until cycle end. */
  free: number | null;
  /** Free per day, including today. */
  perDay: number | null;
  /** Planned investment holdback. */
  holdback: number | null;
  revision: string;
  lastUpdate: string | number | null;
  lastNote: string | number | null;
}

export class CosUnreadableError extends Error {
  readonly names: string[];
  constructor(names: string[], detail: string) {
    super(`Today is unreadable (${names.join(", ")}): ${detail}. The app shows nothing until it is fixed and does not write.`);
    this.name = "CosUnreadableError";
    this.names = names;
  }
}

const SHEET_ERROR = /^#(REF!|N\/A|NAME\?|VALUE!|DIV\/0!|NULL!|NUM!|ERROR!|CALC!)/;
const DAY = 86_400_000;
const EPOCH = Date.UTC(1899, 11, 30);

const serialToIso = (serial: number) => new Date(EPOCH + serial * DAY).toISOString().slice(0, 10);

function single(valueRange: sheets_v4.Schema$ValueRange | undefined): Cell {
  return (valueRange?.values?.[0]?.[0] ?? null) as Cell;
}

/** Pure: turns the eleven values (by name) into `Cos`, or throws listing every bad name. */
export function parseCos(values: Record<CosName, Cell>): Cos {
  const bad: string[] = [];
  const problems: string[] = [];
  const fail = (name: CosName, why: string) => {
    bad.push(name);
    problems.push(`${name} ${why}`);
  };

  const date = (name: CosName): string => {
    const value = values[name];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 40000 || value > 80000) {
      fail(name, `is not a date (${JSON.stringify(value ?? null)})`);
      return "";
    }
    return serialToIso(Math.floor(value));
  };
  const money = (name: CosName): number | null => {
    const value = values[name];
    // The Sheet returns floating-point noise (511.39000000000004); money is kept to the cent.
    if (typeof value === "number" && Number.isFinite(value)) return Math.round(value * 100) / 100;
    if (typeof value === "string" && value.trim().toUpperCase() === "UNKNOWN") return null;
    fail(name, `is neither a number nor UNKNOWN (${JSON.stringify(value ?? null)})`);
    return null;
  };
  const text = (name: CosName, required: boolean): string | number | null => {
    const value = values[name];
    if (typeof value === "string" && SHEET_ERROR.test(value.trim())) {
      fail(name, `holds a Sheet error (${value})`);
      return null;
    }
    if (value === null || value === undefined || value === "") {
      if (required) fail(name, "is empty");
      return null;
    }
    return typeof value === "boolean" ? String(value) : value;
  };

  const cycleStart = date("cos_cycle_start");
  const cycleEnd = date("cos_cycle_end");
  const nextPayday = date("cos_next_payday");
  const cashNow = money("cos_cash_now");
  const toPay = money("cos_to_pay");
  const free = money("cos_free");
  const perDay = money("cos_per_day");
  const holdback = money("cos_holdback");
  const revision = text("cos_revision", true);
  const lastUpdate = text("cos_last_update", false);
  const lastNote = text("cos_last_note", false);

  if (!bad.length) {
    const endPlusOne = serialToIso(Math.floor(values.cos_cycle_end as number) + 1);
    if (cycleStart > cycleEnd) fail("cos_cycle_start", `is after cos_cycle_end (${cycleStart} > ${cycleEnd})`);
    if (nextPayday !== endPlusOne) {
      fail("cos_next_payday", `must be the day after cos_cycle_end (${endPlusOne}), found ${nextPayday}`);
    }
  }
  if (bad.length) throw new CosUnreadableError([...new Set(bad)], problems.join("; "));

  return { cycleStart, cycleEnd, nextPayday, cashNow, toPay, free, perDay, holdback, revision: String(revision), lastUpdate, lastNote };
}

/** Reads the eleven names in one request. Throws CosUnreadableError on any problem. */
export async function readCos(client: Client, spreadsheetId: string): Promise<Cos> {
  let ranges: sheets_v4.Schema$ValueRange[];
  try {
    const response = await client.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: [...COS_NAMES],
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "SERIAL_NUMBER",
    });
    ranges = response.data.valueRanges ?? [];
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Google names the first range it cannot parse; keep that in the message.
    const named = COS_NAMES.filter((name) => message.includes(name));
    throw new CosUnreadableError(named.length ? [...named] : [...COS_NAMES], message);
  }
  if (ranges.length !== COS_NAMES.length) {
    throw new CosUnreadableError([...COS_NAMES], `expected ${COS_NAMES.length} values, got ${ranges.length}`);
  }
  const values = Object.fromEntries(COS_NAMES.map((name, index) => [name, single(ranges[index])])) as Record<CosName, Cell>;
  return parseCos(values);
}
