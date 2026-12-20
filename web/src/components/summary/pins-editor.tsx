"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Sheet } from "@/components/glass";

import styles from "./summary.module.css";

/** The home pins in their default order (plan §3.1). */
export const PIN_IDS = ["available", "perday", "spent", "count", "max", "statement", "obligations", "level2"] as const;
export type PinId = (typeof PIN_IDS)[number];

export const PIN_LABELS: Record<PinId, string> = {
  available: "Available",
  perday: "Per day",
  spent: "Spending",
  count: "Transactions",
  max: "Largest purchase",
  statement: "Statement",
  obligations: "Obligations of the cycle",
  level2: "Emergency fund",
};

export type PinsConfig = { order: PinId[]; hidden: PinId[] };

export const DEFAULT_PINS: PinsConfig = { order: [...PIN_IDS], hidden: [] };

const COOKIE = "pins";
const isPin = (v: string): v is PinId => (PIN_IDS as readonly string[]).includes(v);

/** `available,perday,-spent,…`: order, a leading "-" hides. Unknown ids are dropped, missing ones appended visible. */
export function parsePins(raw: string | null | undefined): PinsConfig {
  if (!raw) return DEFAULT_PINS;
  const order: PinId[] = [];
  const hidden: PinId[] = [];
  for (const part of raw.split(",")) {
    const id = part.replace(/^-/, "");
    if (!isPin(id) || order.includes(id)) continue;
    order.push(id);
    if (part.startsWith("-")) hidden.push(id);
  }
  for (const id of PIN_IDS) if (!order.includes(id)) order.push(id);
  return { order, hidden };
}

export function serializePins(config: PinsConfig): string {
  return config.order.map((id) => (config.hidden.includes(id) ? `-${id}` : id)).join(",");
}

/* A per-device convenience (not financial data): the cookie is the store. */
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedConfig: PinsConfig = DEFAULT_PINS;

function readCookie(): string | null {
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`));
  return match ? decodeURIComponent(match.slice(COOKIE.length + 1)) : null;
}

function snapshot(): PinsConfig {
  const raw = readCookie();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedConfig = parsePins(raw);
  }
  return cachedConfig;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function savePins(config: PinsConfig) {
  document.cookie = `${COOKIE}=${encodeURIComponent(serializePins(config))}; path=/; max-age=31536000; samesite=lax`;
  listeners.forEach((l) => l());
}

/** The pins configuration; the server render and first paint use the default order. */
export function usePinsConfig(): PinsConfig {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_PINS);
}

/** "Επεξεργασία" sheet for the home pins: show / hide and order, stored in the `pins` cookie. */
export function PinsEditor({ open, onClose, fallbackFocus }: { open: boolean; onClose: () => void; fallbackFocus: () => HTMLElement | null }) {
  const config = usePinsConfig();
  const move = (index: number, by: number) => {
    const order = [...config.order];
    const [item] = order.splice(index, 1);
    order.splice(index + by, 0, item);
    savePins({ ...config, order });
  };
  const toggle = (id: PinId) =>
    savePins({ ...config, hidden: config.hidden.includes(id) ? config.hidden.filter((h) => h !== id) : [...config.hidden, id] });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Pinned"
      description="Which ones appear on the Summary and in what order. Saved only on this device."
      fallbackFocus={fallbackFocus}
    >
      <ul className={styles.pinEdit} aria-label="Pinned order">
        {config.order.map((id, index) => {
          const label = PIN_LABELS[id];
          const shown = !config.hidden.includes(id);
          return (
            <li key={id}>
              <label className={styles.pinEditLabel} htmlFor={`pin-toggle-${id}`}>
                {label}
              </label>
              <button type="button" className={styles.pinMove} aria-label={`Move up: ${label}`} disabled={index === 0} onClick={() => move(index, -1)}>
                <ArrowUp aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.pinMove}
                aria-label={`Move down: ${label}`}
                disabled={index === config.order.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown aria-hidden="true" />
              </button>
              <input
                id={`pin-toggle-${id}`}
                type="checkbox"
                role="switch"
                className={styles.pinSwitch}
                checked={shown}
                onChange={() => toggle(id)}
              />
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.pinReset} onClick={() => savePins(DEFAULT_PINS)}>
        Reset
      </button>
    </Sheet>
  );
}
