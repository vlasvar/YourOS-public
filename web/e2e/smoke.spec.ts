import { expect, test, type ConsoleMessage } from "@playwright/test";

// Edit this list when routes are added or renamed. Demo mode serves every one
// of them from synthetic fixtures; nothing here talks to Google or Redis.
const ROUTES: string[] = [
  "/",
  "/dev/glass",
  "/spending",
  "/obligations",
  "/browse",
  "/browse/accounts",
  "/browse/debt",
  "/browse/insurance",
  "/browse/budget",
  "/browse/goals",
  "/browse/investments",
  "/browse/nutrition",
  "/browse/leases",
  "/browse/documents",
];

for (const route of ROUTES) {
  test(`smoke ${route}`, async ({ page }, testInfo) => {
    const problems: string[] = [];
    page.on("console", (message: ConsoleMessage) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400) problems.push(`http ${res.status()}: ${res.url()}`);
    });
    page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));

    const response = await page.goto(route, { waitUntil: "networkidle" });
    expect(response?.status(), "HTTP status").toBe(200);

    // The route error boundary still answers 200, so look for it explicitly.
    await expect(page.getByText("The data isn't available"), "route error boundary").toHaveCount(0);

    await expect(page.locator("h1:visible"), "exactly one visible h1").toHaveCount(1);

    // No horizontal scroll at phone width (checked on every project).
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth, `horizontal scroll at 390px on ${testInfo.project.name}`).toBeLessThanOrEqual(overflow.clientWidth);

    expect(problems, "console and page errors").toEqual([]);
  });
}

// Legacy route names: permanent redirects onto the glass screens.
const REDIRECTS: Array<[string, string, string]> = [
  ["/finance", "/spending", ""],
  ["/bills", "/obligations", "?tab=paid"],
  ["/budget", "/browse/budget", ""],
  ["/browse/2027", "/browse/budget", ""],
  ["/debt", "/browse/debt", ""],
  ["/insurance", "/browse/insurance", ""],
  ["/plans", "/browse/goals", ""],
  ["/leases", "/browse/leases", ""],
  ["/more", "/browse", ""],
];

for (const [from, to, search] of REDIRECTS) {
  test(`redirect ${from} -> ${to}${search}`, async ({ page, request }) => {
    const raw = await request.get(from, { maxRedirects: 0 });
    expect(raw.status(), "permanent redirect").toBe(308);
    expect(raw.headers()["location"]).toContain(`${to}${search}`);

    const response = await page.goto(from, { waitUntil: "networkidle" });
    expect(response?.status(), "HTTP status after redirect").toBe(200);
    const url = new URL(page.url());
    expect(url.pathname).toBe(to);
    expect(url.search).toBe(search);
    await expect(page.locator("h1:visible"), "exactly one visible h1").toHaveCount(1);
  });
}

test("PWA manifest and icons are served", async ({ request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  const body = await manifest.json();
  expect(body.name).toBe("YourOS");
  expect(body.display).toBe("standalone");
  for (const icon of body.icons as Array<{ src: string }>) {
    expect((await request.get(icon.src)).status(), icon.src).toBe(200);
  }
  expect((await request.get("/favicon.ico")).status()).toBe(200);
});

test("unknown URL shows the not-found page", async ({ page }) => {
  const response = await page.goto("/ayto-den-yparxei");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("Page not found").first()).toBeVisible();
});
