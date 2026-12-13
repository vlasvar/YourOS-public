import { profile } from "@/lib/profile";
import { requirePageOwner } from "@/lib/page-owner";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { readThemePreference } from "@/lib/theme";
import { CosUnreadable } from "@/components/shell/cos-unreadable";
import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { CosUnreadableError, readCos } from "@/lib/active-register/cos";
import { createSheetsClient } from "@/lib/sheets/client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CommandCenterLayout({ children }: { children: ReactNode }) {
  const themePreference = await readThemePreference();
  if (isCommandCenterDemo()) {
    return <AppShell userName={profile.firstName} themePreference={themePreference}>{children}</AppShell>;
  }
  const session = await requirePageOwner();
  // The Sheet calculates, the app displays: if Today cannot be read, show that and nothing else.
  try {
    await readCos(createSheetsClient(), ACTIVE_REGISTER_ID);
  } catch (error) {
    if (error instanceof CosUnreadableError) return <CosUnreadable names={error.names} />;
    throw error;
  }
  return <AppShell userName={session?.user?.name ?? profile.firstName} themePreference={themePreference}>{children}</AppShell>;
}
