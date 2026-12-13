"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";

import styles from "./glass.module.css";

export type ToastTone = "ok" | "error" | "info";

export type ToastProps = {
  /** `null` hides the toast. Changing the message restarts the timer. */
  message: string | null;
  tone?: ToastTone;
  onDismiss: () => void;
  /** Auto-dismiss after this many ms; 0 keeps it until dismissed. Errors default to 0. */
  duration?: number;
  dismissLabel?: string;
};

const TONES: Record<ToastTone, { color: string; Icon: typeof Info }> = {
  ok: { color: "var(--c-cash)", Icon: CheckCircle2 },
  error: { color: "var(--bad)", Icon: AlertTriangle },
  info: { color: "var(--c-day)", Icon: Info },
};

/**
 * Small glass toast above the tab bar. `ok`/`info` are a polite status and
 * dismiss themselves; `error` is an alert and stays until dismissed.
 */
export function Toast({ message, tone = "ok", onDismiss, duration, dismissLabel = "Dismiss" }: ToastProps) {
  const ms = duration ?? (tone === "error" ? 0 : 4000);
  const dismissRef = useRef(onDismiss);

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!message || !ms) return;
    const timer = setTimeout(() => dismissRef.current(), ms);
    return () => clearTimeout(timer);
  }, [message, ms]);

  const { color, Icon } = TONES[tone];

  return (
    <div className={styles.toastRegion} role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"}>
      {message ? (
        <div className={`glass ${styles.toast}`} style={{ "--toast-c": color } as CSSProperties}>
          <span className={styles.toastIcon} aria-hidden="true">
            <Icon />
          </span>
          <span className={styles.toastText}>{message}</span>
          <button type="button" className={styles.iconButton} onClick={onDismiss} aria-label={dismissLabel}>
            <span>
              <X aria-hidden="true" />
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
