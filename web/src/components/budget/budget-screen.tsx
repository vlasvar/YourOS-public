"use client";

import { currencySymbol } from "@/lib/locale";
import { useRef, useState, useTransition, type FormEvent } from "react";

import { addBudgetLine, saveBudgetLine } from "@/app/actions/budget";
import { EmptyState, ListGroup, ListRow, PageHeader, Sheet, formatEuro, formatShortDate } from "@/components/glass";
import {
  BUDGET_STATUSES,
  BUDGET_TIERS,
  cycleChoices,
  groupByCycle,
  validateNewLine,
  validatePatch,
  windowLabel,
  type BudgetLine,
  type WindowInput,
} from "@/lib/budget-model";

import styles from "./budget.module.css";

type Errors = Record<string, string>;

function Field({ label, name, error, children }: { label: string; name: string; error?: string; children: React.ReactNode }) {
  return (
    <label className={styles.field} htmlFor={name}>
      {label}
      {children}
      {error ? <span className={styles.fieldError} role="alert">{error}</span> : null}
    </label>
  );
}

function EditSheet({ line, onClose, onSaved }: { line: BudgetLine | null; onClose: () => void; onSaved: (message: string) => void }) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const close = () => {
    if (pending) return;
    setErrors({});
    setFailure(null);
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!line || pending) return;
    const form = new FormData(event.currentTarget);
    const input = {
      item: String(form.get("item") ?? ""),
      planned: String(form.get("planned") ?? ""),
      dueDate: String(form.get("dueDate") ?? ""),
      status: String(form.get("status") ?? ""),
    };
    // Send only what changed; the server re-validates everything.
    const changed: Partial<typeof input> & { window?: WindowInput } = {};
    const from = String(form.get("windowFrom") ?? "").trim();
    const to = String(form.get("windowTo") ?? "").trim();
    if (line.tier === "INCOME") {
      if (!from && !to) {
        if (line.window) changed.window = null;
      } else if (String(line.window?.from ?? "") !== from || String(line.window?.to ?? "") !== to) {
        changed.window = { from, to };
      }
    }
    if (input.item !== line.item) changed.item = input.item;
    if (input.planned.trim() !== (line.planned === null ? "" : String(line.planned).replace(".", ","))) changed.planned = input.planned;
    if (input.dueDate !== (line.dueDate ?? "")) changed.dueDate = input.dueDate;
    if (input.status !== line.status) changed.status = input.status;
    if (!Object.keys(changed).length) {
      setFailure("Nothing was changed.");
      return;
    }
    const checked = validatePatch(line, changed);
    setFailure(null);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    const actual = String(form.get("actualPaid") ?? "").trim();
    startTransition(async () => {
      const result = await saveBudgetLine(line.recordId, changed, actual || undefined);
      if (result.ok) {
        onSaved(result.message);
        onClose();
      } else {
        setErrors(result.errors ?? {});
        setFailure(result.message);
      }
    });
  };

  const settling = line !== null && !line.locked;
  return (
    <Sheet
      open={line !== null}
      onClose={close}
      title={line ? line.item : "Budget line"}
      description={line ? `${line.cycle} · ${line.tier} · ${line.recordId}` : undefined}
      triggerRef={triggerRef}
    >
      {line ? (
        <form className={styles.form} onSubmit={submit} noValidate key={`${line.recordId}-${line.status}-${line.planned}-${line.dueDate}`}>
          {line.locked ? (
            <p className={styles.hint}>
              This line is {line.status.toLowerCase()}. To change the plan, set the status back to Planned first.
              {line.actualPaid !== null ? ` Actual: ${formatEuro(line.actualPaid)}.` : ""}
            </p>
          ) : null}
          <Field label="Item" name="item" error={errors.item}>
            <input id="item" name="item" defaultValue={line.item} disabled={line.locked} aria-invalid={Boolean(errors.item)} maxLength={120} />
          </Field>
          <Field label={`Planned amount (${currencySymbol})`} name="planned" error={errors.planned}>
            <input
              id="planned"
              name="planned"
              inputMode="decimal"
              defaultValue={line.planned === null ? "" : String(line.planned).replace(".", ",")}
              disabled={line.locked}
              aria-invalid={Boolean(errors.planned)}
            />
          </Field>
          <Field label="Due date" name="dueDate" error={errors.dueDate}>
            <input id="dueDate" name="dueDate" type="date" defaultValue={line.dueDate ?? ""} disabled={line.locked} aria-invalid={Boolean(errors.dueDate)} />
          </Field>
          <Field label="Status" name="status" error={errors.status}>
            <select id="status" name="status" defaultValue={line.status} aria-invalid={Boolean(errors.status)}>
              {!BUDGET_STATUSES.includes(line.status as never) ? <option value={line.status}>{line.status || "—"}</option> : null}
              {BUDGET_STATUSES.filter((s) => (line.tier === "INCOME" ? s !== "Paid" : s !== "Received")).map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </Field>
          {line.tier === "INCOME" ? (
            <Field label="Expected between days of the month (leave empty for none)" name="windowFrom" error={errors.window}>
              <div className={styles.pair}>
                <input id="windowFrom" name="windowFrom" inputMode="numeric" placeholder="from, e.g. 1" defaultValue={line.window?.from ?? ""} disabled={line.locked} aria-invalid={Boolean(errors.window)} aria-label="Expected from day" />
                <input id="windowTo" name="windowTo" inputMode="numeric" placeholder="to, e.g. 10" defaultValue={line.window?.to ?? ""} disabled={line.locked} aria-invalid={Boolean(errors.window)} aria-label="Expected to day" />
              </div>
            </Field>
          ) : null}
          {settling ? (
            <Field label={`Actual amount (${currencySymbol}), only if it differs from the plan`} name="actualPaid">
              <input id="actualPaid" name="actualPaid" inputMode="decimal" placeholder={line.planned === null ? "" : String(line.planned).replace(".", ",")} />
            </Field>
          ) : null}
          {errors.locked ? <p role="alert" className={styles.alert}>{errors.locked}</p> : null}
          {failure ? <p role="alert" className={styles.alert}>{failure}</p> : null}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
            <button type="button" className={styles.secondary} onClick={close} disabled={pending}>Cancel</button>
          </div>
        </form>
      ) : null}
    </Sheet>
  );
}

