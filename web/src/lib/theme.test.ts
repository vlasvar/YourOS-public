import { afterEach, describe, expect, it, vi } from "vitest";

const cookieValue = vi.hoisted(() => ({ current: undefined as string | undefined }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "theme" && cookieValue.current !== undefined ? { name, value: cookieValue.current } : undefined),
  }),
}));

import {
  applyThemePreference,
  parseThemePreference,
  readThemeAttribute,
  readThemePreference,
  themeAttribute,
  themeCookieString,
  themeFromCookieHeader,
} from "@/lib/theme";

afterEach(() => {
  cookieValue.current = undefined;
  document.documentElement.removeAttribute("data-theme");
});

describe("theme preference", () => {
  it("parses known values and falls back to system", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference(" DARK ")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference("sepia")).toBe("system");
    expect(parseThemePreference(undefined)).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
  });

  it("maps system to no data-theme attribute", () => {
    expect(themeAttribute("light")).toBe("light");
    expect(themeAttribute("dark")).toBe("dark");
    expect(themeAttribute("system")).toBeUndefined();
  });

  it("serialises a long-lived lax cookie at the site root", () => {
    expect(themeCookieString("dark")).toBe("theme=dark; Path=/; Max-Age=31536000; SameSite=Lax");
  });

  it("reads the preference from a raw Cookie header", () => {
    expect(themeFromCookieHeader("a=1; theme=light; b=2")).toBe("light");
    expect(themeFromCookieHeader("theme=nope")).toBe("system");
    expect(themeFromCookieHeader("xtheme=dark")).toBe("system");
    expect(themeFromCookieHeader(null)).toBe("system");
  });

  it("reads the request cookie on the server", async () => {
    cookieValue.current = "dark";
    expect(await readThemePreference()).toBe("dark");
    expect(await readThemeAttribute()).toBe("dark");

    cookieValue.current = "system";
    expect(await readThemeAttribute()).toBeUndefined();

    cookieValue.current = undefined;
    expect(await readThemePreference()).toBe("system");
  });

  it("applies a preference to <html> on the client", () => {
    applyThemePreference("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.cookie).toContain("theme=light");

    applyThemePreference("system");
    expect(document.documentElement).not.toHaveAttribute("data-theme");
    expect(document.cookie).toContain("theme=system");
  });
});
