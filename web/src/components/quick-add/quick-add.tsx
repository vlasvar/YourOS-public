"use client";

import { ArrowLeftRight, CreditCard, Landmark, Plus, Receipt, ShieldCheck, Target } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { getQuickAddOptions } from "@/app/actions/finance";
import { RecordForm, type FormOptions } from "@/components/forms/record-form";
import { CREATE_TITLES, KIND_TITLES, type FormKind } from "@/components/forms/form-spec";
import formStyles from "@/components/forms/forms.module.css";
import { Sheet, Toast, athensToday, metricVar, type MetricColor } from "@/components/glass";
import glassStyles from "@/components/glass/glass.module.css";

import styles from "./quick-add.module.css";
import { getQuickAddRecords, type QuickAddRecords } from "./records";

type Tile = { kind: FormKind; color: MetricColor; icon: ReactNode; hint: string };

/** Plan §3.5: the six kinds, 2 × 3. */
export const TILES: Tile[] = [
  { kind: "transaction", color: "spend", icon: <ArrowLeftRight />, hint: "Expense, income, transfer" },
  { kind: "bill", color: "bills", icon: <Receipt />, hint: "Something due" },
  { kind: "insurance", color: "health", icon: <ShieldCheck />, hint: "Policy" },
  { kind: "goal", color: "goal", icon: <Target />, hint: "Savings" },
  { kind: "account", color: "cash", icon: <Landmark />, hint: "New balance" },
  { kind: "obligation", color: "debt", icon: <CreditCard />, hint: "New balance" },
];

type QuickAddApi = { open: (trigger: HTMLElement | null) => void };

const QuickAddContext = createContext<QuickAddApi | null>(null);

/** The round "+" for the Hero / PageHeader action slot. Renders nothing outside the provider. */
export function QuickAddButton() {
  const api = useContext(QuickAddContext);
  if (!api) return null;
  return (
    <button
      type="button"
      className={glassStyles.roundAdd}
      aria-label="Quick add"
      aria-haspopup="dialog"
      data-quick-add-trigger=""
      onClick={(event) => api.open(event.currentTarget)}
    >
      <Plus aria-hidden="true" strokeWidth={2.6} />
    </button>
  );
}

