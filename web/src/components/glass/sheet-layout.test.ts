import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "src/components/glass/glass.module.css"), "utf8");
const block = (selector: string) => {
  const match = new RegExp(`(?:^|\\n)\\${selector}\\s*\\{([^}]*)\\}`).exec(css);
  return match ? match[1] : "";
};

describe("Sheet layout CSS", () => {
  it("never scrolls sideways and wraps long text in the body", () => {
    const body = block(".sheetBody");
    expect(body).toMatch(/overflow-y:\s*auto/);
    expect(body).toMatch(/overflow-x:\s*hidden/);
    expect(body).toMatch(/overflow-wrap:\s*anywhere/);
    expect(body).toMatch(/min-width:\s*0/);
  });

  it("wraps a long title and description and stays inside the viewport", () => {
    expect(block(".sheetTitle")).toMatch(/overflow-wrap:\s*anywhere/);
    expect(block(".sheetDesc")).toMatch(/overflow-wrap:\s*anywhere/);
    expect(block(".sheet")).toMatch(/max-width:\s*100vw/);
    expect(block(".sheet")).toMatch(/max-height:\s*90dvh/);
  });

  it("is a wider, taller dialog on desktop", () => {
    expect(css).toMatch(/max-height:\s*85vh/);
    expect(css).toMatch(/width:\s*min\(760px,\s*calc\(100vw - 48px\)\)/);
  });
});
