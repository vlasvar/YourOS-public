import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type AppNavItem = {
  href: string;
  label: string;
  /** A 24px glyph; it is drawn in `color`. */
  icon: ReactNode;
  color?: MetricColor;
  /** Sidebar group heading this item sits under (e.g. "Κατηγορίες"). */
  group?: string;
  /** Show in the phone tab bar. Defaults to true; keep it to ≤5 items. */
  inTabBar?: boolean;
  /** Shorter label for the tab bar. */
  shortLabel?: string;
};

export type AppFrameProps = {
  nav: AppNavItem[];
  /** The current pathname (e.g. from the request); marks the active item. */
  currentPath: string;
  children: ReactNode;
  /** Draw the purple/indigo hero glow at the top of the content. Default true. */
  glow?: boolean;
  /** Optional `data-theme` to force a theme on this frame only. */
  theme?: "light" | "dark";
  /** id of the main landmark, target of the skip link. */
  mainId?: string;
  /**
   * Account box (user name, sign-out, theme): pinned under the sidebar links on
   * desktop and shown at the end of the content on phones, where there is no sidebar.
   */
  footer?: ReactNode;
};

export function isActivePath(href: string, currentPath: string): boolean {
  if (href === "/") return currentPath === "/";
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

/**
 * The one item to mark as current: the longest matching href, and when
 * several items share that href (temporary links during a migration) only
 * the first of them.
 */
function activeItem(items: AppNavItem[], currentPath: string): AppNavItem | undefined {
  let best: AppNavItem | undefined;
  for (const item of items) {
    if (isActivePath(item.href, currentPath) && (!best || item.href.length > best.href.length)) best = item;
  }
  return best;
}

const itemKey = (item: AppNavItem) => `${item.href}|${item.label}`;

/**
 * The page shell: ambient glow, glass sidebar at ≥900px, bottom tab bar on
 * phones, safe-area padding. Server component friendly (no hooks): pass the
 * current path in.
 */
export function AppFrame({ nav, currentPath, children, glow = true, theme, mainId = "glass-main", footer }: AppFrameProps) {
  const groups: { title: string | null; items: AppNavItem[] }[] = [];
  for (const item of nav) {
    const title = item.group ?? null;
    const last = groups.at(-1);
    if (last && last.title === title) last.items.push(item);
    else groups.push({ title, items: [item] });
  }
  const tabItems = nav.filter((item) => item.inTabBar !== false);
  const sideActive = activeItem(nav, currentPath);
  const tabActive = activeItem(tabItems, currentPath);

  return (
    <div className={styles.frame} data-glass-frame="" data-theme={theme} lang="en">
      <a className={styles.skip} href={`#${mainId}`}>
        Skip to content
      </a>
      <nav className={styles.side} aria-label="Sections">
        <div className={styles.sideInner}>
        {groups.map((group, index) => (
          <div key={`${group.title ?? "top"}-${index}`} style={{ display: "contents" }}>
            {group.title ? <p className={styles.sideGroup}>{group.title}</p> : null}
            {group.items.map((item) => {
              const active = item === sideActive;
              return (
                <Link
                  key={itemKey(item)}
                  href={item.href}
                  prefetch={false}
                  className={styles.sideLink}
                  aria-current={active ? "page" : undefined}
                >
                  <span style={{ display: "contents", color: item.color ? metricVar(item.color) : undefined }}>{item.icon}</span>
                  <span className={styles.sideLabel}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
        {footer ? <div className={styles.sideFooter}>{footer}</div> : null}
        </div>
      </nav>
      <main className={styles.main} id={mainId} tabIndex={-1}>
        {glow ? <div className={styles.glow} aria-hidden="true" /> : null}
        {children}
        {footer ? <div className={styles.mainFooter}>{footer}</div> : null}
      </main>
      {tabItems.length ? (
        <nav className={styles.tabbar} aria-label="Main navigation">
          {tabItems.map((item) => {
            const active = item === tabActive;
            return (
              <Link
                key={itemKey(item)}
                href={item.href}
                prefetch={false}
                className={styles.tabLink}
                aria-current={active ? "page" : undefined}
                aria-label={item.shortLabel && item.shortLabel !== item.label ? item.label : undefined}
                style={item.color ? ({ "--tab-color": metricVar(item.color) } as CSSProperties) : undefined}
              >
                {item.icon}
                <span>{item.shortLabel ?? item.label}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
