import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./glass.module.css";

export type SectionAction =
  | { label: string; href: string; onClick?: never }
  | { label: string; onClick: () => void; href?: never };

export type SectionHeaderProps = {
  /** The 24px heading. Omit for the artifact's quiet right-aligned hint row. */
  title?: ReactNode;
  /** Small grey text on the right ("ανά ημέρα"). */
  detail?: ReactNode;
  /** Text button on the right ("Όλα", "Επεξεργασία"); replaces `detail`'s slot when both are set. */
  action?: SectionAction;
  /** id on the wrapper, for in-page links. */
  id?: string;
  headingLevel?: 2 | 3;
  /** Sits on the hero glow: detail text turns translucent white so it reads in both themes. */
  onGlow?: boolean;
};

export function SectionHeader({ title, detail, action, id, headingLevel = 2, onGlow }: SectionHeaderProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={[styles.sect, title ? "" : styles.sectQuiet, onGlow ? styles.sectOnGlow : ""].filter(Boolean).join(" ")} id={id}>
      {title ? <Heading>{title}</Heading> : null}
      {action ? (
        "href" in action && action.href ? (
          <Link className={styles.textButton} href={action.href} prefetch={false}>
            {action.label}
          </Link>
        ) : (
          <button type="button" className={styles.textButton} onClick={action.onClick}>
            {action.label}
          </button>
        )
      ) : detail ? (
        <span className={styles.sectDetail}>{detail}</span>
      ) : null}
    </div>
  );
}
