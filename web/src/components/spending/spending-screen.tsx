"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";

import {
  ChartHint,
  ChartLegend,
  ChartReadout,
  EmptyState,
  ErrorState,
  PageHeader,
  PeriodNav,
  ReadoutPills,
  ReadoutRow,
  ScrubChart,
  SectionHeader,
  Segmented,
  StatusChip,
  formatEuro,
  formatLongDate,
  formatNumber,
  type ChipStatus,
} from "@/components/glass";
import { QuickAddButton } from "@/components/quick-add/quick-add";
import { NOW_LABEL, VIEW_OPTIONS, periodModel, selectedDay, trendLegend } from "@/components/summary/chart-model";
import { groupCategory, type CategoryKey } from "@/lib/insights/categories";
import { addDays, dm, dmy, type Iso } from "@/lib/insights/dates";
import { shiftPeriod, type PeriodView } from "@/lib/insights/periods";
import {
  CATEGORY_LABELS,
  TYPE_FILTER_LABELS,
  TYPE_LABELS,
  barRange,
  filterTransactions,
  groupByDay,
  isIncoming,
  periodCategories,
  rangeStats,
  type SpendingData,
  type SpendingOk,
  type SpendingParams,
  type SpendingTransaction,
} from "@/lib/spending-model";

import { EditTransactionSheet } from "./edit-transaction-sheet";
import { metricSeries, type Metric } from "./metric-model";
import styles from "./spending.module.css";
import { numberFormat } from "@/lib/locale";

export const PAGE_SIZE = 100;

const METRIC_OPTIONS = [
  { value: "amount", label: "Amount" },
  { value: "count", label: "Purchases" },
] as const satisfies readonly { value: Metric; label: string }[];

const plural = (n: number) => `${formatNumber(n)} ${n === 1 ? "transaction" : "transactions"}`;
const purchases = (n: number) => `${formatNumber(n)} ${n === 1 ? "purchase" : "purchases"}`;
const formatCount = (n: number) => numberFormat( { maximumFractionDigits: 1 }).format(n);

/** "Σήμερα στις 06:47", "Χθες στις 22:10", "12/11 στις 07:05". */
function syncLabel(op: SpendingOk["operator"], today: Iso): string {
  if (!op.date) return op.raw ?? "—";
  const day = op.date === today ? "Today" : op.date === addDays(today, -1) ? "Yesterday" : op.date.slice(0, 4) === today.slice(0, 4) ? dm(op.date) : dmy(op.date);
  return op.time ? `${day} at ${op.time}` : day;
}

const STATUS_CHIPS: Record<string, { status: ChipStatus; label: string }> = {
  Pending: { status: "open", label: "Pending" },
  Provisional: { status: "estimate", label: "Provisional" },
  Cancelled: { status: "stale", label: "Cancelled" },
};

function TxStatus({ status }: { status: string }) {
  if (status === "Confirmed") return null;
  const chip = STATUS_CHIPS[status] ?? { status: "unknown" as const, label: status || "Unknown status" };
  return <StatusChip status={chip.status} label={chip.label} />;
}

function TxRow({ tx, onOpen, showDate }: { tx: SpendingTransaction; onOpen: (tx: SpendingTransaction, el: HTMLElement) => void; showDate?: boolean }) {
  const g = groupCategory(tx.category, tx.type);
  const incoming = isIncoming(tx.type);
  const time = /(\d{1,2}:\d{2})/.exec(tx.description)?.[1];
  const what = tx.description.replace(/\s+[—-]\s+.*$/, "") || tx.description || "—";
  const typeNote = tx.type === "Expense" ? null : tx.type === "Transfer" && tx.destination ? `Transfer → ${tx.destination}` : TYPE_LABELS[tx.type] ?? tx.type;
  const meta = [showDate && tx.date ? dm(tx.date) : null, time, tx.category || "Uncategorised", typeNote, tx.account.replace(" Current Account", "").replace(" Credit Card", " (card)")]
    .filter(Boolean)
    .join(" · ");
  const amount = `${incoming && tx.amount != null ? "+" : ""}${formatEuro(tx.amount)}`;
  return (
    <li>
      <button
        type="button"
        className={styles.tx}
        data-tx-id={tx.id}
        aria-label={`${what}, ${amount}. Edit`}
        onClick={(e: MouseEvent<HTMLButtonElement>) => onOpen(tx, e.currentTarget)}
      >
        <span className={styles.txDot} style={{ background: `var(--c-${g.key})` }} aria-hidden="true">
          {g.mark}
        </span>
        <span className={styles.txWhat}>
          <b>{what}</b>
          <span className={styles.txMeta}>
            <span>{meta}</span>
            <TxStatus status={tx.status} />
          </span>
        </span>
        <span className={incoming ? `${styles.txAmt} ${styles.txIn}` : styles.txAmt}>{amount}</span>
        <span className={styles.txChev} aria-hidden="true">
          ›
        </span>
      </button>
    </li>
  );
}