function RecordPicker({
  kind,
  records,
  error,
  onRetry,
  options,
  onSaved,
}: {
  kind: "account" | "obligation";
  records: QuickAddRecords | null;
  error: boolean;
  onRetry: () => void;
  options: FormOptions;
  onSaved: (data: Record<string, unknown>, sentence: string) => void;
}) {
  const [selected, setSelected] = useState("");
  const list = kind === "account" ? records?.accounts : records?.obligations;
  const record = list?.find((r) => String(r.recordId) === selected) ?? null;
  const label = kind === "account" ? "Account" : "Debt";
  if (error) {
    return (
      <div role="alert" className={formStyles.failed}>
        <p>
          <b>The records didn&apos;t load.</b>{" "}
          <button type="button" className={formStyles.secondary} onClick={onRetry}>
            Try again
          </button>
        </p>
      </div>
    );
  }
  if (!list) return <p className={formStyles.loading}>Loading…</p>;
  if (!list.length) return <p className={formStyles.loading}>There are no active records.</p>;
  return (
    <div className={formStyles.picker}>
      <div className={formStyles.group}>
        <div className={formStyles.row}>
          <label className={formStyles.rowLabel} htmlFor={`quick-add-${kind}-picker`}>
            {label}
          </label>
          <select id={`quick-add-${kind}-picker`} className={formStyles.rowInput} value={selected} onChange={(e) => setSelected(e.target.value)} data-autofocus="">
            <option value="">Choose</option>
            {list.map((r) => (
              <option key={String(r.recordId)} value={String(r.recordId)}>
                {String(r.name ?? r.recordId)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {record ? (
        <RecordForm
          key={selected}
          kind={kind}
          mode="edit"
          values={kind === "account" ? { ...record, balanceAsOf: athensToday() } : record}
          options={options}
          onSaved={onSaved}
          note={
            kind === "account"
              ? "Updates the account's confirmed balance in the sheet Accounts and reads it back."
              : "Updates the debt in the sheet Obligations and reads it back. It does not make a payment."
          }
        />
      ) : (
        <p className={formStyles.note}>Accounts and debts are not created here; the balance of an existing record is updated.</p>
      )}
    </div>
  );
}

/**
 * Quick Add (plan §3.5): a round "+" in the header opens a glass Sheet with
 * six coloured tiles; each tile opens the shared RecordForm wired to the
 * existing Server Action. Success closes the sheet and toasts the action's
 * read-back; a failure keeps the sheet open with the server message.
 */
export function QuickAddProvider({ children, accounts = [], categories = [] }: { children: ReactNode; accounts?: string[]; categories?: string[] }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FormKind | null>(null);
  const [options, setOptions] = useState<FormOptions>({ accounts, categories });
  const [records, setRecords] = useState<QuickAddRecords | null>(null);
  const [recordsError, setRecordsError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const optionsLoaded = useRef(accounts.length > 0 || categories.length > 0);
  const bodyRef = useRef<HTMLDivElement>(null);

  const api = useMemo<QuickAddApi>(
    () => ({
      open: (trigger) => {
        triggerRef.current = trigger;
        setKind(null);
        setOpen(true);
      },
    }),
    [],
  );

  useEffect(() => {
    if (!open || optionsLoaded.current) return;
    optionsLoaded.current = true;
    getQuickAddOptions()
      .then(setOptions)
      .catch(() => {
        optionsLoaded.current = false;
      });
  }, [open]);

  const loadRecords = useCallback(() => {
    setRecordsError(false);
    getQuickAddRecords()
      .then(setRecords)
      .catch(() => setRecordsError(true));
  }, []);

  // Move focus into the chosen form (its big amount / picker), or back to the tiles,
  // in the same commit that shows it: a deferred focus would land after the user
  // has started typing and pull the caret out of the field they are in.
  useLayoutEffect(() => {
    if (!open) return;
    const body = bodyRef.current;
    if (!body) return;
    const target = kind
      ? body.querySelector<HTMLElement>("[data-autofocus], form input:not([type=hidden]), form select")
      : body.querySelector<HTMLElement>("[data-tile]");
    target?.focus();
  }, [kind, open]);

  // Stable: the Sheet re-runs its focus-on-open effect whenever this changes, so a
  // new function on every render (e.g. when the suggestions arrive while the user
  // is typing) would move focus back to the top of the sheet mid-word.
  // The restore runs a frame after the sheet closes; if a dialog is open again by
  // then (reopened, or another sheet), leave focus where that dialog put it.
  const fallbackFocus = useCallback(
    () => (document.querySelector('[role="dialog"]') ? null : document.querySelector<HTMLElement>("[data-quick-add-trigger]")),
    [],
  );

  const close = useCallback(() => {
    setOpen(false);
    setKind(null);
  }, []);

  const saved = useCallback(
    (_data: Record<string, unknown>, sentence: string) => {
      setOpen(false);
      setKind(null);
      setRecords(null);
      setToast(sentence);
    },
    [],
  );

  return (
    <QuickAddContext.Provider value={api}>
      {children}
      <Sheet
        open={open}
        onClose={close}
        title={kind ? CREATE_TITLES[kind] : "Quick add"}
        description={kind ? undefined : "What do you want to record?"}
        triggerRef={triggerRef}
        fallbackFocus={fallbackFocus}
      >
        <div ref={bodyRef} className={styles.body}>
          {kind ? (
            <>
              <button type="button" className={styles.back} onClick={() => setKind(null)}>
                <span aria-hidden="true">‹</span> All types
              </button>
              {kind === "account" || kind === "obligation" ? (
                <RecordPicker kind={kind} records={records} error={recordsError} onRetry={loadRecords} options={options} onSaved={saved} />
              ) : (
                <RecordForm key={kind} kind={kind} mode="create" options={options} onSaved={saved} />
              )}
            </>
          ) : (
            <ul className={styles.tiles} aria-label="Record type">
              {TILES.map((tile) => (
                <li key={tile.kind}>
                  <button
                    type="button"
                    className={styles.tile}
                    data-tile=""
                    style={{ "--tile": metricVar(tile.color) } as CSSProperties}
                    onClick={() => {
                      if ((tile.kind === "account" || tile.kind === "obligation") && !records) loadRecords();
                      setKind(tile.kind);
                    }}
                  >
                    <span className={styles.tileIcon} aria-hidden="true">
                      {tile.icon}
                    </span>
                    <span className={styles.tileLabel}>{KIND_TITLES[tile.kind]}</span>
                    <span className={styles.tileHint}>{tile.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
      <Toast message={toast} onDismiss={() => setToast(null)} duration={6000} />
    </QuickAddContext.Provider>
  );
}
