import Link from "next/link";
import { useId, type ReactNode } from "react";

import { formatEuro } from "./format";
import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type ListGroupProps = {
  children: ReactNode;
  /** Visible uppercase heading inside the card ("ΑΥΤΟΝ ΤΟΝ ΚΥΚΛΟ · 420,00 €"). */
  header?: ReactNode;
  /** Accessible name when there is no visible header. */
  label?: string;
  /** Render without its own glass card (when several lists share one card). */
  bare?: boolean;
};

/** Inset grouped list (iOS Settings style) on a glass card. Children are <ListRow/>. */
export function ListGroup({ children, header, label, bare }: ListGroupProps) {
  const headerId = useId();
  return (
    <div className={bare ? undefined : "glass"}>
      {header ? (
        <p className={styles.listHeader} id={headerId}>
          {header}
        </p>
      ) : null}
      <ul className={styles.list} aria-labelledby={header ? headerId : undefined} aria-label={header ? undefined : label}>
        {children}
      </ul>
    </div>
  );
}

export type ListRowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Leading 30px tile: a glyph or a one-letter mark, white on the metric colour. */
  icon?: ReactNode;
  iconColor?: MetricColor;
  /**
   * Trailing amount. A number is formatted as euros; `null` renders "—".
   * Pass a node for anything else. Omit for no amount.
   */
  amount?: number | null | ReactNode;
  /** Green with a "+" (income, refund). */
  incoming?: boolean;
  /** Makes the row a link (chevron shown). */
  href?: string;
  /** Makes the row a button (chevron shown). Ignored with `href`. */
  onClick?: () => void;
  /** A control after the row (e.g. a "mark paid" button); kept outside the link/button. */
  trailing?: ReactNode;
};

export function ListRow({ title, subtitle, icon, iconColor = "other", amount, incoming, href, onClick, trailing }: ListRowProps) {
  const interactive = Boolean(href || onClick);
  const amountNode =
    amount === undefined ? null : typeof amount === "number" || amount === null ? (
      <span className={incoming ? `${styles.rowAmount} ${styles.rowAmountIn}` : styles.rowAmount}>
        {incoming && amount != null ? "+" : ""}
        {formatEuro(amount)}
      </span>
    ) : (
      <span className={styles.rowAmount}>{amount}</span>
    );

  const inner = (
    <>
      {icon ? (
        <span className={styles.rowIcon} style={{ background: metricVar(iconColor) }} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        {subtitle ? <span className={styles.rowSubtitle}>{subtitle}</span> : null}
      </span>
      {amountNode}
      {interactive ? (
        <span className={styles.rowChev} aria-hidden="true">
          ›
        </span>
      ) : null}
    </>
  );

  return (
    <li className={icon ? styles.row : `${styles.row} ${styles.rowNoIcon}`}>
      {href ? (
        <Link className={styles.rowMain} href={href} prefetch={false}>
          {inner}
        </Link>
      ) : onClick ? (
        <button type="button" className={styles.rowMain} onClick={onClick}>
          {inner}
        </button>
      ) : (
        <div className={styles.rowMain}>{inner}</div>
      )}
      {trailing ? <div className={styles.rowTrailing}>{trailing}</div> : null}
    </li>
  );
}
