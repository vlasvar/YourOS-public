"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import styles from "./glass.module.css";

const focusableSelector = [
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "a[href]",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function focusableElements(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(focusableSelector)].filter(
    (element) => !element.hidden && element.getAttribute("aria-hidden") !== "true",
  );
}

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Visible title; also the dialog's accessible name. */
  title: string;
  /** Grey line under the title; becomes the dialog's description. */
  description?: string;
  /** Focus returns here on close. */
  triggerRef?: RefObject<HTMLElement | null>;
  /** Used when the trigger is gone by the time the sheet closes. */
  fallbackFocus?: () => HTMLElement | null;
  /** Which element gets focus on open; defaults to the first focusable after the close button. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** Force a theme for the portal (it renders outside any themed subtree). */
  theme?: "light" | "dark";
  closeLabel?: string;
  /** "wide": up to min(960px, 92vw) on desktop, full screen with a 16px margin on phones. */
  size?: "default" | "wide";
};

/**
 * Bottom sheet on phones, centred glass dialog at ≥900px. Modal: focus is
 * trapped (Tab / Shift+Tab wrap), Esc and a scrim tap close it, body scroll
 * is locked, and focus goes back to the trigger. Focus-trap and Esc logic are
 * ported from ui/action-sheet.tsx.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  triggerRef,
  fallbackFocus,
  initialFocusRef,
  children,
  theme,
  closeLabel = "Close",
  size = "default",
}: SheetProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const descId = `${id}-desc`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const restorationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    if (restorationFrameRef.current !== null) {
      cancelAnimationFrame(restorationFrameRef.current);
      restorationFrameRef.current = null;
    }
    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef?.current ?? null;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    if (dialog) {
      const target = initialFocusRef?.current ?? focusableElements(dialog)[1] ?? focusableElements(dialog)[0];
      target?.focus();
    }
    return () => {
      document.body.style.overflow = previousOverflow;
      restorationFrameRef.current = requestAnimationFrame(() => {
        restorationFrameRef.current = null;
        const focusTarget = trigger?.isConnected ? trigger : fallbackFocus?.();
        if (focusTarget?.isConnected) focusTarget.focus();
      });
    };
  }, [fallbackFocus, initialFocusRef, open, triggerRef]);

  if (!open || typeof document === "undefined") return null;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = focusableElements(dialogRef.current);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!dialogRef.current.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className={styles.scrim}
      data-theme={theme}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={`glass ${styles.sheet}${size === "wide" ? ` ${styles.sheetWide}` : ""}`}
        data-size={size}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.grabber} aria-hidden="true" />
        <div className={styles.sheetHead}>
          <h2 id={titleId} className={styles.sheetTitle}>
            {title}
          </h2>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label={closeLabel}>
            <span>
              <X aria-hidden="true" />
            </span>
          </button>
        </div>
        {description ? (
          <p id={descId} className={styles.sheetDesc}>
            {description}
          </p>
        ) : null}
        <div className={styles.sheetBody}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