function AddSheet({ open, cycles, currentCycle, onClose, onSaved }: { open: boolean; cycles: string[]; currentCycle: string; onClose: () => void; onSaved: (message: string) => void }) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const close = () => {
    if (pending) return;
    setErrors({});
    setFailure(null);
    onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const input = {
      cycle: String(form.get("cycle") ?? ""),
      tier: String(form.get("tier") ?? ""),
      item: String(form.get("item") ?? ""),
      planned: String(form.get("planned") ?? ""),
      dueDate: String(form.get("dueDate") ?? ""),
    };
    const checked = validateNewLine(input);
    setFailure(null);
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    startTransition(async () => {
      const result = await addBudgetLine(input);
      if (result.ok) {
        onSaved(result.message);
        onClose();
      } else {
        setErrors(result.errors ?? {});
        setFailure(result.message);
      }
    });
  };

  return (
    <Sheet open={open} onClose={close} title="Add a budget line" description="Starts as planned. Mark it paid later from its row." triggerRef={triggerRef}>
      {open ? (
        <form className={styles.form} onSubmit={submit} noValidate>
          <Field label="Cycle" name="cycle" error={errors.cycle}>
            <select id="cycle" name="cycle" defaultValue={currentCycle}>
              {cycles.map((cycle) => <option key={cycle} value={cycle}>{cycle}</option>)}
            </select>
          </Field>
          <Field label="Tier" name="tier" error={errors.tier}>
            <select id="tier" name="tier" defaultValue="BILLS">
              {BUDGET_TIERS.map((tier) => <option key={tier} value={tier}>{tier}</option>)}
            </select>
          </Field>
          <Field label="Item" name="item" error={errors.item}>
            <input id="item" name="item" aria-invalid={Boolean(errors.item)} maxLength={120} />
          </Field>
          <Field label={`Planned amount (${currencySymbol})`} name="planned" error={errors.planned}>
            <input id="planned" name="planned" inputMode="decimal" aria-invalid={Boolean(errors.planned)} />
          </Field>
          <Field label="Due date" name="dueDate" error={errors.dueDate}>
            <input id="dueDate" name="dueDate" type="date" aria-invalid={Boolean(errors.dueDate)} />
          </Field>
          {failure ? <p role="alert" className={styles.alert}>{failure}</p> : null}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={pending}>{pending ? "Saving…" : "Add line"}</button>
            <button type="button" className={styles.secondary} onClick={close} disabled={pending}>Cancel</button>
          </div>
        </form>
      ) : null}
    </Sheet>
  );
}

