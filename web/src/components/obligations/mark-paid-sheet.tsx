"use client";

import { useRef, useState, useTransition, type FormEvent, type RefObject } from "react";

import { markBillPaid } from "@/app/actions/finance";
import { Sheet, formatEuro } from "@/components/glass";
import { dailyLineLabel } from "@/lib/daily-labels";
import type { Iso } from "@/lib/insights/dates";
import type { ObligationItem } from "@/lib/obligations-model";

import styles from "./obligations.module.css";

export type MarkPaidDone = { amount: number; paidOn: Iso; message: string };

type Errors = Partial<Record<"paymentAccount" | "effectiveDate" | "transactionName" | "amount", string>>;

/** Client-side mirror of the action's schema, in Greek; the action still validates on the server. */
export function validateMarkPaid(values: { paymentAccount: string; effectiveDate: string; transactionName: string; amount: string }): Errors {
  const errors: Errors = {};
  if (!values.paymentAccount.trim()) errors.paymentAccount = "Choose a payment account.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.effectiveDate) || Number.isNaN(Date.parse(values.effectiveDate))) {
    errors.effectiveDate = "Enter a payment date.";
  }
  if (!values.transactionName.trim()) errors.transactionName = "Enter a transaction description.";
  const amount = Number(values.amount.replace(",", "."));
  if (!values.amount.trim() || !Number.isFinite(amount) || amount <= 0) errors.amount = "Enter the amount you paid (greater than 0).";
  return errors;
}

/** The toast after `markBillPaid`, built from the bill row the action read back. */
export function markPaidReadBack(data: Record<string, unknown>): string {
  const name = data.Bill ? `“${String(data.Bill)}”` : "The payment";
  const confirmed = String(data["Evidence Status"] ?? "").toLowerCase() === "confirmed";
  const row = Number(data.__rowNumber ?? data["Source Row ID"]);
  return [
    `${name} was recorded as paid`,
    Number.isInteger(row) && row > 0 ? `row ${row} confirmed` : "confirmed in the sheet",
    confirmed ? "matches a bank transaction" : "matching with the bank is pending",
  ].join(" · ");
}

/** The action's English messages in Greek; others (e.g. a verification detail) as written. */
export function greekPaidMessage(message: string): string {
  if (message === "Enter the payment account, date and reported amount.") return "Fill in the account, date and payment amount.";
  if (/^Bill .+ was not found$/.test(message)) return "The obligation was not found in the sheet. Nothing was recorded.";
  if (message === "The payment could not be verified.") return "The payment was not confirmed. Nothing was recorded as paid.";
  return message;
}

/**
 * The existing `markBillPaid` flow (account, date, reported amount) for
 * Schedule bills a plain tick cannot settle: unknown amount, needs review,
 * disputed, or no daily line. Logs a provisional payment; never pays anything.
 */
export function MarkPaidSheet({
  item,
  today,
  paymentAccounts,
  triggerRef,
  fallbackFocus,
  onClose,
  onDone,
}: {
  item: ObligationItem | null;
  today: Iso;
  paymentAccounts: string[];
  triggerRef: RefObject<HTMLElement | null>;
  fallbackFocus: () => HTMLElement | null;
  onClose: () => void;
  onDone: (item: ObligationItem, done: MarkPaidDone) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const label = item ? dailyLineLabel(item.name) : "";
  const accounts = [...new Set([...(item?.paymentAccount ? [item.paymentAccount] : []), ...paymentAccounts])];

  const close = () => {
    if (pending) return;
    setErrors({});
    setFailure(null);
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || pending) return;
    const form = new FormData(event.currentTarget);
    const values = {
      paymentAccount: String(form.get("paymentAccount") ?? ""),
      effectiveDate: String(form.get("effectiveDate") ?? ""),
      transactionName: String(form.get("transactionName") ?? ""),
      amount: String(form.get("amount") ?? ""),
    };
    const found = validateMarkPaid(values);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    form.set("amount", String(Number(values.amount.replace(",", "."))));
    startTransition(async () => {
      const result = await markBillPaid(null, form);
      if (result.ok) {
        setErrors({});
        onDone(item, {
          amount: Number(values.amount.replace(",", ".")),
          paidOn: values.effectiveDate,
          message: markPaidReadBack(result.data as Record<string, unknown>),
        });
      } else {
        setFailure(greekPaidMessage(result.message));
      }
    });
  };

  return (
    <Sheet
      open={item !== null}
      onClose={close}
      title="Paid"
      description={item ? `${label} · ${formatEuro(item.amount)}` : undefined}
      triggerRef={triggerRef}
      fallbackFocus={fallbackFocus}
    >
      {item ? (
        <form ref={formRef} className={styles.form} onSubmit={submit} noValidate key={item.id}>
          <input type="hidden" name="recordId" value={item.id} />
          <label className={styles.field}>
            Payment account
            <select name="paymentAccount" defaultValue={item.paymentAccount ?? ""} aria-invalid={errors.paymentAccount ? true : undefined}>
              <option value="">Choose account</option>
              {accounts.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            {errors.paymentAccount ? <span className={styles.fieldError}>{errors.paymentAccount}</span> : null}
          </label>
          <label className={styles.field}>
            Payment date
            <input name="effectiveDate" type="date" defaultValue={today} aria-invalid={errors.effectiveDate ? true : undefined} />
            {errors.effectiveDate ? <span className={styles.fieldError}>{errors.effectiveDate}</span> : null}
          </label>
          <label className={styles.field}>
            Transaction description
            <input name="transactionName" type="text" defaultValue={`Payment ${label}`} aria-invalid={errors.transactionName ? true : undefined} />
            {errors.transactionName ? <span className={styles.fieldError}>{errors.transactionName}</span> : null}
          </label>
          <label className={styles.field}>
            Amount paid (€)
            <input
              name="amount"
              type="text"
              inputMode="decimal"
              defaultValue={item.amount ?? ""}
              aria-invalid={errors.amount ? true : undefined}
            />
            {errors.amount ? <span className={styles.fieldError}>{errors.amount}</span> : null}
          </label>
          <p className={styles.small} style={{ margin: 0 }}>
            Records the payment in the sheet as provisional until it matches the bank, and closes the obligation. The app does not make
            payments and does not undo a payment.
          </p>
          {failure ? (
            <p role="alert" className={styles.alert}>
              {failure}
            </p>
          ) : null}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={pending}>
              {pending ? "Saving…" : "Record payment"}
            </button>
            <button type="button" className={styles.secondary} onClick={close} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </Sheet>
  );
}
