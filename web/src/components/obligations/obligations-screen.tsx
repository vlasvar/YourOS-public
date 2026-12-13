"use client";

import { Check, CheckCircle2, ChevronRight } from "lucide-react";
import { useMemo, useRef, useState, useTransition } from "react";

import { acknowledgeDailyItem } from "@/app/actions/daily";
import { parseTypedAmount } from "@/components/summary/pay-lists";
import {
  CalendarIcon,
  EmptyState,
  PageHeader,
  ListGroup,
  ListRow,
  Ring,
  SectionHeader,
  Segmented,
  Sheet,
  StatusChip,
  Toast,
  formatAthensTime,
  formatEuro,
  formatShortDate,
  formatWeekdayShort,
  type ChipStatus,
} from "@/components/glass";
import { dailyLineLabel } from "@/lib/daily-labels";
import { dmy } from "@/lib/insights/dates";
import {
  NEXT_SOURCE_LABEL,
  deriveTab,
  sumAmounts,
  type AmountTotal,
  type ObligationItem,
  type ObligationTab,
  type Settled,
} from "@/lib/obligations-model";
import type { ObligationsPageData } from "@/lib/obligations";

import { QuickAddButton } from "@/components/quick-add/quick-add";

import { CalendarButton } from "./calendar-button";
import { IntakeSection } from "./intake-section";
import { MarkPaidSheet } from "./mark-paid-sheet";
import styles from "./obligations.module.css";

export const HINT = "Anything due after the end of the cycle is paid from the next payday.";
const TAB_OPTIONS = [
  { value: "this", label: "This cycle", shortLabel: "This" },
  { value: "next", label: "Next cycle", shortLabel: "Next" },
  { value: "paid", label: "Paid", shortLabel: "Paid" },
] as const;
const PAGE = 100;

type Ok = Extract<ObligationsPageData, { ok: true }>;

/** "—" when nothing is known, the known sum otherwise (never 0 for unknown). */
export function totalText(t: AmountTotal, emptyText = "Nothing open"): string {
  if (t.count === 0) return emptyText;
  return t.allUnknown ? "—" : formatEuro(t.known);
}
export const unknownNote = (t: AmountTotal) =>
  t.unknownCount > 0 && !t.allUnknown ? `+ ${t.unknownCount} with an unknown amount` : t.allUnknown ? `${t.unknownCount} with an unknown amount` : null;

function Chips({ item, today }: { item: ObligationItem; today: string }) {
  const chips: { status: ChipStatus; label?: string }[] = [];
  if (item.status === "paid") chips.push({ status: "paid" });
  else if (item.status === "disputed") chips.push({ status: "overdue", label: "Disputed" });
  else if (item.status === "needs-review") chips.push({ status: "estimate", label: "To review" });
  else if (item.due && item.due < today) chips.push({ status: "overdue" });
  else if (item.source === "projected") chips.push({ status: "estimate", label: NEXT_SOURCE_LABEL.projected });
  else if (item.source === "registered") chips.push({ status: "open", label: NEXT_SOURCE_LABEL.registered });
  else chips.push({ status: "open" });
  if (item.amount == null) chips.push({ status: "unknown", label: "Unknown amount" });
  return (
    <span className={styles.chips}>
      {chips.map((c) => (
        <StatusChip key={c.label ?? c.status} status={c.status} label={c.label} />
      ))}
    </span>
  );
}

function subtitleOf(item: ObligationItem, today: string) {
  const when =
    item.status === "paid"
      ? item.paidOn
        ? `Paid ${formatShortDate(item.paidOn)}${item.due ? ` · Due ${formatShortDate(item.due)}` : ""}`
        : item.due
          ? `Due ${formatShortDate(item.due)}`
          : "No date"
      : item.due
        ? `Due ${formatShortDate(item.due)}`
        : "No date";
  return (
    <>
      {when}
      <Chips item={item} today={today} />
    </>
  );
}

