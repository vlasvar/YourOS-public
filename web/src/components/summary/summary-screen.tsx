"use client";
import { profile } from "@/lib/profile";

import { AlertTriangle, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Fragment, useRef, useState, useTransition, type ReactNode } from "react";

import {
  BagIcon,
  BankIcon,
  CalendarIcon,
  ChartHint,
  ChartLegend,
  ChartReadout,
  DocIcon,
  DuoGrid,
  Hero,
  HighlightCard,
  ListGroup,
  ListIcon,
  ListRow,
  MiniBars,
  PeriodNav,
  PinGrid,
  PinnedCard,
  ReadoutRow,
  Ring,
  ScrubChart,
  SectionHeader,
  Segmented,
  Sheet,
  StatusChip,
  Toast,
  TrendCard,
  WalletIcon,
  formatEuro,
  formatLongDate,
  formatNumber,
  formatShortDate,
} from "@/components/glass";
import { recheckStatementsAction } from "@/app/actions/statements";
import { QuickAddButton } from "@/components/quick-add/quick-add";
import { routeHref } from "@/components/shell/nav-config";
import { groupCategory } from "@/lib/insights/categories";
import { addDays, dm, dmy, toDate, type Iso } from "@/lib/insights/dates";
import { BUCKET_NEXT, BUCKET_NONE } from "@/lib/insights/obligation-buckets";
import { shiftPeriod, type PeriodView } from "@/lib/insights/periods";
import { NEXT_SOURCE_LABEL } from "@/lib/obligations-model";
import type { SummaryData, SummaryTransaction } from "@/lib/summary-model";

import { NOW_LABEL, VIEW_OPTIONS, periodModel, selectedDay, trendLegend } from "./chart-model";
import { PayLists } from "./pay-lists";
import { PinsEditor, usePinsConfig, type PinId } from "./pins-editor";
import styles from "./summary.module.css";
import { dateFormat } from "@/lib/locale";

const MONTH_SENTENCES = {
  lower: "This month you spend less per day than the previous one.",
  higher: "This month you spend more per day than the previous one.",
  similar: "This month and the previous one you spend about the same per day.",
};
const WEEK_SENTENCES = {
  lower: "This week you spend less per day than the previous one.",
  higher: "This week you spend more per day than the previous one.",
  similar: "This week and the previous one you spend about the same per day.",
};

