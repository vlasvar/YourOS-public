import { expect, test } from "@playwright/test";

// Demo mode (playwright.config.ts): synthetic fixtures, no Google, no Redis.

test("scrubbing the home chart swaps the readout to the scrubbed bar", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const card = page.getByRole("region", { name: "Spending per day" });
  await expect(card.getByText("Average", { exact: true })).toBeVisible();
  const slider = card.getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw new Error("chart has no box");
  const before = await slider.getAttribute("aria-valuetext");
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.6);
  await expect(card.getByText("Day total")).toBeVisible();
  await expect(card.getByText("Average", { exact: true })).toHaveCount(0);
  await expect(slider).not.toHaveAttribute("aria-valuetext", before ?? "");
  // The Έξοδα pin follows the scrubbed day.
  const label = (await slider.getAttribute("aria-valuetext")) ?? "";
  const dayNumber = /(\d{1,2}) /.exec(label.replace(/^Today, /, ""))?.[1];
  expect(dayNumber).toBeTruthy();
  await expect(page.locator("#pin-spent")).toContainText(`${dayNumber} `);
});

test("ticking an obligation in demo mode confirms and shows the success state", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const paidToggle = page.getByRole("button", { name: /^Paid \(\d+\)/ });
  const paidBefore = Number(/\((\d+)\)/.exec((await paidToggle.textContent()) ?? "")?.[1]);
  const tick = page.getByRole("button", { name: /^Paid / }).first();
  const name = ((await tick.getAttribute("aria-label")) ?? "").replace(/^Paid /, "");
  await tick.scrollIntoViewIfNeeded();
  await tick.click();
  const dialog = page.getByRole("dialog", { name: "Paid" });
  await expect(dialog).toContainText(name);
  await dialog.getByRole("button", { name: "Yes, paid" }).click();
  await expect(page.getByText("Paid ✓")).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(paidToggle).toContainText(`Paid (${paidBefore + 1})`);
  await paidToggle.click();
  await expect(page.getByRole("button", { name: `Paid ${name}` })).toHaveAttribute("aria-pressed", "true");
});

test("home pins deep-link into Transactions and the next-cycle sheet links to Obligations", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("#pin-available")).toHaveAttribute("href", "/spending?view=cycle");
  await expect(page.locator("#pin-spent")).toHaveAttribute("href", "/spending?view=week");
  await expect(page.locator("#pin-count")).toHaveAttribute("href", "/spending?view=week&metric=count");
  await expect(page.locator("#pin-max")).toHaveAttribute("href", /\/spending\?day=\d{4}-\d{2}-\d{2}$/);
  await page.locator("#pin-count").click();
  await expect(page).toHaveURL(/\/spending\?view=week&metric=count/);
  await expect(page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Obligations of the next cycle/ }).click();
  await page.getByRole("dialog").getByRole("link", { name: /All obligations/ }).click();
  await expect(page).toHaveURL(/\/obligations\?tab=next/);
});

test("the period control fits at 360px without truncation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/spending", { waitUntil: "networkidle" });
  const buttons = page.getByRole("group", { name: "Period" }).getByRole("button");
  await expect(buttons).toHaveCount(5);
  for (const b of await buttons.all()) {
    // The visible label (the short one at this width) must fit inside its segment.
    const fits = await b.evaluate((el) => {
      const label = [...el.querySelectorAll("span")].find((s) => getComputedStyle(s).display !== "none") ?? el;
      return label.getBoundingClientRect().width <= el.getBoundingClientRect().width;
    });
    expect(fits).toBe(true);
  }
});

test("Edit hides and reorders the home pins and remembers it in the pins cookie", async ({ page, context }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const edit = page.getByRole("button", { name: "Edit", exact: true });
  await edit.click();
  const dialog = page.getByRole("dialog", { name: "Pinned" });
  await dialog.getByRole("switch", { name: "Spending" }).click();
  await dialog.getByRole("button", { name: "Move down: Available" }).click();
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
  await expect(page.locator("#pin-spent")).toHaveCount(0);
  const ids = await page.getByRole("region", { name: "Pinned" }).locator("[id^=pin-]").evaluateAll((els) => els.map((e) => e.id));
  expect(ids.slice(0, 2)).toEqual(["pin-perday", "pin-available"]);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("#pin-spent")).toHaveCount(0);
  expect((await context.cookies()).find((c) => c.name === "pins")?.value).toContain("-spent");
});

test("the home next-cycle row shows the same total and lines as the obligations next tab", async ({ page }) => {
  await page.goto("/obligations?tab=next", { waitUntil: "networkidle" });
  const tabTotal = ((await page.getByTestId("head-total").textContent()) ?? "").trim();
  expect(tabTotal).toMatch(/\d/);
  await page.goto("/", { waitUntil: "networkidle" });
  const row = page.getByRole("button", { name: /Obligations of the next cycle/ });
  await expect(row).toContainText(tabTotal);
  await expect(row).toContainText("+ 1 with an unknown amount");
  await row.click();
  const dialog = page.getByRole("dialog", { name: "Obligations of the next cycle" });
  await expect(dialog.getByText("Harbor Bank mortgage", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Road tax (synthetic)", { exact: true })).toHaveCount(1);
  await expect(dialog.getByText(/Synthetic Payroll|υποστήριξη of γονέα/)).toHaveCount(0);
});