function Row({
  item,
  today,
  busy,
  onOpen,
  onTick,
}: {
  item: ObligationItem;
  today: string;
  busy: boolean;
  onOpen: (item: ObligationItem) => void;
  onTick: (item: ObligationItem, el: HTMLButtonElement) => void;
}) {
  const done = item.status === "paid";
  const label = dailyLineLabel(item.name);
  return (
    <ListRow
      title={<span className={done ? styles.strike : undefined}>{label}</span>}
      subtitle={subtitleOf(item, today)}
      amount={item.amount}
      onClick={() => onOpen(item)}
      trailing={
        item.tick.kind === "none" && !done ? undefined : (
        <button
          type="button"
          className={styles.tick}
          aria-label={`Paid ${label}`}
          aria-pressed={done}
          data-tick-kind={item.tick.kind === "daily" ? "confirm" : "form"}
          disabled={done || busy}
          onClick={(event) => onTick(item, event.currentTarget)}
        >
          <span>
            <Check aria-hidden="true" strokeWidth={3} />
          </span>
        </button>
        )
      }
    />
  );
}

function DetailSheet({ item, onClose, today }: { item: ObligationItem | null; onClose: () => void; today: string }) {
  const fields: [string, string | null][] = item
    ? [
        ["Amount", item.amount == null ? "Unknown" : formatEuro(item.amount)],
        ["Due", item.due ? dmy(item.due) : "No date"],
        ["Status", { open: "Open", "needs-review": "To review", disputed: "Disputed", paid: "Paid" }[item.status]],
        ["Origin", item.source ? NEXT_SOURCE_LABEL[item.source] : null],
        ["Budget category", item.tier],
        ["Paid at", item.paidOn ? dmy(item.paidOn) : null],
        ["Category", item.category || null],
        ["Owner", item.owner || null],
        ["Payment account", item.paymentAccount],
        ["Evidence status", item.evidence],
        ["Source", item.sourceEvidence],
        ["Obligation ID", item.obligationId],
        ["Notes", item.notes],
        ["Record ID", item.id],
        ["ID Schedule", item.scheduleId && item.scheduleId !== item.id ? item.scheduleId : null],
      ]
    : [];
  const canCalendar = item != null && item.status !== "paid" && item.due != null && item.scheduleId != null;
  return (
    <Sheet
      open={item !== null}
      onClose={onClose}
      title={item ? dailyLineLabel(item.name) : "Obligation"}
      description={item ? "All the obligation's details as they are in the sheet." : undefined}
    >
      {item ? (
        <>
          <dl className={styles.fields}>
            {fields.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v ?? "—"}</dd>
              </div>
            ))}
          </dl>
          {item.tick.kind === "none" && item.status !== "paid" ? (
            <p className={styles.small}>It isn&apos;t in the sheet yet: it will be written to the budget on payday, and then you can mark it as paid.</p>
          ) : null}
          <div className={styles.detailActions}>
            <Chips item={item} today={today} />
            {canCalendar ? <CalendarButton recordId={item.id} name={dailyLineLabel(item.name)} /> : null}
          </div>
        </>
      ) : null}
    </Sheet>
  );
}

