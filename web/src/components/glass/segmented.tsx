"use client";

import { useRef, type KeyboardEvent } from "react";

import styles from "./glass.module.css";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  /** Shown instead of `label` at ≤480px; `label` stays the accessible name. */
  shortLabel?: string;
};

export type SegmentedProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Group name, e.g. "Περίοδος". */
  label: string;
  /** Stretch to the card width (max 560px) like the chart's period switch. */
  fullWidth?: boolean;
  /** Sits directly on the hero glow (not in a card): light text in both themes. */
  onGlow?: boolean;
};

/**
 * iOS segmented control: a group of toggle buttons (`aria-pressed`), as in the
 * artifact. ←/→ move between segments and select them.
 */
export function Segmented<T extends string>({ options, value, onChange, label, fullWidth, onGlow }: SegmentedProps<T>) {
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const index = options.findIndex((o) => o.value === value);
    let next = index;
    if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
    if (event.key === "ArrowRight") next = Math.min(options.length - 1, index + 1);
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = options.length - 1;
    event.preventDefault();
    if (next === index || next < 0) return;
    onChange(options[next].value);
    ref.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };

  return (
    <div
      ref={ref}
      className={[styles.seg, fullWidth ? styles.segFull : "", onGlow ? styles.segOnGlow : "", options.some((o) => o.shortLabel) ? styles.segHasShort : ""].filter(Boolean).join(" ")}
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.segButton}
          aria-pressed={option.value === value}
          aria-label={option.shortLabel ? option.label : undefined}
          onClick={() => option.value !== value && onChange(option.value)}
        >
          {option.shortLabel ? (
            <>
              <span className={styles.segLong}>{option.label}</span>
              <span className={styles.segShort} aria-hidden="true">
                {option.shortLabel}
              </span>
            </>
          ) : (
            option.label
          )}
        </button>
      ))}
    </div>
  );
}
