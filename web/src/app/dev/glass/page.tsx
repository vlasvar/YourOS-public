import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isCommandCenterDemo } from "@/lib/demo-mode";
import { GlassShowcase } from "@/components/glass/dev/showcase";
import { parseThemePreference, readThemePreference, themeAttribute } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Glass components",
  robots: { index: false, follow: false },
};

/**
 * Visual review page for the Health Glass components, with synthetic data.
 * No auth, no Sheets/Google access. Not served in production.
 * `?theme=light|dark` forces a theme for this page; otherwise the `theme`
 * cookie / device setting applies.
 */
export default async function GlassDevPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isCommandCenterDemo()) notFound();

  const params = await searchParams;
  const forced = typeof params.theme === "string" ? themeAttribute(parseThemePreference(params.theme)) : undefined;
  const preference = await readThemePreference();

  return <GlassShowcase theme={forced} themePreference={preference} />;
}
