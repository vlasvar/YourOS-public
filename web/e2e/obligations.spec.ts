import { expect, test } from "@playwright/test";

// Demo mode (playwright.config.ts): synthetic fixtures, no Google, no Redis.

test("renders one h1 and does not scroll sideways", async ({ page }) => {
  await page.goto("/obligations", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Obligations" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("?tab=next opens on the next-cycle tab", async ({ page }) => {
  await page.goto("/obligations?tab=next", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Next cycle" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "This cycle" }).click();
  await expect(page.getByRole("button", { name: "This cycle" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/tab=this/);
});

test("ticking an open item in demo mode confirms and shows the success state", async ({ page }) => {
  await page.goto("/obligations", { waitUntil: "networkidle" });
  const tick = page.locator('button[data-tick-kind="confirm"]').first();
  await tick.scrollIntoViewIfNeeded();
  const name = ((await tick.getAttribute("aria-label")) ?? "").replace(/^Paid /, "");
  await tick.click();
  const dialog = page.getByRole("dialog", { name: "Paid" });
  await expect(dialog).toContainText(name);
  await dialog.getByRole("button", { name: "Yes, paid" }).click();
  await expect(page.getByText("Paid ✓")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Paid ${name}` })).toHaveCount(0);
});

test("the paid tab lists history grouped by month", async ({ page }) => {
  await page.goto("/obligations?tab=paid", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Paid", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Payment history" })).toBeVisible();
  await expect(page.getByText("Streamly subscription")).toBeVisible();
});

test("mark-paid in demo mode finds the Schedule row and toasts the read-back", async ({ page }) => {
  await page.goto("/obligations", { waitUntil: "networkidle" });
  const tick = page.locator('button[data-tick-kind="form"]').first();
  await tick.scrollIntoViewIfNeeded();
  const name = ((await tick.getAttribute("aria-label")) ?? "").replace(/^Paid /, "");
  await tick.click();
  const dialog = page.getByRole("dialog", { name: "Paid" });
  await expect(dialog).toContainText(name);
  await dialog.getByLabel("Payment account").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Record payment" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "was recorded as paid" })).toContainText(`“${name}”`);
  await expect(page.getByText(/does not βρέθηκε|not found/i)).toHaveCount(0);
});

test("the header is the shared PageHeader with the Quick Add +, not the avatar hero", async ({ page }) => {
  await page.goto("/obligations", { waitUntil: "networkidle" });
  await expect(page.locator("header").filter({ has: page.getByRole("heading", { level: 1 }) }).getByRole("button", { name: "Quick add" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Alex" })).toHaveCount(0);
});

test("the next-cycle tab lists the recurring lines projected from this cycle, without income", async ({ page }) => {
  await page.goto("/obligations?tab=next", { waitUntil: "networkidle" });
  for (const name of ["Mortgage", "Family contribution", "Fuel", "Tolls", "Tax office instalment", "Appliance instalment 2/2", "Orbit Moto cover instalment"]) {
    await expect(page.getByText(name, { exact: true })).toHaveCount(1);
  }
  // the two hand-entered rows appear once each, as registered
  await expect(page.getByText("Road tax (synthetic)", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Aegis Home Insurance instalment", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Projected from the current cycle").first()).toBeVisible();
  await expect(page.getByText("Registered").first()).toBeVisible();
  await expect(page.getByText(/Synthetic Payroll|υποστήριξη of γονέα/)).toHaveCount(0);
  await expect(page.getByText(/\+ 1 with an unknown amount/).first()).toBeVisible();
});

test("the paid tab never lists income", async ({ page }) => {
  await page.goto("/obligations?tab=paid", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Payment history" })).toBeVisible();
  await expect(page.getByText(/Synthetic Payroll|υποστήριξη of γονέα/)).toHaveCount(0);
  await expect(page.getByText("Harbor Bank card minimum")).toHaveCount(0);
});

test("From e-mail shows only the recent candidates", async ({ page }) => {
  await page.goto("/obligations", { waitUntil: "networkidle" });
  const pending = page.getByRole("list", { name: "On hold approval" });
  await expect(pending.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("Aegis premium notice")).toHaveCount(0);
  await expect(page.getByText("City Water notice")).toHaveCount(0);
});
