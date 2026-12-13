import { TAB_POLICIES } from "@/lib/sheets/write-guard";

/** The header row a tab has in the live Sheet, as the guard expects it. For fake Sheets clients. */
export function headerRowFor(tab: string, width = 27): (string | null)[] {
  const row: (string | null)[] = Array(width).fill(null);
  for (const [index, name] of Object.entries(TAB_POLICIES[tab].headers)) row[Number(index)] = name;
  return row;
}
