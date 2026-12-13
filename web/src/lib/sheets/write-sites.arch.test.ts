import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * workbook write policy: one guard for every write site.
 * No file except the guard may call a Sheets write method.
 */
const SRC = join(__dirname, "..", "..");
const GUARD = ["lib", "sheets", "write-guard.ts"].join(sep);
const WRITE_CALLS =
  /\bvalues\s*\.\s*(update|append|batchUpdate|clear|batchClear|batchUpdateByDataFilter)\b|spreadsheets\s*\.\s*batchUpdate\b|\.copyTo\s*\(|\bappendDimension\b|\bupdateCells\b|\bcopyPaste\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx|mjs)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("every Sheets write goes through the write guard", () => {
  it("finds no raw write call outside write-guard.ts", () => {
    const offenders = sourceFiles(SRC)
      .map((file) => relative(SRC, file))
      .filter((file) => file !== GUARD)
      .filter((file) => WRITE_CALLS.test(readFileSync(join(SRC, file), "utf8")));
    expect(offenders).toEqual([]);
  });

  it("does find the calls inside the guard (the scan is not vacuous)", () => {
    expect(WRITE_CALLS.test(readFileSync(join(SRC, GUARD), "utf8"))).toBe(true);
  });
});
