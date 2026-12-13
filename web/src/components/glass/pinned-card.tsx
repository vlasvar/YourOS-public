import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { UNKNOWN } from "./format";
import styles from "./glass.module.css";
import { metricVar, type MetricColor } from "./metric";

export type PinnedCardProps = {
  label: string;
  /** 20px glyph drawn in the metric colour. */
  icon?: ReactNode;
  color: MetricColor;
  /** Right side of the top row: "Σήμερα", "14 Νοε", "έως 24/11". */
  when?: ReactNode;
  /**
   * The big number, already formatted ("1.234,56 €"). `null`/`undefined`
   * renders "—"; never pass 0 for an unknown value.
   */
  value: ReactNode | null | undefined;
  /** Small unit after the number ("αγορές", "/ημέρα"). */
  unit?: string;
  /** Grey line under the number. */
  note?: ReactNode;
  /** Keep the note to one line with an ellipsis. */
  noteSingleLine?: boolean;
  /** Right-side visual (<Ring/>, <MiniBars/>). */
  visual?: ReactNode;
  /** Number turns the "bad" colour (spent more than allowed). */
  over?: boolean;
  /** Makes the whole card a link (the chevron appears). */
  href?: string;
  /** Makes the whole card a button (the chevron appears). Ignored with `href`. */
  onClick?: () => void;
  /** Extra content after the note (non-interactive when the card is a link/button). */
  children?: ReactNode;
  id?: string;
};

/**
 * The pinned summary card: coloured label + time stamp, big number, optional
 * visual. When `href`/`onClick` is set the whole card is one link/button whose
 * accessible name is "label: value unit".
 */
export function PinnedCard({
  label,
  icon,
  color,
  when,
  value,
  unit,
  note,
  noteSingleLine,
  visual,
  over,
  href,
  onClick,
  children,
  id,
}: PinnedCardProps) {
  const interactive = Boolean(href || onClick);
  const shown = value === null || value === undefined || value === "" ? UNKNOWN : value;
  const className = ["glass", "glass-card", styles.pin, over ? styles.pinOver : ""].filter(Boolean).join(" ");

  const content = (
    <>
      <div className={styles.pinTop}>
        <span className={styles.pinLab} style={{ color: metricVar(color) } as CSSProperties}>
          {icon}
          {label}
        </span>
        {when || interactive ? (
          <span className={styles.pinWhen}>
            {when}
            {interactive ? <span className={styles.chev} aria-hidden="true">›</span> : null}
          </span>
        ) : null}
      </div>
      <div className={styles.pinBody}>
        <div>
          <span className={styles.pinVal}>{shown}</span>
          {unit ? <span className={styles.pinUnit}>{unit}</span> : null}
          {note ? <div className={noteSingleLine ? `${styles.pinNote} ${styles.pinNoteClip}` : styles.pinNote}>{note}</div> : null}
          {children}
        </div>
        {visual}
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} prefetch={false} className={className} id={id}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className} id={id}>
        {content}
      </button>
    );
  }
  return (
    <section className={className} id={id} aria-label={label}>
      {content}
    </section>
  );
}

/** The pins grid: `repeat(auto-fill, minmax(230px, 1fr))`, gap 14px. */
export function PinGrid({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <section className={styles.pins} aria-label={label}>
      {children}
    </section>
  );
}
