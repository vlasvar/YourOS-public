"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { AppFrame, ThemeSwitch } from "@/components/glass";
import { QuickAddProvider } from "@/components/quick-add/quick-add";
import { AutoRefresh } from "@/components/shell/auto-refresh";
import { APP_NAV, AUTO_REFRESH_ROUTES } from "@/components/shell/nav-config";
import type { ThemePreference } from "@/lib/theme";

import styles from "./shell.module.css";

function AccountBox({ userName, themePreference }: { userName: string; themePreference: ThemePreference }) {
  return (
    <div className={styles.account}>
      <p className={styles.accountName}>{userName}</p>
      <ThemeSwitch initial={themePreference} fullWidth />
      <Link href="/api/auth/signout" prefetch={false} className={styles.signOut}>
        <LogOut aria-hidden="true" />
        Sign out
      </Link>
    </div>
  );
}

/**
 * The app shell: the glass AppFrame (sidebar ≥900px, tab bar on phones) with
 * the nav from nav-config, and the Quick Add provider whose "+" sits in each
 * screen's header. Every route is drawn in glass.
 */
export function AppShell({
  children,
  userName,
  themePreference = "system",
  accounts = [],
  categories = [],
}: {
  children: ReactNode;
  userName: string;
  themePreference?: ThemePreference;
  accounts?: string[];
  categories?: string[];
  refreshedAt?: string;
}) {
  const pathname = usePathname() ?? "/";
  return (
    <QuickAddProvider accounts={accounts} categories={categories}>
    <AppFrame
      nav={APP_NAV}
      currentPath={pathname}
      footer={<AccountBox userName={userName} themePreference={themePreference} />}
    >
      {children}
      <AutoRefresh enabled={AUTO_REFRESH_ROUTES.includes(pathname)} />
    </AppFrame>
    </QuickAddProvider>
  );
}