export function ObligationsScreen({ data, initialTab }: { data: Ok; initialTab: ObligationTab }) {
  const { model, paymentAccounts, candidates } = data;
  const [tab, setTab] = useState<ObligationTab>(initialTab);
  const [settled, setSettled] = useState<Settled>({});
  const [detail, setDetail] = useState<ObligationItem | null>(null);
  const [confirm, setConfirm] = useState<ObligationItem | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmAmount, setConfirmAmount] = useState("");
  const [markItem, setMarkItem] = useState<ObligationItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showPaid, setShowPaid] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [pending, startTransition] = useTransition();
  const trigger = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLDivElement>(null);

  const view = useMemo(() => deriveTab(model, tab, settled), [model, tab, settled]);
  const today = model.today;
  const fallbackFocus = () => heading.current;

  const changeTab = (next: ObligationTab) => {
    setTab(next);
    setShowPaid(false);
    setShown(PAGE);
    // URL only: no navigation, no server read.
    try {
      window.history.replaceState(null, "", `?tab=${next}`);
    } catch {
      /* ignore */
    }
  };

  const onTick = (item: ObligationItem, el: HTMLButtonElement) => {
    trigger.current = el;
    if (item.tick.kind === "daily") {
      setConfirmError(null);
      setConfirmAmount(item.amount === null ? "" : String(item.amount).replace(".", ","));
      setConfirm(item);
    } else {
      setMarkItem(item);
    }
  };

  const settle = (item: ObligationItem, amount: number | null, paidOn: string) =>
    setSettled((s) => ({ ...s, [item.id]: { amount, paidOn } }));

  const submitConfirm = () => {
    const item = confirm;
    if (!item || item.tick.kind !== "daily" || pending) return;
    const lineId = item.tick.lineId;
    const typed = parseTypedAmount(confirmAmount);
    if (typed === "invalid") {
      setConfirmError("Enter the amount you paid (greater than 0).");
      return;
    }
    setConfirmError(null);
    startTransition(async () => {
      const result = await acknowledgeDailyItem(lineId, typed === item.amount ? null : typed);
      if (result.ok) {
        settle(item, typed ?? item.amount, today);
        setConfirm(null);
        setToast(result.message);
      } else {
        setConfirmError(result.message);
      }
    });
  };

  const cycleName = tab === "next" ? "Next cycle" : "This cycle";
  const ringLabel =
    view.paidShare == null
      ? "There are no obligations in the cycle"
      : `Paid share of the cycle: ${Math.round(view.paidShare * 100)}%`;
  const headNote =
    tab === "paid"
      ? `${view.paid.length} payments in total`
      : [
          `${view.open.count} open items`,
          unknownNote(view.open),
          view.undated.length ? `${view.undated.length} undated (not in the total)` : null,
          view.later.length ? `${view.later.length} later (not in the total)` : null,
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <>
      <PageHeader
        title="Obligations"
        detail={`Read at ${formatAthensTime(data.refreshedAt)}`}
        lead={`Cycle ${model.cycle.label.charAt(0).toUpperCase()}${model.cycle.label.slice(1)} · until ${formatShortDate(model.cycle.end)}`}
        action={<QuickAddButton />}
      />
      <div className={styles.segWrap} ref={heading} tabIndex={-1}>
        <Segmented label="Obligations view" fullWidth onGlow options={TAB_OPTIONS} value={tab} onChange={changeTab} />
      </div>

      <section className="glass glass-card" aria-label={`Summary: ${tab === "paid" ? "Paid" : cycleName}`}>
        <div className={styles.headTop}>
          <div>
            <span className={styles.headLabel}>{tab === "paid" ? "Paid" : `Open · ${cycleName}`}</span>
            <div className={styles.headValue} data-testid="head-total">
              {tab === "paid" ? totalText(view.paidTotal, "No payments") : totalText(view.open)}
            </div>
            <div className={styles.headNote}>{headNote}</div>
          </div>
          <Ring progress={view.paidShare} color="cash" label={ringLabel} />
        </div>
        <dl className={styles.stats}>
          <div>
            <dt>{tab === "paid" ? "Total paid" : "Paid"}</dt>
            <dd>
              {totalText(view.paidTotal, "—")}
              {unknownNote(view.paidTotal) ? <span style={{ display: "block", fontSize: 12, fontWeight: 500, color: "var(--fg-2)" }}>{unknownNote(view.paidTotal)}</span> : null}
            </dd>
          </div>
          <div>
            <dt>{tab === "paid" ? "Count" : "Open / paid"}</dt>
            <dd>{tab === "paid" ? view.paid.length : `${view.open.count} / ${view.paid.length}`}</dd>
          </div>
          <div>
            <dt>Payday</dt>
            <dd>{formatShortDate(view.payday)}</dd>
          </div>
        </dl>
      </section>

      {tab !== "paid" ? (
        <>
          <p className={styles.sectionNote}>
            {tab === "next" && model.cycle.next
              ? `Cycle ${formatShortDate(model.cycle.next.start)} – ${formatShortDate(model.cycle.next.end)}: the current cycle's recurring lines, what is already registered, and the open records of the “Schedule”.`
              : HINT}
          </p>
          {view.groups.length === 0 && view.undated.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 />}
              title={view.paid.length ? "All payments are done!" : tab === "next" ? "Nothing open for the next cycle" : "Nothing open in this cycle"}
              detail={view.paid.length ? undefined : "When an obligation is added to the sheet, it will appear here."}
            />
          ) : null}
          {view.groups.map((g) => (
            <ListGroup
              key={g.key}
              header={`${formatWeekdayShort(g.key)} ${formatShortDate(g.key)}${g.overdue ? " · Overdue" : ""} · ${totalText(g.total, "—")}`}
            >
              {g.items.map((item) => (
                <Row key={item.id} item={item} today={today} busy={pending} onOpen={setDetail} onTick={onTick} />
              ))}
            </ListGroup>
          ))}
          {view.undated.length ? (
            <ListGroup header={`No date · ${totalText(sumAmounts(view.undated), "—")}`}>
              {view.undated.map((item) => (
                <Row key={item.id} item={item} today={today} busy={pending} onOpen={setDetail} onTick={onTick} />
              ))}
            </ListGroup>
          ) : null}
          {view.later.length ? (
            <ListGroup header={`Later (after ${formatShortDate(model.cycle.next?.end ?? model.cycle.end)}) · not in the total`}>
              {view.later.map((item) => (
                <Row key={item.id} item={item} today={today} busy={pending} onOpen={setDetail} onTick={onTick} />
              ))}
            </ListGroup>
          ) : null}
          {view.paid.length ? (
            <div className="glass">
              <button type="button" className={styles.listFoot} style={{ borderTop: 0 }} aria-expanded={showPaid} onClick={() => setShowPaid((x) => !x)}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  Paid ({view.paid.length})
                  <ChevronRight aria-hidden="true" size={16} style={{ transform: showPaid ? "rotate(90deg)" : undefined }} />
                </span>
                <span>{totalText(view.paidTotal, "—")}</span>
              </button>
              {showPaid ? (
                <ListGroup label="Paid this cycle" bare>
                  {view.paid.map((item) => (
                    <Row key={item.id} item={item} today={today} busy={false} onOpen={setDetail} onTick={onTick} />
                  ))}
                </ListGroup>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <PaidHistory view={view} today={today} shown={shown} onMore={() => setShown((n) => n + PAGE)} onOpen={setDetail} />
      )}

      <IntakeSection candidates={candidates} />

      <DetailSheet item={detail} today={today} onClose={() => setDetail(null)} />

      <Sheet
        open={confirm !== null}
        onClose={() => !pending && setConfirm(null)}
        title="Paid"
        description={confirm ? `${dailyLineLabel(confirm.name)} · ${formatEuro(confirm.amount)}` : undefined}
        triggerRef={trigger}
        fallbackFocus={fallbackFocus}
      >
        <div className={styles.confirmBody}>
          <p>Records that you have already paid. The app does not make payments and does not undo a payment.</p>
          <label className={styles.field}>
            Amount paid (€)
            <input
              name="paidAmount"
              type="text"
              inputMode="decimal"
              value={confirmAmount}
              onChange={(event) => setConfirmAmount(event.target.value)}
              disabled={pending}
            />
            <span className={styles.small}>Change it if you paid a different amount.</span>
          </label>
          {confirmError ? (
            <p role="alert" className={styles.alert}>
              {confirmError}
            </p>
          ) : null}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={submitConfirm} disabled={pending}>
              {pending ? "Saving…" : "Yes, paid"}
            </button>
            <button type="button" className={styles.secondary} onClick={() => setConfirm(null)} disabled={pending}>
              Cancel
            </button>
          </div>
        </div>
      </Sheet>

      <MarkPaidSheet
        item={markItem}
        today={today}
        paymentAccounts={paymentAccounts}
        triggerRef={trigger}
        fallbackFocus={fallbackFocus}
        onClose={() => setMarkItem(null)}
        onDone={(item, done) => {
          settle(item, done.amount, done.paidOn);
          setMarkItem(null);
          setToast(done.message);
        }}
      />
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

function PaidHistory({
  view,
  today,
  shown,
  onMore,
  onOpen,
}: {
  view: ReturnType<typeof deriveTab>;
  today: string;
  shown: number;
  onMore: () => void;
  onOpen: (item: ObligationItem) => void;
}) {
  if (view.paid.length === 0) {
    return <EmptyState icon={<CalendarIcon />} title="There are no settled obligations yet" detail="Whatever you pay and tick will appear here, by month." />;
  }
  const groups = view.months
    .map((m, index) => {
      const before = view.months.slice(0, index).reduce((n, g) => n + g.items.length, 0);
      return { m, items: m.items.slice(0, Math.max(shown - before, 0)) };
    })
    .filter((g) => g.items.length);
  return (
    <>
      <SectionHeader title="Payment history" detail="newest first" />
      {groups.map(({ m, items }) => (
        <ListGroup key={m.key} header={`${m.label ?? "No date"} · ${totalText(m.total, "—")}`}>
          {items.map((item) => (
            <ListRow
              key={item.id}
              title={dailyLineLabel(item.name)}
              subtitle={subtitleOf(item, today)}
              amount={item.amount}
              onClick={() => onOpen(item)}
            />
          ))}
        </ListGroup>
      ))}
      {view.paid.length > shown ? (
        <button type="button" className={`${styles.secondary} ${styles.more}`} onClick={onMore}>
          Appearance more ({view.paid.length - shown})
        </button>
      ) : null}
    </>
  );
}
