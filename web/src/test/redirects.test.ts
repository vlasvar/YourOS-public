import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig, { LEGACY_REDIRECTS } from "../../next.config";

const EXPECTED: Record<string, string> = {
  "/finance": "/spending",
  "/bills": "/obligations?tab=paid",
  "/budget": "/browse/budget",
  "/browse/2027": "/browse/budget",
  "/debt": "/browse/debt",
  "/insurance": "/browse/insurance",
  "/plans": "/browse/goals",
  "/leases": "/browse/leases",
  "/more": "/browse",
  "/browse/attention": "/browse",
};

describe("legacy redirects", () => {
  it("are permanent and map every old URL to its new screen", async () => {
    const rules = await nextConfig.redirects!();
    expect(rules.every((r) => r.permanent === true)).toBe(true);
    expect(Object.fromEntries(rules.map((r) => [r.source, r.destination]))).toEqual(EXPECTED);
    expect(LEGACY_REDIRECTS).toHaveLength(Object.keys(EXPECTED).length);
  });

  it("point at routes that exist as pages", () => {
    for (const destination of Object.values(EXPECTED)) {
      const route = destination.split("?")[0];
      const dir = route === "/" ? "" : route;
      const page = path.join(process.cwd(), "src/app/(command-center)", dir, "page.tsx");
      expect(existsSync(page), `${destination} -> ${page}`).toBe(true);
    }
  });

  it("no old page is left behind to shadow a redirect", () => {
    for (const source of Object.keys(EXPECTED)) {
      expect(existsSync(path.join(process.cwd(), "src/app/(command-center)", source, "page.tsx")), source).toBe(false);
    }
  });
});
