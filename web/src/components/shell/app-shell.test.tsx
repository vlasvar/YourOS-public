import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "@/components/shell/app-shell";
import { TEMPORARY_HREFS, routeHref } from "@/components/shell/nav-config";

const nav = vi.hoisted(() => ({ pathname: "/" }));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ refresh, push: vi.fn() }),
}));
vi.mock("@/components/quick-add/quick-add", () => ({ QuickAddProvider: ({ children }: { children: ReactNode }) => children }));

const TABS = ["Summary", "Transactions", "Obligations", "Browse"];
/** Sidebar order: the budget screens sit right under Obligations, above Browse. */
const SIDE_TOP = ["Summary", "Transactions", "Obligations", "Budget", "Browse"];
const CATEGORIES = [
  "Money & accounts",
  "Loans & cards",
  "Insurance",
  "Goals · Level 2",
  "Investments",
  "Nutrition",
  "Property & leases",
  "Documents & statements",
];

describe("AppShell", () => {
  beforeEach(() => {
    nav.pathname = "/";
    refresh.mockClear();
  });

  it("shows the four tabs in the phone tab bar", () => {
    render(<AppShell userName="Alex">Περιεχόμενο</AppShell>);
    const tabs = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(tabs).getAllByRole("link").map((l) => l.textContent)).toEqual(TABS);
  });

  it("shows the four tabs and the nine categories under Browse in the sidebar", () => {
    render(<AppShell userName="Alex">x</AppShell>);
    const side = screen.getByRole("navigation", { name: "Sections" });
    const labels = within(side).getAllByRole("link").map((l) => l.textContent);
    expect(labels.slice(0, SIDE_TOP.length + CATEGORIES.length)).toEqual([...SIDE_TOP, ...CATEGORIES]);
    expect(within(side).getByText("Browse", { selector: "p" })).toBeInTheDocument();
  });

  it("points every item at its own glass route", () => {
    expect(Object.keys(TEMPORARY_HREFS)).toEqual([]);
    expect(routeHref("/spending")).toBe("/spending");
    expect(routeHref("/browse/budget")).toBe("/browse/budget");
    render(<AppShell userName="Alex">x</AppShell>);
    const side = screen.getByRole("navigation", { name: "Sections" });
    expect(within(side).getByRole("link", { name: "Loans & cards" })).toHaveAttribute("href", "/browse/debt");
    expect(within(side).getByRole("link", { name: "Insurance" })).toHaveAttribute("href", "/browse/insurance");
  });

  it("marks exactly one item as current in each navigation", () => {
    nav.pathname = "/spending";
    render(<AppShell userName="Alex">x</AppShell>);
    const side = screen.getByRole("navigation", { name: "Sections" });
    const tabs = screen.getByRole("navigation", { name: "Main navigation" });
    const current = within(side).getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(current.map((l) => l.textContent)).toEqual(["Transactions"]);
    expect(within(tabs).getByRole("link", { name: "Transactions" })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getByRole("link", { name: "Summary" })).not.toHaveAttribute("aria-current");
  });

  it("keeps the user name, the theme switch and sign-out reachable", () => {
    render(<AppShell userName="Alex">x</AppShell>);
    expect(screen.getAllByText("Alex").length).toBeGreaterThan(0);
    for (const link of screen.getAllByRole("link", { name: "Sign out" })) {
      expect(link).toHaveAttribute("href", "/api/auth/signout");
    }
    expect(screen.getAllByRole("group", { name: "Appearance" }).length).toBeGreaterThan(0);
  });

  it("renders every route directly in the glass frame (no legacy canvas any more)", () => {
    nav.pathname = "/ayto-den-yparxei";
    const { container } = render(<AppShell userName="Alex">page</AppShell>);
    expect(container.querySelector("[data-legacy-canvas]")).toBeNull();
    expect(container.querySelector("[data-glass-frame]")).toHaveTextContent("page");
  });

  it("auto-refreshes the home screen every 60 s while visible", () => {
    vi.useFakeTimers();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    const { unmount } = render(<AppShell userName="Alex">x</AppShell>);
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledTimes(2);
    unmount();
    vi.useRealTimers();
  });
});
