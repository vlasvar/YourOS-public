import { AlertTriangle, CheckCircle2, CircleDashed, CircleDot, Clock, HelpCircle } from "lucide-react";
import type { CSSProperties, ComponentType, SVGProps } from "react";

import styles from "./glass.module.css";

export type ChipStatus = "paid" | "open" | "overdue" | "estimate" | "stale" | "unknown";

type ChipSpec = { label: string; color: string; Icon: ComponentType<SVGProps<SVGSVGElement>> };

const SPECS: Record<ChipStatus, ChipSpec> = {
  paid: { label: "Paid", color: "var(--c-cash)", Icon: CheckCircle2 },
  open: { label: "Open", color: "var(--c-bills)", Icon: CircleDot },
  overdue: { label: "Overdue", color: "var(--bad)", Icon: AlertTriangle },
  estimate: { label: "Estimate", color: "var(--c-day)", Icon: CircleDashed },
  stale: { label: "Stale", color: "var(--fg-2)", Icon: Clock },
  unknown: { label: "Unknown", color: "var(--fg-2)", Icon: HelpCircle },
};

export type StatusChipProps = {
  status: ChipStatus;
  /** Override the default label (the icon and colour stay). */
  label?: string;
};

/** Status pill: icon + text + tint. The meaning never rests on colour alone. */
export function StatusChip({ status, label }: StatusChipProps) {
  const spec = SPECS[status];
  const Icon = spec.Icon;
  return (
    <span className={styles.chip} style={{ "--chip": spec.color } as CSSProperties} data-status={status}>
      <Icon aria-hidden="true" strokeWidth={2.4} />
      {label ?? spec.label}
    </span>
  );
}
