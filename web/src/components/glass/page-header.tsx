import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type PageHeaderProps = {
  /** The page's single h1. */
  title: string;
  /** "‹ Περιήγηση" link above the title. `true` uses the default; an object overrides it. */
  back?: boolean | { href: string; label: string };
  /** Coloured 38px glyph before the title. */
  glyph?: { icon: ReactNode; color: MetricColor };
  /** One line under the title (72% white). */
  lead?: ReactNode;
  /** Small text on the right of the title on wide screens, under it on phones. */
  detail?: ReactNode;
  /** Controls at the far right of the title row (e.g. the Quick Add "+"). */
  action?: ReactNode;
  /** Chips under the lead. */
  chips?: ReactNode;
};

const DEFAULT_BACK = { href: "/browse", label: "Browse" };

/**
 * The one header of every sub-screen (the home screen keeps its avatar Hero).
 * It sits on the hero glow, so its text is white / 72% white in both themes,
 * as the artifact draws the hero.
 */
export function PageHeader({ title, back, glyph, lead, detail, action, chips }: PageHeaderProps) {
  const backLink = back === true ? DEFAULT_BACK : back || null;
  return (
    <header className={styles.pageHead}>
      {backLink ? (
        <Link href={backLink.href} prefetch={false} className={styles.pageBack}>
          <span aria-hidden="true">‹</span> {backLink.label}
        </Link>
      ) : null}
      <div className={styles.pageHeadRow}>
        <h1 className={styles.pageTitle}>
          {glyph ? (
            <span className={styles.pageGlyph} style={{ background: metricVar(glyph.color) }} aria-hidden="true">
              {glyph.icon}
            </span>
          ) : null}
          <span>{title}</span>
        </h1>
        {detail ? <p className={styles.pageDetail}>{detail}</p> : null}
        {action ? <div className={styles.pageAction}>{action}</div> : null}
      </div>
      {lead ? <p className={styles.pageLead}>{lead}</p> : null}
      {chips ? <div className={styles.pageChips}>{chips}</div> : null}
    </header>
  );
}
