import { expect, test } from "@playwright/test";

// Demo mode: the synthetic DEMO-* portfolio (src/lib/insights/demo-fixtures.ts).
test("investments: one h1, no horizontal scroll at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/browse/investments", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1:visible")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Investments" })).toBeVisible();
  const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
  expect(o.s).toBeLessThanOrEqual(o.c);
});

test("scrubbing the chart changes the readout", async ({ page }) => {
  await page.goto("/browse/investments", { waitUntil: "networkidle" });
  const slider = page.getByRole("slider");
  await slider.focus();
  const label = page.getByTestId("invest-readout-label");
  const before = await label.textContent();
  await page.keyboard.press("Home");
  await expect(label).not.toHaveText(before ?? "");
});

test("a position opens its sheet and Esc returns focus to the row", async ({ page }) => {
  await page.goto("/browse/investments", { waitUntil: "networkidle" });
  const row = page.getByRole("button", { name: /DEMO-ETF/ });
  await row.click();
  const dialog = page.getByRole("dialog", { name: "DEMO-ETF" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Demo Broker");
  await expect(dialog.getByRole("table")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(row).toBeFocused();
});
