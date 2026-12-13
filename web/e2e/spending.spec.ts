import { expect, test } from "@playwright/test";

// Demo mode (playwright.config.ts): synthetic fixtures, no Google, no Redis.

test("Transactions renders one h1 and no horizontal scroll at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/spending", { waitUntil: "networkidle" });
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Transactions");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("changing the segment changes the period label and the URL", async ({ page }) => {
  await page.goto("/spending", { waitUntil: "networkidle" });
  const label = page.getByTestId("period-label");
  const before = (await label.textContent()) ?? "";
  await page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Year" }).click();
  await expect(label).not.toHaveText(before);
  await expect(label).toContainText(/\d{4}/);
  await expect(page).toHaveURL(/view=year/);
});

test("scrubbing the chart swaps the readout to the scrubbed bar", async ({ page }) => {
  await page.goto("/spending?view=month", { waitUntil: "networkidle" });
  const card = page.getByRole("region", { name: "Spending per period" });
  await expect(card.getByText("Average", { exact: true })).toBeVisible();
  const slider = card.getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw new Error("chart has no box");
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6);
  await expect(card.getByText("Day total")).toBeVisible();
  await expect(card.getByText("Average", { exact: true })).toHaveCount(0);
});

test("searching narrows the full list", async ({ page }) => {
  await page.goto("/spending", { waitUntil: "networkidle" });
  const list = page.getByRole("region", { name: "All transactions" });
  const rows = list.getByRole("button", { name: /Edit/ });
  const before = await rows.count();
  expect(before).toBeGreaterThan(1);
  await page.getByRole("searchbox", { name: "Search transactions" }).fill("salary");
  await expect.poll(() => rows.count()).toBeLessThan(before);
  await expect(list.getByText(/salary/i).first()).toBeVisible();
});

test("opening a row shows the edit sheet and Esc returns focus to it", async ({ page }) => {
  await page.goto("/spending", { waitUntil: "networkidle" });
  const row = page.getByRole("region", { name: "All transactions" }).getByRole("button", { name: /Edit/ }).first();
  await row.scrollIntoViewIfNeeded();
  await row.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Amount (€)")).not.toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Save with verification" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(row).toBeFocused();
});
