"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import { useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";

import {
  saveAccount,
  saveBill,
  saveGoal,
  saveInsurance,
  saveObligation,
  saveTransaction,
  type ActionResult,
} from "@/app/actions/finance";
import { athensToday } from "@/components/glass/format";

import styles from "./forms.module.css";
import {
  CREATE_HIDDEN,
  FIELD_NAMES,
  FREQUENCIES,
  fieldsFor,
  greekFieldErrors,
  greekServerMessage,
  isPaidStatus,
  readBackPairs,
  readBackSentence,
  validate,
  type FieldErrors,
  type FieldSpec,
  type FormKind,
  type FormMode,
  type FormValues,
} from "./form-spec";
import { useRetainedActionForm } from "./use-retained-action-form";

const ACTIONS = {
  transaction: saveTransaction,
  bill: saveBill,
  insurance: saveInsurance,
  goal: saveGoal,
  account: saveAccount,
  obligation: saveObligation,
} as const;

export type FormOptions = { accounts: string[]; categories: string[] };

export type RecordFormProps = {
  kind: FormKind;
  mode: FormMode;
  /** Edit: the record (every key is sent; the visible ones can change). Create: optional defaults. */
  values?: FormValues;
  options?: FormOptions;
  /** Called once per successful save with the action's read-back record and a sentence built from it. */
  onSaved?: (data: Record<string, unknown>, sentence: string) => void;
  /** Show the read-back inside the form (edit sheets). Quick Add closes and toasts instead. */
  inlineReadBack?: boolean;
  /** Small print under the button. */
  note?: string;
};

const str = (v: unknown) => (v == null ? "" : String(v));

/**
 * One form for every record kind: Quick Add (create) and the edit sheets
 * (edit). One glass group of iOS rows, big amount first, Greek labels and
 * Greek validation, wired to the existing Server Action of the kind with the
 * same field names. Values survive a failed save (useRetainedActionForm), and
 * success is only ever reported from the action's read-back.
 */
