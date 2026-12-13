import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppFrame, isActivePath, type AppNavItem } from "@/components/glass/app-frame";

const nav: AppNavItem[] = [
  { href: "/", label: "Summary", icon: <svg /> },
  { href: "/spending", label: "Spending", icon: <svg />, color: "spend" },
  { href: "/insights", label: "Trends", icon: <svg />, inTabBar: false },
  { href: "/obligations", label: "Obligations", icon: <svg />, group: "Categories" },
];

describe("AppFrame", () => {
  it("renders the sidebar, the phone tab bar and the main landmark", () => {
    render(<AppFrame nav={nav} currentPath="/spending/day">Περιεχόμενο</AppFrame>);
    const side = screen.getByRole("navigation", { name: "Sections" });
    const tabs = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(side).getAllByRole("link")).toHaveLength(4);
    expect(within(tabs).getAllByRole("link")).toHaveLength(3); // Trends is sidebar-only
    expect(within(side).getByText("Categories")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("Περιεχόμενο");
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#glass-main");
  });

  it("marks the active section in both navigations", () => {
    render(<AppFrame nav={nav} currentPath="/spending/day">x</AppFrame>);
    const active = screen.getAllByRole("link", { name: "Spending" });
    expect(active).toHaveLength(2);
    expect(active.every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
    expect(screen.getAllByRole("link", { name: "Summary" }).every((link) => !link.hasAttribute("aria-current"))).toBe(true);
  });

  it("matches the home path exactly and nested paths by prefix", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/", "/spending")).toBe(false);
    expect(isActivePath("/spending", "/spending/2026-11")).toBe(true);
    expect(isActivePath("/spend", "/spending")).toBe(false);
  });
});
