import { AlertTriangle, Inbox } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import styles from "./glass.module.css";

export type StateAction = { label: string; href: string; onClick?: never } | { label: string; onClick: () => void; href?: never };

function ActionButton({ action, color }: { action: StateAction; color?: string }) {
  const style = color ? ({ "--pill-c": color } as CSSProperties) : undefined;
  if ("href" in action && action.href) {
    return (
      <Link className={styles.pillButton} href={action.href} prefetch={false} style={style}>
        {action.label}
      </Link>
    );
  }
  return (
    <button type="button" className={styles.pillButton} onClick={action.onClick} style={style}>
      {action.label}
    </button>
  );
}

export type EmptyStateProps = {
  title: string;
  detail?: ReactNode;
  icon?: ReactNode;
  action?: StateAction;
  /** Render without the glass card (inside an existing card). */
  bare?: boolean;
};

export function EmptyState({ title, detail, icon, action, bare }: EmptyStateProps) {
  return (
    <div className={bare ? styles.state : `glass ${styles.state}`}>
      <span className={styles.stateIcon} aria-hidden="true">
        {icon ?? <Inbox />}
      </span>
      <p className={styles.stateTitle}>{title}</p>
      {detail ? <p className={styles.stateDetail}>{detail}</p> : null}
      {action ? (
        <div className={styles.stateAction}>
          <ActionButton action={action} />
        </div>
      ) : null}
    </div>
  );
}

export type ErrorStateProps = {
  /** Default: "Δεν φόρτωσε". */
  title?: string;
  /** What failed, in words. */
  detail?: ReactNode;
  /** Name of the Sheet read that failed, e.g. "Transactions"; named in the copy. */
  source?: string;
  /** Shows a "Δοκίμασε ξανά" button. */
  onRetry?: () => void;
  retryLabel?: string;
  bare?: boolean;
};

/** An alert naming the read that failed. */
export function ErrorState({ title = "Didn't load", detail, source, onRetry, retryLabel = "Try again", bare }: ErrorStateProps) {
  const text = detail ?? (source ? `Reading the “${source}” sheet failed.` : "Reading the data failed.");
  return (
    <div role="alert" className={bare ? `${styles.state} ${styles.stateError}` : `glass ${styles.state} ${styles.stateError}`}>
      <span className={styles.stateIcon} aria-hidden="true">
        <AlertTriangle />
      </span>
      <p className={styles.stateTitle}>{title}</p>
      <p className={styles.stateDetail}>{text}</p>
      {onRetry ? (
        <div className={styles.stateAction}>
          <ActionButton action={{ label: retryLabel, onClick: onRetry }} color="var(--bad)" />
        </div>
      ) : null}
    </div>
  );
}

export type SkeletonProps = {
  /** Shape to mimic. */
  variant?: "pin" | "chart" | "row" | "text";
  /** Rows for `row` / lines for `text`. */
  count?: number;
  /** Announced to screen readers. */
  label?: string;
};

/** Placeholder while loading: same footprint as the real thing, so nothing jumps. */
export function Skeleton({ variant = "text", count = 3, label = "Loading…" }: SkeletonProps) {
  const block = (style: CSSProperties, key?: number) => <div key={key} className={styles.skelBlock} style={style} />;
  let body: ReactNode;
  if (variant === "pin") {
    body = (
      <div className={`glass glass-card ${styles.skel}`} style={{ minHeight: 150, display: "grid", alignContent: "space-between" }}>
        {block({ width: "45%", height: 20 })}
        <div style={{ display: "grid", gap: 8 }}>
          {block({ width: "60%", height: 32 })}
          {block({ width: "75%", height: 12 })}
        </div>
      </div>
    );
  } else if (variant === "chart") {
    body = (
      <div className={`glass glass-card ${styles.skel}`} style={{ display: "grid", gap: 14 }}>
        {block({ width: "100%", maxWidth: 560, height: 32, margin: "0 auto", borderRadius: 12 })}
        {block({ width: "40%", height: 44 })}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 220 }}>
          {Array.from({ length: 14 }, (_, i) => block({ flex: 1, height: `${30 + ((i * 37) % 60)}%`, borderRadius: 4 }, i))}
        </div>
      </div>
    );
  } else if (variant === "row") {
    body = (
      <div className={`glass ${styles.skel}`}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 20px", minHeight: 56 }}>
            {block({ width: 30, height: 30, borderRadius: 8, flex: "none" })}
            {block({ flex: 1, height: 14 })}
            {block({ width: 64, height: 14 })}
          </div>
        ))}
      </div>
    );
  } else {
    body = (
      <div style={{ display: "grid", gap: 8 }}>
        {Array.from({ length: count }, (_, i) => block({ width: i === count - 1 ? "60%" : "100%", height: 12 }, i))}
      </div>
    );
  }
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only-glass">{label}</span>
      <div aria-hidden="true">{body}</div>
    </div>
  );
}