function PageHead({ detail }: { detail?: string }) {
  return <PageHeader title="Transactions" detail={detail} action={<QuickAddButton />} />;
}

/** The Κινήσεις screen (plan §3.2). */
export function SpendingScreen({ data, initial }: { data: SpendingData; initial: SpendingParams }) {
  const router = useRouter();
  if (data.status === "error") {
    return (
      <>
        <PageHead />
        <ErrorState source={data.source} onRetry={() => router.refresh()} />
      </>
    );
  }
  return <SpendingOkScreen data={data} initial={initial} />;
}

function SpendingOkScreen({ data, initial }: { data: SpendingOk; initial: SpendingParams }) {
  const { today, daily, stats, transactions } = data;
  const [view, setView] = useState<PeriodView>(initial.view);
  const [metric, setMetric] = useState<Metric>(initial.metric);
  const [anchor, setAnchor] = useState<Iso | null>(initial.day);
  const [chosenDay, setChosenDay] = useState<Iso | null>(initial.day);
  const [scrub, setScrub] = useState<number | null>(null);
  const [category, setCategory] = useState<CategoryKey | null>(null);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [account, setAccount] = useState("");
  const [pages, setPages] = useState(1);
  const [editing, setEditing] = useState<SpendingTransaction | null>(null);
  const [openId, setOpenId] = useState(0);
  const triggerRef = useRef<HTMLElement | null>(null);

  const model = periodModel(daily, stats, view, anchor, today);
  const series = metricSeries(model, daily, metric);
  const p = model.period;
  const day = selectedDay(daily, p, today, chosenDay);
  const firstDay = daily[0]?.date ?? today;
  const selectedIndex =
    model.kind === "day"
      ? model.bars.findIndex((b) => b.key === day)
      : model.bars.findIndex((b) => {
          const r = barRange(b.key, b.date);
          return day >= r.start && day <= r.end;
        });
  const scrubBar = scrub != null ? series.bars[scrub] : null;
  const isCount = metric === "count";

  // Pills follow the scrubbed bar, else the selected day (daily views) or the bar holding it.
  const pillBar = scrubBar ?? (model.kind !== "day" && selectedIndex >= 0 ? series.bars[selectedIndex] : null);
  const pillRange = pillBar ? barRange(pillBar.key, pillBar.date) : { start: day, end: day };
  const pill = rangeStats(daily, pillRange.start, pillRange.end);
  const pillLabel = pillBar ? pillBar.label : (day === today ? "Today, " : "") + formatLongDate(day);

  // URL mirrors view / metric / day without a server round trip (history.replaceState; no read per scrub).
  const dayParam = anchor != null || chosenDay != null ? day : null;
  useEffect(() => {
    if (scrub != null) return;
    const params = new URLSearchParams(window.location.search);
    const set = (k: string, v: string | null) => (v ? params.set(k, v) : params.delete(k));
    set("view", view === "month" ? null : view);
    set("metric", metric === "count" ? "count" : null);
    set("day", dayParam);
    const qs = params.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, "", next);
  }, [view, metric, dayParam, scrub]);

  const categories = periodCategories(transactions, p.start, p.end, today);
  const categoryTotal = categories.reduce((a, c) => a + c.total, 0);
  const categoryMax = categories[0]?.total ?? 0;

  const dayRows = transactions.filter((t) => t.date === day && (!category || groupCategory(t.category, t.type).key === category));
  const dayRow = daily.find((r) => r.date === day);

  const filtered = filterTransactions(transactions, { query, type, account, category });
  const shown = filtered.slice(0, pages * PAGE_SIZE);
  const groups = groupByDay(shown);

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
  const commitBar = (i: number) => {
    const bar = model.bars[i];
    if (!bar) return;
    if (model.kind === "day") {
      setChosenDay(bar.date);
      return;
    }
    const r = barRange(bar.key, bar.date);
    const inRange = daily.filter((d) => d.date >= r.start && d.date <= r.end);
    const pick = [...inRange].reverse().find((d) => d.count > 0) ?? inRange.at(-1);
    if (pick) setChosenDay(pick.date);
  };
  const open = (tx: SpendingTransaction, el: HTMLElement) => {
    triggerRef.current = el;
    setOpenId((n) => n + 1);
    setEditing(tx);
  };
  const resetPages = () => setPages(1);
  const toggleCategory = (key: CategoryKey) => {
    setCategory((c) => (c === key ? null : key));
    resetPages();
  };

  const detail = `${plural(transactions.length)} · Updated: ${syncLabel(data.operator, today)}`;

  if (!transactions.length) {
    return (
      <>
        <PageHead detail={`Updated: ${syncLabel(data.operator, today)}`} />
        <EmptyState title="No transactions" detail="The sheet Transactions has no records yet. Add a transaction with +." />
      </>
    );
  }

  const readoutFormat = isCount ? formatCount : formatEuro;
  const eyebrow = isCount
    ? model.kind === "day"
      ? "Purchases of the day"
      : model.kind === "week"
        ? "Weekly average"
        : "Monthly average"
    : model.kind === "day"
      ? "Day total"
      : model.kind === "week"
        ? "Weekly average"
        : "Monthly average";

  return (
    <>
      <PageHead detail={detail} />

      <section className="glass glass-card" aria-label="Spending per period">
        <Segmented label="Period" fullWidth options={VIEW_OPTIONS} value={view} onChange={changeView} />
        <div className={styles.metricRow}>
          <Segmented
            label="Count"
            options={METRIC_OPTIONS}
            value={metric}
            onChange={(m) => {
              setMetric(m);
              setScrub(null);
            }}
          />
        </div>
        <ReadoutRow>
          {scrubBar ? (
            <ChartReadout
              eyebrow={eyebrow}
              value={scrubBar.value}
              unit={isCount ? (model.kind === "day" ? "purchases" : "purchases per day") : model.kind === "day" ? undefined : "per day"}
              detail={scrubBar.label}
              formatValue={readoutFormat}
            />
          ) : (
            <ChartReadout
              eyebrow="Average"
              value={series.average}
              unit={isCount ? "purchases per day" : "per day"}
              detail={
                <span data-testid="period-label">
                  {p.label} · {isCount ? (series.total == null ? "—" : purchases(series.total)) : `total ${formatEuro(series.total)}`}
                </span>
              }
              formatValue={readoutFormat}
            />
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
          label={`${isCount ? "Purchases" : "Spending"}, ${p.label}. Drag to see each column.`}
          bars={series.bars}
          trend={series.trend}
          average={series.average}
          selectedIndex={selectedIndex >= 0 ? selectedIndex : null}
          view={view}
          color={isCount ? "count" : "spend"}
          formatValue={readoutFormat}
          formatTick={isCount ? formatCount : formatEuro}
          onScrub={(i) => {
            setScrub(i);
            if (i != null && model.kind === "day") setChosenDay(model.bars[i].date);
          }}
          onSelect={commitBar}
        />
        <ChartLegend
          items={[
            { label: trendLegend(view), color: "day" },
            { label: "Period average", color: isCount ? "spend" : "count", dashed: true },
          ]}
        />
        <ChartHint>Drag your finger or the mouse across the bars.</ChartHint>
        <p className={styles.pillsLabel}>{pillLabel}</p>
        <ReadoutPills
          label="Selection details"
          items={[
            { label: "Spending", value: pill.spent == null ? null : formatEuro(pill.spent), color: "spend" },
            { label: "Transactions", value: pill.spent == null ? null : formatNumber(pill.count), color: "count" },
            { label: "Largest", value: pill.maxAmount == null ? (pill.spent == null ? null : "None") : formatEuro(pill.maxAmount), color: "max" },
          ]}
        />
        {pill.maxWhat ? <p className={styles.pillsNote}>Largest: {pill.maxWhat}</p> : null}
      </section>

      <SectionHeader title="Transactions of the day" detail={dayRow ? formatEuro(dayRow.spent) : "—"} id="day-detail" />
      <section className="glass glass-card" aria-label="Transactions of the day">
        <h3 className={styles.dayTitle}>{(day === today ? "Today, " : "") + formatLongDate(day)}</h3>
        {category ? <p className={styles.filterNote}>Only {CATEGORY_LABELS[category]}</p> : null}
        <ul className={styles.txlist} aria-label={`Transactions of ${formatLongDate(day)}`}>
          {dayRows.length ? (
            dayRows.map((t) => <TxRow key={t.id} tx={t} onOpen={open} />)
          ) : (
            <li className={styles.none}>No transactions on this day.</li>
          )}
        </ul>
      </section>

      <SectionHeader title="Categories" detail={p.label} />
      <section className="glass glass-card" aria-label="Spending by category">
        {categories.length ? (
          <ul className={styles.cats} aria-label={`Categories, ${p.label}`}>
            {categories.map((c) => {
              const share = categoryTotal > 0 ? Math.round((c.total / categoryTotal) * 100) : 0;
              const pressed = category === c.key;
              return (
                <li key={c.key}>
                  <button
                    type="button"
                    className={styles.cat}
                    aria-pressed={pressed}
                    data-dim={category != null && !pressed ? "" : undefined}
                    onClick={() => toggleCategory(c.key)}
                  >
                    <span className={styles.catHead}>
                      <span className={styles.catName} style={{ color: `var(--c-${c.key})` }}>
                        {CATEGORY_LABELS[c.key]}
                      </span>
                      <span className={styles.catValue}>
                        {formatEuro(c.total)}
                        <small>
                          {share}% · {purchases(c.count)}
                        </small>
                      </span>
                    </span>
                    <span className={styles.catTrack} aria-hidden="true">
                      <span
                        className={styles.catBar}
                        style={{ width: `${categoryMax > 0 ? Math.max(3, (c.total / categoryMax) * 100) : 0}%`, background: `var(--c-${c.key})` }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.none}>No confirmed purchases in this period.</p>
        )}
        <p className={styles.footnote}>
          Confirmed expenses count, as on the Summary. Income, refunds, transfers to your own accounts and debt payments don&apos;t
          count as spending. Tap a category to filter the lists; tap again to clear.
        </p>
      </section>

      <SectionHeader title="All transactions" detail={filtered.length === transactions.length ? plural(transactions.length) : `${formatNumber(filtered.length)} of ${formatNumber(transactions.length)}`} id="all" />
      <div className={`glass glass-card ${styles.filters}`} role="search" aria-label="Search transactions">
        <input
          className={styles.input}
          type="search"
          placeholder="Search: description, category, account"
          aria-label="Search transactions"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            resetPages();
          }}
        />
        <div className={styles.selects}>
          <select
            className={styles.input}
            aria-label="Transaction type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              resetPages();
            }}
          >
            <option value="">All types</option>
            {data.types.map((t) => (
              <option key={t} value={t}>
                {TYPE_FILTER_LABELS[t] ?? t}
              </option>
            ))}
          </select>
          <select
            className={styles.input}
            aria-label="Account"
            value={account}
            onChange={(e) => {
              setAccount(e.target.value);
              resetPages();
            }}
          >
            <option value="">All accounts</option>
            {data.accounts.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        {category ? (
          <button type="button" className={styles.chipButton} onClick={() => toggleCategory(category)} aria-label={`Clear category filter ${CATEGORY_LABELS[category]}`}>
            {CATEGORY_LABELS[category]} <span aria-hidden="true">×</span>
          </button>
        ) : null}
      </div>
      <section className="glass glass-card" aria-label="All transactions">
        {groups.length ? (
          groups.map((g) => {
            const label = g.date ? (g.date === today ? "Today, " : "") + formatLongDate(g.date) : "No date";
            return (
              <div key={g.date ?? "none"} className={styles.group}>
                <h3 className={styles.groupHead}>{label}</h3>
                <ul className={styles.txlist} aria-label={label}>
                  {g.rows.map((t) => (
                    <TxRow key={t.id} tx={t} onOpen={open} />
                  ))}
                </ul>
              </div>
            );
          })
        ) : (
          <p className={styles.none}>No transactions match these filters.</p>
        )}
        {filtered.length > shown.length ? (
          <div className={styles.more}>
            <button type="button" className={styles.moreButton} onClick={() => setPages((n) => n + 1)}>
              More
            </button>
            <span>
              {formatNumber(shown.length)} of {formatNumber(filtered.length)}
            </span>
          </div>
        ) : null}
      </section>

      <EditTransactionSheet tx={editing} openId={openId} onClose={() => setEditing(null)} triggerRef={triggerRef} />
    </>
  );
}
