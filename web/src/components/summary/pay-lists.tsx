"use client";

import { currencySymbol } from "@/lib/locale";
import { Check, CheckCircle2, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type ReactNode } from "react";

import { ListGroup, ListRow, SectionHeader, Sheet, Toast, formatEuro, formatShortDate } from "@/components/glass";
import { acknowledgeDailyItem } from "@/app/actions/daily";
import type { DailyLine, DailyPicture } from "@/lib/active-register/daily-budget";
import { dailyLineLabel } from "@/lib/daily-labels";

import styles from "./summary.module.css";

/** The amount typed in a tick sheet: a number, null when left empty, or "invalid". */
export function parseTypedAmount(text: string): number | null | "invalid" {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const value = Number(trimmed.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return "invalid";
  return Math.round(value * 100) / 100;
}

/** Sum of known amounts; `null` as soon as one amount is unknown (never counted as 0). */
export function knownSum(items: DailyLine[]): number | null {
  if (items.some((item) => item.amount === null)) return null;
  return Math.round(items.reduce((total, item) => total + (item.amount ?? 0), 0) * 100) / 100;
}

const dueLabel = (iso: string | null) => (iso ? formatShortDate(iso) : "Every month");

function subtitle(item: DailyLine, done: boolean) {
  const parts = [dueLabel(item.dueDate)];
  if (done) parts.push(item.type === "INCOME" ? "Received" : "Paid");
  else if (item.type === "INCOME") parts.push("Expected");
  if (item.plannedAmount !== null && item.amount !== null && item.plannedAmount !== item.amount) {
    parts.push(`planned ${formatEuro(item.plannedAmount)}`);
  }
  return parts.join(" · ");
}

function TickRow({ item, done, busy, onTick }: { item: DailyLine; done: boolean; busy: boolean; onTick: (item: DailyLine, el: HTMLButtonElement) => void }) {
  const verb = item.type === "INCOME" ? "Received" : "Paid";
  const label = dailyLineLabel(item.name);
  return (
    <ListRow
      title={<span className={done ? styles.strike : undefined}>{label}</span>}
      subtitle={subtitle(item, done)}
      amount={item.amount}
      trailing={
        <button
          type="button"
          className={styles.tick}
          aria-label={`${verb} ${label}`}
          aria-pressed={done}
          disabled={done || busy}
          onClick={(event) => onTick(item, event.currentTarget)}
        >
          <span>
            <Check aria-hidden="true" strokeWidth={3} />
          </span>
        </button>
      }
    />
  );
}

/**
 * "Τι έχω να πληρώσω έως …" and "Έσοδα που αναμένονται", with the tick wired
 * to `acknowledgeDailyItem` exactly as the old home screen did (same action,
 * same read-back message), behind a confirm sheet. The app never un-pays:
 * a ticked row cannot be unticked.
 */
export function PayLists({ picture }: { picture: DailyPicture }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [acked, setAcked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<DailyLine | null>(null);
  const [confirmAmount, setConfirmAmount] = useState("");
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showPaid, setShowPaid] = useState(false);
  const [showReceived, setShowReceived] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const payHeading = useRef<HTMLDivElement>(null);

  const lines = useMemo(
    () =>
      picture.items.map((item) => ({
        ...item,
        paid: item.paid || (acked.includes(item.id) && item.type !== "INCOME"),
        received: item.received || (acked.includes(item.id) && item.type === "INCOME"),
      })),
    [picture.items, acked],
  );
  const incomes = lines.filter((x) => x.type === "INCOME");
  const bills = lines.filter((x) => ["HARD", "BILLS", "EXCEPTIONAL"].includes(x.type) && x.amount !== 0);
  const transport = lines.filter((x) => x.type === "TRANSPORT");
  const open = bills.filter((x) => !x.paid).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const paid = bills.filter((x) => x.paid);
  const waiting = incomes.filter((x) => !x.received);
  const received = incomes.filter((x) => x.received);
  const until = formatShortDate(picture.end);

  const openTick = (item: DailyLine, el: HTMLButtonElement) => {
    trigger.current = el;
    setConfirmError(null);
    setConfirmAmount(item.amount === null ? "" : String(item.amount).replace(".", ","));
    setConfirm(item);
  };

  const submit = () => {
    const item = confirm;
    if (!item || pending) return;
    const typed = parseTypedAmount(confirmAmount);
    if (typed === "invalid") {
      setConfirmError("Enter the amount you paid (greater than 0).");
      return;
    }
    setConfirmError(null);
    startTransition(async () => {
      const result = await acknowledgeDailyItem(item.id, typed === item.amount ? null : typed);
      if (result.ok) {
        setAcked((prev) => [...prev, item.id]);
        setConfirm(null);
        setToast(result.message);
        router.refresh();
      } else {
        setConfirmError(result.message);
      }
    });
  };

  const isIncome = confirm?.type === "INCOME";

  return (
    <>
      <div ref={payHeading} tabIndex={-1}>
        <SectionHeader title={`What I need to pay until ${until}`} id="pay" />
      </div>
      <p className={styles.sectionNote}>
        <span className={styles.badge}>{open.length} open items</span>{" "}
        Unpaid obligations until the next payday: {formatEuro(knownSum(open))}. You pay, then tick it here.
      </p>
      <div className="glass">
        <ListGroupInner header={`Payments remaining · ${formatEuro(knownSum(open))}`}>
          {open.map((item) => (
            <TickRow key={item.id} item={item} done={false} busy={pending} onTick={openTick} />
          ))}
        </ListGroupInner>
        {open.length === 0 ? (
          <p className={styles.allDone}>
            <CheckCircle2 aria-hidden="true" />
            All payments are done!
          </p>
        ) : null}
        <button type="button" className={styles.listFoot} aria-expanded={showPaid} onClick={() => setShowPaid((x) => !x)}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            Paid ({paid.length})
            <ChevronRight aria-hidden="true" size={16} style={{ transform: showPaid ? "rotate(90deg)" : undefined }} />
          </span>
          <span>{formatEuro(knownSum(paid))}</span>
        </button>
        {showPaid ? (
          <ListGroupInner label="Paid">
            {paid.map((item) => (
              <TickRow key={item.id} item={item} done busy={false} onTick={openTick} />
            ))}
          </ListGroupInner>
        ) : null}
        {transport.length ? (
          <p className={styles.listNote}>
            Budgeted for transport: {formatEuro(knownSum(transport))} is already in your obligations. No tick needed — the purchases of
            fuel and tolls are read from the transactions.
          </p>
        ) : null}
      </div>

      <SectionHeader title="Expected income" detail={formatEuro(picture.incomeExpected)} id="income" />
      <p className={styles.sectionNote}>
        Only what hasn&apos;t arrived yet. Already received: {formatEuro(picture.incomeReceived)}.
      </p>
      <div className="glass">
        {waiting.length ? (
          <ListGroupInner label="Expected income">
            {waiting.map((item) => (
              <TickRow key={item.id} item={item} done={false} busy={pending} onTick={openTick} />
            ))}
          </ListGroupInner>
        ) : (
          <p className={styles.allDone}>
            <CheckCircle2 aria-hidden="true" />
            All the cycle&apos;s income has arrived.
          </p>
        )}
        <button type="button" className={styles.listFoot} aria-expanded={showReceived} onClick={() => setShowReceived((x) => !x)}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            Received ({received.length})
            <ChevronRight aria-hidden="true" size={16} style={{ transform: showReceived ? "rotate(90deg)" : undefined }} />
          </span>
          <span>{formatEuro(picture.incomeReceived)}</span>
        </button>
        {showReceived ? (
          <ListGroupInner label="Received">
            {received.map((item) => (
              <TickRow key={item.id} item={item} done busy={false} onTick={openTick} />
            ))}
          </ListGroupInner>
        ) : null}
      </div>

      <Sheet
        open={confirm !== null}
        onClose={() => !pending && setConfirm(null)}
        title={isIncome ? "Received" : "Paid"}
        description={confirm ? `${dailyLineLabel(confirm.name)} · ${formatEuro(confirm.amount)}` : undefined}
        triggerRef={trigger}
        fallbackFocus={() => payHeading.current}
      >
        <div className={styles.confirmBody}>
          <p>
            {isIncome
              ? "Records that the amount has already arrived in the account."
              : "Records that you have already paid. The app does not make payments and does not undo a payment."}
          </p>
          <label className={styles.amountField}>
            {isIncome ? `Amount received (${currencySymbol})` : `Amount paid (${currencySymbol})`}
            <input
              name="paidAmount"
              type="text"
              inputMode="decimal"
              value={confirmAmount}
              onChange={(event) => setConfirmAmount(event.target.value)}
              disabled={pending}
            />
            <span className={styles.amountHint}>Change it if you paid a different amount.</span>
          </label>
          {confirmError ? (
            <p role="alert" className={styles.alert}>
              {confirmError}
            </p>
          ) : null}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={submit} disabled={pending}>
              {pending ? "Saving…" : isIncome ? "Yes, received" : "Yes, paid"}
            </button>
            <button type="button" className={styles.secondary} onClick={() => setConfirm(null)} disabled={pending}>
              Cancel
            </button>
          </div>
        </div>
      </Sheet>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

/** A ListGroup's list without its own glass card (several lists share one card here). */
function ListGroupInner({ header, label, children }: { header?: string; label?: string; children: ReactNode }) {
  return (
    <ListGroup header={header} label={label} bare>
      {children}
    </ListGroup>
  );
}