const weekdayDayMonth = dateFormat( { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Σήμερα στις 06:47", "Χθες στις 22:10", "12/11 στις 07:05", "12/11/2026". */
export function syncLabel(op: SummaryData["operator"], today: Iso): string {
  if (!op.date) return op.raw ?? "—";
  const day = op.date === today ? "Today" : op.date === addDays(today, -1) ? "Yesterday" : op.date.slice(0, 4) === today.slice(0, 4) ? dm(op.date) : dmy(op.date);
  return op.time ? `${day} at ${op.time}` : day;
}

function EvidenceNote({ evidence, account }: { evidence: SummaryData["evidence"]; account?: string }) {
  const name = account ?? evidence.account ?? "Balance";
  return (
    <span className={styles.evidence}>
      <span>
        {name} · {evidence.date ? dm(evidence.date) : "no date"}
      </span>
      {evidence.estimate ? <StatusChip status="estimate" label="estimate" /> : null}
      {evidence.stale ? <StatusChip status="stale" label="stale" /> : null}
    </span>
  );
}

function DayList({ day, today, transactions, spent }: { day: Iso; today: Iso; transactions: SummaryTransaction[]; spent: number | null }) {
  const rows = transactions.filter((t) => t.date === day);
  return (
    <div className={styles.day} id="day-detail">
      <div className={styles.dayHead}>
        <h3>{(day === today ? "Today, " : "") + formatLongDate(day)}</h3>
        <span className={styles.dayTotal}>{formatEuro(spent)}</span>
      </div>
      <ul className={styles.txlist} aria-label="Transactions of the day">
        {rows.length ? (
          rows.map((r) => {
            const g = groupCategory(r.category, r.type);
            const time = /(\d{1,2}:\d{2})/.exec(r.description)?.[1];
            const incoming = r.type === "Income" || r.type === "Refund" || r.type === "Reimbursement";
            const meta = [time, r.category, r.account.replace(" Current Account", "").replace(" Credit Card", " (card)")].filter(Boolean).join(" · ");
            return (
              <li key={r.id}>
                <span className={styles.txDot} style={{ background: `var(--c-${g.key})` }} aria-hidden="true">
                  {g.mark}
                </span>
                <span className={styles.txWhat}>
                  <b>{r.description.replace(/\s+[—-]\s+.*$/, "") || r.description}</b>
                  <span>{meta}</span>
                </span>
                <span className={incoming ? `${styles.txAmt} ${styles.txIn}` : styles.txAmt}>
                  {incoming && r.amount != null ? "+" : ""}
                  {formatEuro(r.amount)}
                </span>
              </li>
            );
          })
        ) : (
          <li className={styles.none}>No transactions on this day.</li>
        )}
      </ul>
    </div>
  );
}

function StatementPin({ data }: { data: SummaryData }) {
  const [pending, startTransition] = useTransition();
  const [cooling, setCooling] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const s = data.statements;
  const recheck = () => {
    setCooling(true);
    window.setTimeout(() => setCooling(false), 4000);
    startTransition(async () => {
      const result = await recheckStatementsAction();
      setToast({ text: result.message, ok: result.ok });
    });
  };
  let value: string | null = null;
  let note: ReactNode;
  if (s.status === "ok") {
    value = s.latest ? dm(s.latest) : null;
    note = (
      <span className={styles.evidence}>
        <StatusChip status={s.freshness.state === "ok" ? "paid" : s.freshness.state === "expected" ? "estimate" : "overdue"} label={s.freshness.pill} />
        {s.freshness.state === "ok" ? null : <span>{s.freshness.short}</span>}
      </span>
    );
  } else if (s.status === "no-access") {
    note = "There is no access to the folder";
  } else {
    note = "The folder could not be read";
  }
  return (
    <>
      <PinnedCard label="Statement" color="doc" icon={<DocIcon />} when="Optional source" value={value} note={note} id="pin-statement">
        <button type="button" className={styles.recheck} onClick={recheck} disabled={pending || cooling}>
          {pending ? "Checking…" : "Check now"}
        </button>
      </PinnedCard>
      {/* Outside the card: a backdrop-filter ancestor would trap the fixed toast. */}
      <Toast message={toast?.text ?? null} tone={toast?.ok === false ? "info" : "ok"} onDismiss={() => setToast(null)} />
    </>
  );
}

function NextCycleRow({ data }: { data: SummaryData }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLDivElement>(null);
  const plan = data.nextCycle;
  // Fallback (no plan supplied): the Schedule buckets, as before.
  const legacy = data.obligations.totals.find((t) => t.bucket === BUCKET_NEXT);
  const total = plan
    ? plan.total
    : { count: legacy?.count ?? 0, known: legacy?.knownTotal ?? 0, unknownCount: legacy?.unknownCount ?? 0, allUnknown: !!legacy && legacy.count > 0 && legacy.unknownCount === legacy.count };
  const amount = total.count === 0 ? "Nothing open" : total.allUnknown ? "—" : formatEuro(total.known);
  const subtitle = total.unknownCount > 0 && !total.allUnknown ? `+ ${total.unknownCount} with an unknown amount` : undefined;
  const rows = plan
    ? [
        ...plan.lines.map((l) => ({ key: l.key, title: l.title, due: l.due, amount: l.amount, source: l.source as "projected" | "registered" | null })),
        ...plan.undated.map((i) => ({ key: i.id, title: i.item, due: null, amount: i.amount, source: null })),
      ]
    : data.obligations.items
        .filter((i) => i.bucket === BUCKET_NEXT || i.bucket === BUCKET_NONE)
        .map((i) => ({ key: i.id, title: i.item, due: i.due, amount: i.amount, source: null }));
  return (
    <div ref={trigger}>
      <ListGroup label="Next cycle">
        <ListRow
          icon={<CalendarIcon />}
          iconColor="bills"
          title="Obligations of the next cycle"
          subtitle={subtitle}
          amount={amount}
          onClick={() => setOpen(true)}
        />
      </ListGroup>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Obligations of the next cycle"
        description={
          plan
            ? `Cycle ${formatShortDate(plan.cycle.start)} – ${formatShortDate(plan.cycle.end)} · Total ${amount}${subtitle ? ` ${subtitle}` : ""}`
            : "Anything due after the end of the cycle is paid from the next payday."
        }
        fallbackFocus={() => trigger.current?.querySelector("button") ?? null}
      >
        {rows.length ? (
          <ListGroup label="Next cycle and undated" bare>
            {rows.map((r) => (
              <ListRow
                key={r.key}
                title={r.title}
                subtitle={
                  <>
                    {r.due ? `Due ${dmy(r.due)}` : BUCKET_NONE}
                    {r.source ? (
                      <>
                        {" "}
                        <StatusChip status={r.source === "projected" ? "estimate" : "open"} label={NEXT_SOURCE_LABEL[r.source]} />
                      </>
                    ) : null}
                  </>
                }
                amount={r.amount == null ? "Unknown" : formatEuro(r.amount)}
              />
            ))}
          </ListGroup>
        ) : (
          <p className={styles.small}>Nothing open for the next cycle.</p>
        )}
        <Link className={styles.allLink} href={`${routeHref("/obligations")}?tab=next`} prefetch={false}>
          All obligations ›
        </Link>
      </Sheet>
    </div>
  );
}

/** The Σύνοψη screen (plan §3.1) with the artifact's behaviour. */
export function SummaryScreen({ data }: { data: SummaryData }) {
  const { picture, today, daily, stats } = data;
  const [view, setView] = useState<PeriodView>("month");
  const [anchor, setAnchor] = useState<Iso | null>(null);
  const [chosenDay, setChosenDay] = useState<Iso | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [editingPins, setEditingPins] = useState(false);
  const editTrigger = useRef<HTMLButtonElement>(null);
  const pinsConfig = usePinsConfig();

  const model = periodModel(daily, stats, view, anchor, today);
  const p = model.period;
  const day = selectedDay(daily, p, today, chosenDay);
  const row = daily.find((r) => r.date === day);
  const dayIndex = daily.findIndex((r) => r.date === day);
  const miniWindow = dayIndex >= 0 ? daily.slice(Math.max(0, dayIndex - 6), dayIndex + 1) : [];
  const selectedIndex = model.kind === "day" ? model.bars.findIndex((b) => b.key === day) : null;
  const scrubBar = scrub != null ? model.bars[scrub] : null;
  const firstDay = daily[0]?.date ?? today;
  const dayWhen = daily.length ? formatShortDate(day) : "—";

  const cycleEnd = data.cycle.end;
  const cycleStart = data.cycle.start;
  const cycleDays = (toDate(cycleEnd).getTime() - toDate(cycleStart).getTime()) / 86400000 + 1;
  const elapsed = (toDate(today).getTime() - toDate(cycleStart).getTime()) / 86400000;
  const cycleProgress = cycleDays > 0 ? Math.min(Math.max(elapsed / cycleDays, 0), 1) : null;
  const bills = picture.items.filter((x) => ["HARD", "BILLS", "EXCEPTIONAL"].includes(x.type) && x.amount !== 0);
  const openBills = bills.filter((x) => !x.paid).length;
  const l2 = picture.level2;
  const month = data.comparisons.find((c) => c.id === "month");
  const week = data.comparisons.find((c) => c.id === "week");
  const trend = data.comparisons.find((c) => c.id === "trend");
  const stale = data.staleBalances[0];

  const changeView = (next: PeriodView) => {
    setAnchor(day);
    setView(next);
    setScrub(null);
  };
  const step = (n: number) => {
    const next = shiftPeriod(view, p.start, n);
    if (next > today) return;
    setAnchor(next);
    setChosenDay(null);
    setScrub(null);
  };

  // The Sheet calculates, the app displays: free-to-spend until cycle end (cos_free) and per day (cos_per_day).
  const afterCycle = picture.livingRemaining;
  const perDay = picture.dailyAllowance;
  const pins: Record<PinId, ReactNode> = {
    available: (
        <PinnedCard
          id="pin-available"
          label="Available now"
          color="cash"
          icon={<WalletIcon />}
          when={`until ${dm(cycleEnd)}`}
          href={`${routeHref("/spending")}?view=cycle`}
          value={picture.availableCash == null ? null : formatEuro(picture.availableCash)}
          note={
            <>
              <EvidenceNote evidence={data.evidence} />
              <br />
              {afterCycle == null
                ? "After the cycle's obligations: unknown"
                : `After obligations until ${dm(cycleEnd)}: ${formatEuro(afterCycle)}`}
              {afterCycle != null && picture.obligationsToPayroll != null ? (
                <>
                  <br />
                  <span className={styles.small}>− {formatEuro(picture.obligationsToPayroll)} cycle obligations</span>
                </>
              ) : null}
            </>
          }
          visual={
            <Ring
              progress={cycleProgress}
              label={`Pay cycle progress: day ${Math.max(1, Math.floor(elapsed) + 1)} of ${cycleDays}`}
            />
          }
        />
    ),
    perday: (
        <PinnedCard
          id="pin-perday"
          label="Per day"
          color="day"
          icon={<CalendarIcon />}
          when="Today"
          value={perDay == null ? null : formatEuro(perDay)}
          note={
            <>
              for {picture.daysLeft} days, including today, after obligations
              <br />
              <EvidenceNote evidence={data.evidence} />
            </>
          }
        />
    ),
    spent: (
        <PinnedCard
          id="pin-spent"
          label="Spending"
          color="spend"
          icon={<BagIcon />}
          when={dayWhen}
          value={row ? formatEuro(row.spent) : null}
          over={!!row && day === today && perDay != null && row.spent > perDay}
          href={`${routeHref("/spending")}?view=week`}
          visual={
            miniWindow.length ? (
              <MiniBars label="Spending over the last days" values={miniWindow.map((r) => ({ key: r.date, value: r.spent }))} />
            ) : undefined
          }
        />
    ),
    count: (
        <PinnedCard
          id="pin-count"
          label="Transactions"
          color="count"
          icon={<ListIcon />}
          when={dayWhen}
          value={row ? formatNumber(row.count) : null}
          unit={row && row.count === 1 ? "purchase" : "purchases"}
          href={`${routeHref("/spending")}?view=week&metric=count`}
        />
    ),
    max: (
        <PinnedCard
          id="pin-max"
          label="Largest purchase"
          color="max"
          icon={<BankIcon />}
          when={dayWhen}
          value={row?.maxAmount != null ? formatEuro(row.maxAmount) : null}
          note={row ? row.maxWhat || "No purchases" : "—"}
          noteSingleLine
          href={row ? `${routeHref("/spending")}?day=${row.date}` : routeHref("/spending")}
        />
    ),
    statement: (
        <StatementPin data={data} />
    ),
    obligations: (
        <PinnedCard
          id="pin-obligations"
          label="Obligations of the cycle"
          color="bills"
          icon={<CalendarIcon />}
          when={`until ${dm(picture.end)}`}
          value={picture.dueRemaining == null ? null : formatEuro(picture.dueRemaining)}
          note={`unpaid · ${openBills} open · ${bills.length - openBills} paid`}
          href={routeHref("/obligations")}
        />
    ),
    level2: (
        <PinnedCard
          id="pin-level2"
          label="Emergency fund"
          color="goal"
          icon={<WalletIcon />}
          when="Reserve"
          value={l2.percent == null ? null : `${l2.percent}%`}
          note={`${formatEuro(l2.saved)} of ${formatEuro(l2.target)}`}
          visual={<Ring color="goal" progress={l2.percent == null ? null : 1 - l2.percent / 100} label={`Emergency fund: ${l2.percent ?? "—"}% of the target`} />}
          href={routeHref("/browse/goals")}
        />
    ),
  };

  return (
    <>
      <Hero
        name={profile.firstName.toUpperCase()}
        subtitle={`Cycle ${capitalise(picture.cycleLabel)} · ${capitalise(weekdayDayMonth.format(toDate(today)))}`}
        sync={`Updated: ${syncLabel(data.operator, today)}`}

        avatarAlt={profile.firstName}
        action={<QuickAddButton />}
      />
      {picture.rolloverError || picture.cycleCheck ? (
        <section className="glass glass-card" role="alert" aria-label="Cycle warning">
          {picture.rolloverError ? <p className={styles.small}>{picture.rolloverError}</p> : null}
          {picture.cycleCheck ? <p className={styles.small}>{picture.cycleCheck}</p> : null}
        </section>
      ) : null}
      <div className={styles.pinsBar}>
        <span>Drag across the chart for another day</span>
        <button type="button" ref={editTrigger} className={styles.pinsEdit} onClick={() => setEditingPins(true)}>
          Edit
        </button>
      </div>
      <PinGrid label="Pinned">
        {pinsConfig.order
          .filter((id) => !pinsConfig.hidden.includes(id))
          .map((id) => (
            <Fragment key={id}>{pins[id]}</Fragment>
          ))}
      </PinGrid>
      <PinsEditor open={editingPins} onClose={() => setEditingPins(false)} fallbackFocus={() => editTrigger.current} />

      <NextCycleRow data={data} />

      <SectionHeader title="Spending" detail="per day" id="trends" />
      <section className="glass glass-card" aria-label="Spending per day">
        <Segmented label="Period" fullWidth options={VIEW_OPTIONS} value={view} onChange={changeView} />
        <ReadoutRow>
          {scrubBar ? (
            <ChartReadout
              eyebrow={model.kind === "day" ? "Day total" : model.kind === "week" ? "Weekly average" : "Monthly average"}
              value={scrubBar.value}
              unit={model.kind === "day" ? undefined : "per day"}
              detail={scrubBar.label}
            />
          ) : (
            <ChartReadout eyebrow="Average" value={model.average} unit="per day" detail={`${p.label} · total ${formatEuro(model.total)}`} />
          )}
          <PeriodNav
            onPrevious={() => step(-1)}
            onNext={() => step(1)}
            previousDisabled={p.start <= firstDay}
            nextDisabled={model.isCurrent}
            currentLabel={NOW_LABEL[view]}
            showCurrent={!model.isCurrent}
            onCurrent={() => {
              setAnchor(null);
              setChosenDay(null);
              setScrub(null);
            }}
          />
        </ReadoutRow>
        <ScrubChart
          label={`Spending, ${p.label}. Drag to see each column.`}
          bars={model.bars}
          trend={model.trend}
          average={model.average}
          selectedIndex={selectedIndex != null && selectedIndex >= 0 ? selectedIndex : null}
          view={view}
          onScrub={(i) => {
            setScrub(i);
            if (i != null && model.kind === "day") setChosenDay(model.bars[i].date);
          }}
          onSelect={(i) => {
            if (model.kind === "day") setChosenDay(model.bars[i].date);
          }}
        />
        <ChartLegend
          items={[
            { label: trendLegend(view), color: "day" },
            { label: "Period average", color: "count", dashed: true },
          ]}
        />
        <ChartHint>Drag your finger or the mouse across the bars.</ChartHint>
        {daily.length ? <DayList day={day} today={today} transactions={data.transactions} spent={row?.spent ?? null} /> : null}
      </section>

      <SectionHeader title="Trends" detail="daily spending" id="insights" />
      <TrendCard label="Spending" icon={<BagIcon />} direction={trend?.dir ?? null} weeks={data.weeks} recent={trend?.a ?? null} base={trend?.b ?? null} />

      <SectionHeader title="Highlights" detail="compared with before" />
      <DuoGrid label="Highlights">
        <HighlightCard
          label="Month"
          icon={<CalendarIcon />}
          direction={month?.dir ?? null}
          sentences={MONTH_SENTENCES}
          current={{ label: "This month", value: month?.a ?? null }}
          previous={{ label: "Previous month", value: month?.b ?? null }}
        />
        <HighlightCard
          label="Week"
          icon={<CalendarIcon />}
          direction={week?.dir ?? null}
          sentences={WEEK_SENTENCES}
          current={{ label: "This week", value: week?.a ?? null }}
          previous={{ label: "Previous week", value: week?.b ?? null }}
        />
        {stale ? (
          <section className="glass glass-card" aria-label="Account balance">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 18, fontWeight: 600, color: "var(--c-health)" }}>
              <AlertTriangle aria-hidden="true" size={20} />
              Balance
            </span>
            <p style={{ margin: "10px 0 0", fontSize: 20, fontWeight: 600, lineHeight: 1.3, letterSpacing: "-0.01em" }}>
              {stale.date
                ? `The balance of the account ${stale.account} was last confirmed on ${dmy(stale.date)}.`
                : `Missing the account balance of ${stale.account}.`}
            </p>
            <p className={styles.small}>Amounts that depend on it are estimates until it is updated.</p>
          </section>
        ) : null}
      </DuoGrid>

      <PayLists picture={picture} />

      <SectionHeader title="Budget status" detail={`until ${formatShortDate(picture.end)}`} />
      <p className={styles.sectionNote}>Transfers to your own account don&apos;t count as spending.</p>
      <ListGroup label="Budget status">
        <ListRow title="Margin" subtitle="Cycle income minus obligations" amount={picture.livingBudget} />
        <ListRow title="Personal spending" subtitle="Living expenses recorded" amount={picture.livingSpent} />
        <ListRow title="What I need to cover" subtitle="Paid at the actual amount, unpaid at the budgeted amount" amount={picture.essential} />
      </ListGroup>

      <SectionHeader title="Emergency fund" detail={l2.percent == null ? "—" : `${l2.percent}%`} />
      <section className="glass glass-card" aria-label="Emergency savings">
        <span style={{ fontSize: 18, fontWeight: 600, color: "var(--c-goal)" }}>Emergency savings</span>
        <p className={styles.small}>
          Goal: 3 months of essential expenses from the budget ({formatEuro(l2.monthlyEssentials)} a month).
        </p>
        <div className={styles.l2Row}>
          <span className={styles.l2Value}>{formatEuro(l2.saved)}</span>
          <span className={styles.l2Target}>target {formatEuro(l2.target)}</span>
        </div>
        <div className={styles.progress} role="progressbar" aria-label="Emergency fund progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={l2.percent ?? undefined} aria-valuetext={l2.percent == null ? "Unknown" : `${l2.percent}%`}>
          <div style={{ width: `${l2.percent ?? 0}%` }} />
        </div>
        <p className={styles.small}>Remaining {formatEuro(l2.remaining)}</p>
        {l2.savingsAccountFound ? null : <p className={styles.small}>there is no savings account yet</p>}
        {l2.nextDebt ? (
          <p className={styles.small}>
            Next debt to end: {l2.nextDebt.name} · last instalment {dmy(l2.nextDebt.ends)} · frees up {formatEuro(l2.nextDebt.monthly)} a month
          </p>
        ) : null}
      </section>

      <footer className={styles.footer}>
        <details id="last-update">
          <summary>Last entry in the register: {data.operator.raw ?? "—"}</summary>
          <p>{data.operator.note ?? "—"}</p>
        </details>
        <p>
          Ticking records the payment in the same financial file. It does not deduct again an obligation we have already budgeted. The app
          does not make payments. Refreshes every minute.
        </p>
        <a className={styles.driveLink} href={data.driveFolderUrl} target="_blank" rel="noopener noreferrer">
          Open documents folder
          <ArrowUpRight aria-hidden="true" />
        </a>
      </footer>
    </>
  );
}
