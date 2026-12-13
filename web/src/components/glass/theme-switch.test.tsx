import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ThemeSwitch } from "@/components/glass/theme-switch";

afterEach(() => document.documentElement.removeAttribute("data-theme"));

describe("ThemeSwitch", () => {
  it("applies the chosen theme to <html> and the cookie", async () => {
    render(<ThemeSwitch initial="system" />);
    expect(screen.getByRole("button", { name: "Device" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.cookie).toContain("theme=dark");
    await userEvent.click(screen.getByRole("button", { name: "Device" }));
    expect(document.documentElement).not.toHaveAttribute("data-theme");
  });
});
