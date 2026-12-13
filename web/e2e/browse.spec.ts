import { expect, test } from "@playwright/test";

// Demo mode (playwright.config.ts): synthetic fixtures, no Google, no Redis.
const ROUTES = ["/browse", "/browse/accounts", "/browse/debt", "/browse/insurance", "/browse/goals", "/browse/leases"];

for (const route of ROUTES) {
  test(`browse ${route}: one h1, no horizontal scroll at 390px`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto(route, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1:visible")).toHaveCount(1);
    const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  });
}

test("a category row on /browse opens that category", async ({ page }) => {
  await page.goto("/browse", { waitUntil: "networkidle" });
  await page.getByRole("main").getByRole("link", { name: /Loans & cards/ }).click();
  await expect(page).toHaveURL(/\/browse\/debt$/);
  await expect(page.getByRole("heading", { level: 1, name: "Loans & cards" })).toBeVisible();
});

test("opening a record shows the detail sheet and Esc returns focus to the row", async ({ page }) => {
  await page.goto("/browse/insurance", { waitUntil: "networkidle" });
  const row = page.getByRole("button", { name: /Home protection/ });
  await row.click();
  const dialog = page.getByRole("dialog", { name: "Home protection" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Demo Insurer");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(row).toBeFocused();
});

test("editing a policy switches the same sheet to the edit form and saves with a read-back", async ({ page }) => {
  await page.goto("/browse/insurance", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Home protection/ }).click();
  await page.getByRole("dialog", { name: "Home protection" }).getByRole("button", { name: "Edit" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  const dialog = page.getByRole("dialog", { name: "Edit · Home protection" });
  await expect(dialog.getByLabel("Insurer")).toHaveValue(/Demo Insurer/);
  await dialog.getByRole("button", { name: "Save with verification" }).click();
  await expect(dialog.getByRole("status")).toContainText("Saved and verified in the sheet");
  await dialog.getByRole("button", { name: /Details/ }).click();
  await expect(page.getByRole("dialog", { name: "Home protection" })).toBeVisible();
});

test("sub-screens share one header: back link, one h1, the + and no avatar", async ({ page }) => {
  for (const route of ["/browse/accounts", "/browse/documents"]) {
    await page.goto(route, { waitUntil: "networkidle" });
    const header = page.locator("header").filter({ has: page.getByRole("heading", { level: 1 }) });
    await expect(header.getByRole("link", { name: /Browse/ })).toHaveAttribute("href", "/browse");
    await expect(header.getByRole("button", { name: "Quick add" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Alex" })).toHaveCount(0);
  }
});

test("the Reference wallet sheet is wide and shows the monthly reference wallet totals", async ({ page }) => {
  await page.goto("/browse/accounts", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Reference wallet/ }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Reference payments by month" })).toBeVisible();
  await expect(dialog.getByText(/For information only/)).toBeVisible();
  const overflow = await dialog.evaluate((d) => d.scrollWidth - d.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await dialog.boundingBox();
  const vw = page.viewportSize()!.width;
  if (vw >= 900) expect(box!.width).toBeGreaterThan(900);
  else expect(box!.width).toBeGreaterThanOrEqual(vw - 34);
});
