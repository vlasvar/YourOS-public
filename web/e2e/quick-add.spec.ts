import { expect, test } from "@playwright/test";

// Demo mode (playwright.config.ts): synthetic fixtures, no Google, no Redis.
// Writes go to the in-memory fake repository behind the existing Server Actions.

test("the + in the header opens Quick Add with six tiles; Escape closes it and focus returns", async ({ page }) => {
  await page.goto("/spending", { waitUntil: "networkidle" });
  const plus = page.locator("header").filter({ has: page.getByRole("heading", { level: 1 }) }).getByRole("button", { name: "Quick add" });
  await expect(plus).toBeVisible();
  await plus.click();
  const dialog = page.getByRole("dialog", { name: "Quick add" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Record type" }).getByRole("button")).toHaveCount(6);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(plus).toBeFocused();
});

test("there is no floating + covering the content any more", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  // One Quick add button, and it is the one in the page header, not a floating + over the content.
  await expect(page.getByRole("button", { name: "Quick add" })).toHaveCount(1);
  await expect(page.locator("header").getByRole("button", { name: "Quick add" })).toHaveCount(1);
});

test("a transaction with missing fields shows errors and saves nothing", async ({ page }) => {
  await page.goto("/browse", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Quick add" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Transaction/ }).click();
  const dialog = page.getByRole("dialog", { name: "New transaction" });
  await expect(dialog.getByLabel("Amount (€)")).toBeFocused();
  await dialog.getByRole("button", { name: "Save with verification" }).click();
  await expect(dialog.getByText("Enter the amount.")).toBeVisible();
  await expect(dialog.getByText("Fill in the description.")).toBeVisible();
  await expect(dialog).toBeVisible();
});

test("a valid transaction saves in demo mode, closes the sheet and toasts the read-back", async ({ page }, testInfo) => {
  await page.goto("/spending", { waitUntil: "networkidle" });
  const plus = page.getByRole("button", { name: "Quick add" });
  await plus.click();
  await page.getByRole("dialog").getByRole("button", { name: /^Transaction/ }).click();
  const dialog = page.getByRole("dialog", { name: "New transaction" });
  const name = `E2E καφές ${testInfo.project.name} ${Date.now()}`;
  await dialog.getByLabel("Amount (€)").fill("3.40");
  await dialog.getByLabel("Description").fill(name);
  const account = dialog.getByLabel("Account", { exact: true });
  await expect(account.locator("option")).not.toHaveCount(1);
  await account.selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Save with verification" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: name })).toContainText(/Saved · “.+” €3,40 · row \d+ confirmed/);
  await expect(plus).toBeFocused();
});

test("a bank-account balance update goes through saveAccount and toasts the read-back", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Quick add" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Bank account/ }).click();
  const dialog = page.getByRole("dialog", { name: "Account balance" });
  await dialog.getByLabel("Account", { exact: true }).selectOption({ label: "Demo Current" });
  await dialog.getByLabel("Confirmed balance (€)").fill("1840.55");
  await dialog.getByRole("button", { name: "Save with verification" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Demo Current" })).toContainText("1.840,55");
});