export function BudgetScreen({ lines, currentCycle, demo }: { lines: BudgetLine[]; currentCycle: string; demo: boolean }) {
  const groups = groupByCycle(lines, currentCycle);
  const [editing, setEditing] = useState<BudgetLine | null>(null);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPast, setShowPast] = useState(false);
  const live = groups.filter((g) => !g.past);
  const past = groups.filter((g) => g.past);

  const cycleCard = (group: (typeof groups)[number]) => (
    <section key={group.cycle} className="glass" aria-label={`Budget ${group.cycle}`}>
      <h2 className={styles.cycleTitle}>
        {group.cycle}
        {group.cycle === currentCycle ? " · current cycle" : ""}
      </h2>
      <dl className={styles.stats}>
        <div><dt>Planned income</dt><dd>{formatEuro(group.totals.income)}</dd></div>
        <div><dt>Planned spending</dt><dd>{formatEuro(group.totals.spending)}</dd></div>
        <div><dt>Margin</dt><dd className={group.totals.margin < 0 ? styles.negative : undefined}>{formatEuro(group.totals.margin)}</dd></div>
      </dl>
      <ListGroup bare label={`Lines of ${group.cycle}`}>
        {group.lines.map((line) => (
          <ListRow
            key={line.recordId}
            title={line.item || line.recordId}
            subtitle={[
              line.tier,
              line.window && !line.locked ? `expected ${windowLabel(line.window, line.cycle)}` : line.dueDate ? formatShortDate(line.dueDate) : "no date",
              line.status || "no status",
            ].join(" · ")}
            amount={line.planned}
            incoming={line.tier === "INCOME"}
            onClick={() => setEditing(line)}
          />
        ))}
      </ListGroup>
      {group.totals.unpriced ? <p className={styles.note}>{group.totals.unpriced} line(s) have no readable amount and are left out of the totals.</p> : null}
    </section>
  );

  return (
    <>
      <PageHeader
        title="Budget"
        lead="Planned amounts by cycle. These are estimates, not receipts: Transactions is the ledger."
        action={<button type="button" className={styles.addButton} onClick={() => setAdding(true)}>Add line</button>}
      />
      <div className={styles.stack}>
        {demo ? <p className={`glass ${styles.demoNote}`}>Demo data. Editing is switched off.</p> : null}
        {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
        {groups.length === 0 ? <EmptyState title="No budget lines" /> : null}
        {live.map(cycleCard)}
        {past.length ? (
          <>
            <button type="button" className={`glass ${styles.toggle}`} aria-expanded={showPast} onClick={() => setShowPast((x) => !x)}>
              {showPast ? "Hide earlier cycles" : `Show earlier cycles (${past.length})`}
            </button>
            {showPast ? past.map(cycleCard) : null}
          </>
        ) : null}
      </div>
      <EditSheet line={editing} onClose={() => setEditing(null)} onSaved={setNotice} />
      <AddSheet open={adding} cycles={cycleChoices(lines, currentCycle)} currentCycle={currentCycle} onClose={() => setAdding(false)} onSaved={setNotice} />
    </>
  );
}
