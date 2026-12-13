"use client";

import { BROWSE_CATEGORIES, type BrowseCategoryId, type CategorySummary } from "@/lib/browse-model";
import { ListGroup, ListRow, type MetricColor } from "@/components/glass";
import { APP_NAV } from "@/components/shell/nav-config";
import { ErrorState } from "@/components/glass";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

import styles from "./browse.module.css";
import { CategoryHeader } from "./category-page";

/** Glyph and colour of each category come from the nav config (single source). */
function navFor(href: string): { icon: ReactNode; color: MetricColor } {
  const item = APP_NAV.find((n) => n.label !== "Browse" && n.group === "Browse" && n.label === label(href));
  return { icon: item?.icon, color: item?.color ?? "other" };
}
const label = (href: string) => BROWSE_CATEGORIES.find((c) => c.href === href)?.title;

export function BrowseIndex({ summaries, failed, driveFolderUrl = "https://drive.google.com/" }: {
  summaries: Record<BrowseCategoryId, CategorySummary>;
  failed?: boolean;
  driveFolderUrl?: string;
}) {
  return (
    <div className={styles.page}>
      <CategoryHeader title="Browse" color="day" back={false} description="All categories, with their current picture." />
      {failed ? <ErrorState title="Part of the data didn't load" detail="Rows that couldn't be read show “—”." /> : null}
      <ListGroup label="Categories">
        {BROWSE_CATEGORIES.map((category) => {
          const nav = navFor(category.href);
          const summary = summaries[category.id];
          return (
            <ListRow
              key={category.id}
              href={category.href}
              title={category.title}
              subtitle={summary.lead}
              amount={summary.value}
              icon={nav.icon}
              iconColor={nav.color}
            />
          );
        })}
      </ListGroup>
      <div className={styles.footer}>
        <p>Contracts, admin: when a source is connected</p>
        <a className={styles.link} href={driveFolderUrl} target="_blank" rel="noopener noreferrer">
          Open documents folder <ArrowUpRight aria-hidden="true" size={14} style={{ verticalAlign: "-2px" }} />
        </a>
      </div>
    </div>
  );
}
