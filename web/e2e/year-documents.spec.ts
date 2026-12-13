import { expect, test, type Page } from "@playwright/test";

// Demo mode (playwright.config.ts): synthetic fixtures, no Google, no Redis.

async function expectOneH1NoHScroll(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const [route, h1] of [
  ["/browse/documents", "Documents & statements"],
] as const) {
  test(`${route} renders with one h1 and no horizontal scroll at 390px`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route, { waitUntil: "networkidle" });
    await expectOneH1NoHScroll(page, h1);
  });
}

test("the documents page lists files and the recheck button shows its result", async ({ page }) => {
  await page.goto("/browse/documents", { waitUntil: "networkidle" });
  const list = page.getByRole("list", { name: /Statements/ });
  await expect(list.getByRole("listitem").first()).toContainText("STATEMENT");
  await expect(page.getByRole("list", { name: "Statement per working day" }).getByRole("listitem").first()).toBeAttached();
  await page.getByRole("button", { name: "Check now" }).click();
  // Either the folder's freshness sentence or the 30 s cooldown (the demo cooldown is shared with the home screen's test).
  await expect(page.getByRole("status").filter({ hasText: /statement|Try again in 30 δευτερόλεπτα/ })).toBeVisible();
});