export function RecordForm({ kind, mode, values = {}, options, onSaved, inlineReadBack, note }: RecordFormProps) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(ACTIONS[kind], null);
  const { formRef, retainOnSubmit } = useRetainedActionForm(state);
  const id = useId();
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [txType, setTxType] = useState(str(values.type) || "Expense");
  const [recurring, setRecurring] = useState(false);
  const savedRef = useRef<ActionResult | null>(null);
  const onSavedRef = useRef(onSaved);
  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  const paidLocked = mode === "edit" && isPaidStatus(values.status);
  const all = fieldsFor(kind, mode);
  const visible = all.filter((f) => !(f.name === "status" && paidLocked) && (!f.types || f.types.includes(txType)));
  const visibleNames = new Set(visible.map((f) => f.name));

  useEffect(() => {
    if (!state?.ok || savedRef.current === state) return;
    savedRef.current = state;
    onSavedRef.current?.(state.data as Record<string, unknown>, readBackSentence(kind, state.data as Record<string, unknown>));
  }, [kind, state]);

  const serverErrors = state && !state.ok ? greekFieldErrors(state.fieldErrors, all) : {};
  const errors: FieldErrors = Object.keys(clientErrors).length ? clientErrors : serverErrors;
  const hiddenErrors = Object.entries(errors).filter(([name]) => !visibleNames.has(name) && name !== "frequency");

  const hidden: [string, string][] =
    mode === "edit"
      ? Object.entries(values)
          .filter(([key]) => !visibleNames.has(key))
          .map(([key, value]) => [key, str(value)])
      : [
          ...Object.entries(CREATE_HIDDEN[kind] ?? {}),
          ...Object.entries(values).filter(([key]) => !visibleNames.has(key)).map(([key, value]) => [key, str(value)] as [string, string]),
        ];
  if (kind === "bill" && mode === "create" && recurring) hidden.push(["isRecurring", "true"]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget);
    const entries: Record<string, string> = {};
    for (const [key, value] of data.entries()) if (typeof value === "string") entries[key] = value;
    const found = validate(visible, entries);
    if (kind === "bill" && recurring && !entries.frequency) found.frequency = "Choose how often it repeats.";
    setClientErrors(found);
    if (Object.keys(found).length) {
      event.preventDefault();
      const first = Object.keys(found)[0];
      event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    retainOnSubmit(event);
  };

  // An error goes away as soon as its field is edited.
  const clearError = (event: FormEvent<HTMLFormElement>) => {
    const name = (event.target as HTMLInputElement).name;
    if (name && clientErrors[name]) {
      setClientErrors((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    }
  };

  const errorId = (name: string) => `${id}-${name}-error`;
  const describe = (name: string) => (errors[name] ? errorId(name) : undefined);
  const errorLine = (name: string) =>
    errors[name] ? (
      <p className={styles.fieldError} id={errorId(name)}>
        {errors[name]}
      </p>
    ) : null;

  const initialFor = (field: FieldSpec): string => {
    if (mode === "edit" || field.name in values) return str(values[field.name]);
    if (field.initial === "today") return athensToday();
    if (field.name === "status" && kind === "transaction") return txType === "Income" ? "Pending" : "Confirmed";
    return field.initial ?? "";
  };

  const listId = (list: string) => `${id}-${list}`;
  const renderField = (field: FieldSpec) => {
    const initial = initialFor(field);
    const common = {
      id: `${id}-${field.name}`,
      name: field.name,
      "aria-invalid": errors[field.name] ? true : undefined,
      "aria-describedby": describe(field.name),
      "aria-required": field.required || undefined,
    };
    if (field.type === "amount") {
      return (
        <div key={field.name} className={styles.amountRow}>
          <div className={styles.amount}>
            <label className={styles.amountLabel} htmlFor={`${id}-${field.name}`}>
              {field.label}
            </label>
            <input
              {...common}
              className={styles.amountInput}
              type="number"
              step="0.01"
              inputMode="decimal"
              placeholder={field.placeholder ?? "0,00"}
              defaultValue={initial}
            />
          </div>
          {errorLine(field.name)}
        </div>
      );
    }
    let control;
    if (field.type === "select") {
      const choices = field.list === "accounts"
        ? (options?.accounts ?? []).map((a) => ({ value: a, label: a }))
        : field.choices ?? [];
      const known = !initial || choices.some((c) => c.value === initial);
      const isType = field.name === "type" && kind === "transaction";
      control = (
        <select
          key={field.name === "status" && kind === "transaction" && mode === "create" ? `status-${txType}` : field.name}
          {...common}
          className={styles.rowInput}
          {...(isType ? { value: txType, onChange: (e) => setTxType(e.target.value) } : { defaultValue: initial })}
        >
          {field.required && initial && known ? null : <option value="">{field.list === "accounts" ? "Choose account" : "—"}</option>}
          {known ? null : <option value={initial}>{initial}</option>}
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      );
    } else if (field.type === "textarea") {
      control = <textarea {...common} className={`${styles.rowInput} ${styles.textarea}`} rows={2} defaultValue={initial} />;
    } else {
      control = (
        <input
          {...common}
          className={styles.rowInput}
          type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
          step={field.type === "number" ? "0.01" : undefined}
          inputMode={field.type === "number" ? "decimal" : undefined}
          placeholder={field.placeholder}
          list={field.list ? listId(field.list) : undefined}
          defaultValue={initial}
          autoComplete="off"
        />
      );
    }
    return (
      <div key={field.name} className={styles.rowWrap}>
        <div className={styles.row}>
          <label className={styles.rowLabel} htmlFor={`${id}-${field.name}`}>
            {field.label}
          </label>
          {control}
        </div>
        {errorLine(field.name)}
      </div>
    );
  };

  const amountFields = visible.filter((f) => f.type === "amount");
  const otherFields = visible.filter((f) => f.type !== "amount");

  return (
    <form ref={formRef} action={action} onSubmit={submit} onInput={clearError} onChange={clearError} className={styles.form} noValidate>
      {hidden.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {options?.accounts.length ? (
        <datalist id={listId("accounts")}>
          {options.accounts.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      ) : null}
      {options?.categories.length ? (
        <datalist id={listId("categories")}>
          {options.categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      ) : null}

      <div className={styles.group}>
        {amountFields.map((field) => renderField(field))}
        {otherFields.map((field) => renderField(field))}
        {kind === "bill" && mode === "create" ? (
          <>
            <div className={styles.rowWrap}>
              <div className={styles.row}>
                <label className={styles.rowLabel} htmlFor={`${id}-recurring`}>
                  Recurring
                </label>
                <input
                  id={`${id}-recurring`}
                  type="checkbox"
                  role="switch"
                  className={styles.switch}
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                />
              </div>
            </div>
            {recurring ? (
              <div className={styles.rowWrap}>
                <div className={styles.row}>
                  <label className={styles.rowLabel} htmlFor={`${id}-frequency`}>
                    Frequency
                  </label>
                  <select
                    id={`${id}-frequency`}
                    name="frequency"
                    className={styles.rowInput}
                    defaultValue=""
                    aria-invalid={errors.frequency ? true : undefined}
                    aria-describedby={describe("frequency")}
                  >
                    <option value="">Choose</option>
                    {FREQUENCIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                {errorLine("frequency")}
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      {paidLocked ? <p className={styles.note}>Declared paid: the status can&apos;t be changed from here.</p> : null}

      {state && !state.ok && !Object.keys(clientErrors).length ? (
        <div role="alert" className={styles.failed}>
          <CircleAlert aria-hidden="true" />
          <p>
            <b>Not saved.</b> {greekServerMessage(state.message)}
            {hiddenErrors.map(([name, message]) => (
              <span key={name} className={styles.failedField}>
                {FIELD_NAMES[name] ?? name}: {message}
              </span>
            ))}
          </p>
        </div>
      ) : null}

      {inlineReadBack && state?.ok ? (
        <div role="status" className={styles.saved}>
          <CheckCircle2 aria-hidden="true" />
          <div>
            <p className={styles.savedTitle}>Saved and verified in the sheet.</p>
            <dl className={styles.savedList}>
              {readBackPairs(kind, state.data as Record<string, unknown>).map(([k, v]) => (
                <div key={k} style={{ display: "contents" }}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}

      <button type="submit" className={styles.primary} disabled={pending}>
        {pending ? "Verifying…" : "Save with verification"}
      </button>
      <p className={styles.note}>{note ?? "Written to the sheet and read back before it is shown as saved."}</p>
    </form>
  );
}
