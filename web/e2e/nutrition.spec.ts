import { expect, test } from "@playwright/test";

// Demo mode: the synthetic Nutrition rows (src/lib/insights/demo-fixtures.ts).
test("nutrition: one h1, no horizontal scroll at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/browse/nutrition", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Nutrition" })).toBeVisible();
  const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  expect(o.s).toBeLessThanOrEqual(o.c);
});

test("scrubbing the chart changes the readout; the weight chart is drawn", async ({ page }) => {
  await page.goto("/browse/nutrition", { waitUntil: "networkidle" });
  const label = page.getByTestId("nutrition-readout-label");
  const before = await label.textContent();
  await page.getByRole("slider").focus();
  await page.keyboard.press("Home");
  await expect(label).not.toHaveText(before ?? "");
  await expect(page.getByRole("img", { name: /^Weight\./ })).toBeVisible();
});
