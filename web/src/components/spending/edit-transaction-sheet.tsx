"use client";

import { type RefObject } from "react";

import { RecordForm } from "@/components/forms/record-form";
import { STATUS_CHOICES } from "@/components/forms/form-spec";
import { Sheet, formatLongDate } from "@/components/glass";
import { TYPE_LABELS, editValues, type SpendingTransaction } from "@/lib/spending-model";

/** Values `transactionInputSchema` accepts, with English labels. */
export const STATUS_OPTIONS = STATUS_CHOICES.transaction;

export type EditTransactionSheetProps = {
  tx: SpendingTransaction | null;
  /** Bumps on every opening so the form state resets. */
  openId: number;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
};

/**
 * The glass Sheet around the existing `saveTransaction` edit: the shared
 * RecordForm (the fields the old EditRecord let the owner change; every other
 * value travels as a hidden input). The action revalidates /spending, so the
 * list refreshes itself after a verified save.
 */
export function EditTransactionSheet({ tx, openId, onClose, triggerRef }: EditTransactionSheetProps) {
  const description = tx
    ? [tx.date ? formatLongDate(tx.date) : "No date", TYPE_LABELS[tx.type] ?? (tx.type || "—"), tx.destination ? `to ${tx.destination}` : ""]
        .filter(Boolean)
        .join(" · ")
    : undefined;
  return (
    <Sheet
      open={tx != null}
      onClose={onClose}
      title={tx ? tx.description || "Transaction" : "Transaction"}
      description={description}
      triggerRef={triggerRef}
      fallbackFocus={() => (tx ? document.querySelector<HTMLElement>(`[data-tx-id="${CSS.escape(tx.id)}"]`) : null)}
    >
      {tx ? (
        <RecordForm
          key={`${tx.id}-${openId}`}
          kind="transaction"
          mode="edit"
          values={editValues(tx)}
          inlineReadBack
          note="The change is written to the sheet Transactions and read back before it is shown as saved."
        />
      ) : null}
    </Sheet>
  );
}
