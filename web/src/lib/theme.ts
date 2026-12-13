/**
 * Theme preference stored in the `theme` cookie (`light | dark | system`).
 *
 * The root layout reads it on the server and renders
 * `<html data-theme={themeAttribute(pref)}>`, so the first paint already has
 * the right colours. `system` (or a missing / unknown cookie) renders no
 * attribute, and globals.css follows `prefers-color-scheme`.
 *
 * This module is safe to import from client components: the server-only
 * `next/headers` import happens lazily inside `readThemePreference`.
 */

export const THEME_COOKIE = "theme";

export const THEME_PREFERENCES = ["light", "dark", "system"] as const;

export type ThemePreference = (typeof THEME_PREFERENCES)[number];

/** Value for the `data-theme` attribute; `undefined` means "omit it". */
export type ThemeAttribute = "light" | "dark" | undefined;

/** One year, in seconds. */
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (THEME_PREFERENCES as readonly string[]).includes(value);
}

/** Parses a raw cookie value. Anything unexpected falls back to `system`. */
export function parseThemePreference(value: string | null | undefined): ThemePreference {
  const trimmed = value?.trim().toLowerCase();
  return isThemePreference(trimmed) ? trimmed : "system";
}

/** Maps a preference to the `data-theme` attribute value. */
export function themeAttribute(preference: ThemePreference): ThemeAttribute {
  return preference === "system" ? undefined : preference;
}

/**
 * A `document.cookie` assignment string for the given preference, for a
 * client-side theme switch (`document.cookie = themeCookieString("dark")`).
 */
export function themeCookieString(preference: ThemePreference): string {
  return `${THEME_COOKIE}=${preference}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax`;
}

/** Reads the preference from a raw `Cookie` header (route handlers, tests). */
export function themeFromCookieHeader(header: string | null | undefined): ThemePreference {
  if (!header) return "system";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === THEME_COOKIE) {
      return parseThemePreference(decodeURIComponent(part.slice(index + 1)));
    }
  }
  return "system";
}

/** Server components only: reads the `theme` cookie of the current request. */
export async function readThemePreference(): Promise<ThemePreference> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  return parseThemePreference(store.get(THEME_COOKIE)?.value);
}

/**
 * Server components only: the `data-theme` value for `<html>`.
 *
 * ```tsx
 * const theme = await readThemeAttribute();
 * return <html lang="en" data-theme={theme}>…</html>;
 * ```
 */
export async function readThemeAttribute(): Promise<ThemeAttribute> {
  return themeAttribute(await readThemePreference());
}

/**
 * Client only: applies a preference immediately (attribute on `<html>`) and
 * persists it in the cookie so the next server render matches.
 */
export function applyThemePreference(preference: ThemePreference): void {
  if (typeof document === "undefined") return;
  const attribute = themeAttribute(preference);
  if (attribute) document.documentElement.setAttribute("data-theme", attribute);
  else document.documentElement.removeAttribute("data-theme");
  document.cookie = themeCookieString(preference);
}
