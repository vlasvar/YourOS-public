import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Step 7 (28/11/2026): the interface is English only. Greek may appear in the app's source only where it IS Sheet
 * data: headers it reads, patterns that match Greek item names, the stamps it writes into Sheet notes, and demo
 * data that imitates the Sheet. Everything else (navigation, headings, buttons, banners, errors, labels) is English.
 * Numbers and dates stay European (see lib/locale.ts).
 */
const SRC = join(__dirname, "..");
const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;

/** Whole files that are Sheet data. */
const SHEET_DATA_FILES: Record<string, string> = {
  "lib/sheets/write-guard.ts": "the Sheet's Greek column headers, checked before every write",
  "lib/bill-intake/provider-rules.ts": "markers that recognise Greek providers in e-mails",
  "lib/bill-intake/gmail-client.ts": "Gmail search terms for Greek providers",
  "lib/finance/schema.ts": "the Greek column name of the property register",
  "lib/finance/fixtures.ts": "demo data that imitates the Sheet",
  "lib/properties-fixtures.ts": "demo data that imitates the Sheet",
  "lib/insights/demo-fixtures.ts": "demo data that imitates the Sheet (including its Greek nutrition headers)",
};

/** Single lines that are Sheet data: what the app writes into Sheet notes, and words it matches in Sheet text. */
const SHEET_DATA_LINES: Record<string, RegExp> = {
  "app/actions/daily.ts": /Εξοφλήθηκε|Εισπράχθηκε|με ποσό|ποσό|προϋπ\.|άγνωστο|Εκκρεμεί μόνο|με δήλωση χρήστη|\bστις\b/,
  "lib/active-register/daily-budget.ts": /— ασφάλιστρο|Συνθετικά δεδομένα/,
  "lib/obligations-model.ts": /λογαριασμος/,
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|mjs)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** Removes comments and regular-expression literals, which match Sheet data rather than show text. */
function interfaceText(source: string): string[] {
  const noBlocks = source.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "));
  return noBlocks.split("\n").map((line) =>
    line
      .replace(/(^|[^:"'`\\])\/\/.*$/, "$1")
      .replace(/\/(?:[^/\n\\]|\\.)+\/[a-z]*/g, ""));
}

describe("the interface is English", () => {
  it("has no Greek interface strings in the source", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const rel = relative(SRC, file).split("\\").join("/");
      if (rel in SHEET_DATA_FILES) continue;
      const allowed = SHEET_DATA_LINES[rel];
      interfaceText(readFileSync(file, "utf8")).forEach((line, index) => {
        if (GREEK.test(line) && !(allowed && allowed.test(line))) offenders.push(`${rel}:${index + 1}  ${line.trim().slice(0, 120)}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("keeps the Sheet-data exceptions short and justified", () => {
    expect(Object.keys(SHEET_DATA_FILES).length).toBeLessThanOrEqual(8);
    for (const reason of Object.values(SHEET_DATA_FILES)) expect(reason.length).toBeGreaterThan(10);
  });

  it("declares the page language as English", () => {
    expect(readFileSync(join(SRC, "app", "layout.tsx"), "utf8")).toContain('lang="en"');
    expect(readFileSync(join(SRC, "app", "manifest.ts"), "utf8")).toContain('lang: "en"');
  });

  it("really scans: the Sheet-data files do contain Greek (the test is not vacuous)", () => {
    const withGreek = Object.keys(SHEET_DATA_FILES).filter((rel) => GREEK.test(readFileSync(join(SRC, rel), "utf8")));
    expect(withGreek.length).toBeGreaterThan(3);
  });
});
