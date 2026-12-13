"use client";

import { Coins, Minus, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { useMemo, useState } from "react";

import {
  ChartHint,
  ChartLegend,
  ChartReadout,
  PeriodNav,
  PinnedCard,
  ReadoutPills,
  ReadoutRow,
  ScrubChart,
  Segmented,
  StatusChip,
  UNKNOWN,
  formatLongDate,
  formatNumber,
  formatShortDate,
} from "@/components/glass";
import type { Iso } from "@/lib/insights/dates";
import { period, shiftPeriod } from "@/lib/insights/periods";
import {
  chartPoints,
  investmentsModel,
  type InvestmentsModel,
  type PortfolioLogRow,
  type PortfolioPosition,
  type PositionRow,
} from "@/lib/investments-model";
import type { ScrubBar } from "@/components/glass/scrub-chart";

import { CategoryPage, type BrowseRecord } from "./category-page";
import browseStyles from "./browse.module.css";
import styles from "./investments.module.css";
import { numberFormat, dateFormat, euroFormat } from "@/lib/locale";

const portfolioCurrency = euroFormat({}, "EUR");
const formatEuro = (value: number | null) => value === null ? "—" : portfolioCurrency.format(value);

export type InvestmentsScreenProps = {
  positions: PortfolioPosition[];
  log: PortfolioLogRow[];
  /** Athens calendar day (ISO), from the server. */
  today: Iso;
  /** Name of the tab whose read failed, if any. */
  error?: string | null;
};

const VIEWS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "half", label: "6 Months" },
  { value: "year", label: "Year" },
] as const;
type View = (typeof VIEWS)[number]["value"];

const NOW_LABEL: Record<View, string> = { week: "Current week", month: "Current month", half: "Current half-year", year: "This year" };

const monthLong = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" });

/** "+€12,00" / "−€12,00" / "—". The sign is part of the text, never only a colour. */
export function formatSigned(value: number | null): string {
  if (value === null) return UNKNOWN;
  if (value === 0) return formatEuro(0);
  return `${value > 0 ? "+" : "−"}${formatEuro(Math.abs(value))}`;
}

export function formatSignedPct(value: number | null): string {
  if (value === null) return UNKNOWN;
  const abs = numberFormat( { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(value));
  return value === 0 ? `${abs}%` : `${value > 0 ? "+" : "−"}${abs}%`;
}

/** Gain with an up/down icon, sign and --ok / --bad colour. */
export function Gain({ gain, pct, className }: { gain: number | null; pct: number | null; className?: string }) {
  if (gain === null) return <span className={`${styles.gain} ${styles.gainFlat} ${className ?? ""}`}>{UNKNOWN}</span>;
  const dir = gain > 0 ? "up" : gain < 0 ? "down" : "flat";
  const Icon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  const tone = dir === "up" ? styles.gainUp : dir === "down" ? styles.gainDown : styles.gainFlat;
  return (
    <span className={`${styles.gain} ${tone} ${className ?? ""}`} data-direction={dir}>
      <Icon aria-hidden="true" strokeWidth={2.4} />
      {formatSigned(gain)}
      {pct !== null ? ` (${formatSignedPct(pct)})` : ""}
    </span>
  );
}

const labelOf = (today: Iso) => (key: string, date: Iso): string => {
  if (key.startsWith("month:")) {
    const l = monthLong.format(new Date(date + "T00:00:00Z"));
    return l.charAt(0).toUpperCase() + l.slice(1);
  }
  if (key.startsWith("week:")) {
    const end = new Date(new Date(date + "T00:00:00Z").getTime() + 6 * 86_400_000).toISOString().slice(0, 10);
    return `${formatShortDate(date)} – ${formatShortDate(end)}`;
  }
  return (date === today ? "Today, " : "") + formatLongDate(date);
};

function InvestmentsChart({ model, today }: { model: InvestmentsModel; today: Iso }) {
  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState<Iso | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  const p = period(view, anchor ?? today);
  const current = period(view, today);
  const isCurrent = p.key === current.key;
  const points = useMemo(
    () => chartPoints(model.series, view, p.start, p.end, today, labelOf(today)),
    [model.series, view, p.start, p.end, today],
  );
  const bars: ScrubBar[] = points.map((pt) => ({
    key: pt.key,
    date: pt.date,
    label: pt.label,
    value: pt.value,
    detail: pt.incomplete ? "incomplete record" : pt.gain === null ? undefined : `gain ${formatSigned(pt.gain)}`,
  }));
  const trend = points.map((pt) => pt.cost);
  const liveIdx = points.flatMap((pt, i) => (pt.value !== null ? [i] : []));
  const pickedIdx = picked ? points.findIndex((pt) => pt.key === picked && pt.value !== null) : -1;
  const restIdx = pickedIdx >= 0 ? pickedIdx : (liveIdx[liveIdx.length - 1] ?? -1);
  const shownIdx = scrub ?? (restIdx >= 0 ? restIdx : null);
  const shown = shownIdx !== null ? points[shownIdx] : null;
  const gaps = points.filter((pt) => pt.incomplete).length;
  const first = model.series[0]?.date ?? today;

  const reset = () => {
    setPicked(null);
    setScrub(null);
  };

  return (
    <section className="glass glass-card" aria-label="Portfolio value per day">
      <Segmented
        label="Period"
        fullWidth
        options={VIEWS}
        value={view}
        onChange={(v) => {
          setAnchor(shown?.day ?? null);
          setView(v);
          reset();
        }}
      />
      <ReadoutRow>
        <ChartReadout
          eyebrow={scrub !== null ? "Day value" : "Value"}
          value={shown?.value ?? null}
          detail={<span data-testid="invest-readout-label">{shown ? shown.label : p.label}</span>}
        />
        <PeriodNav
          onPrevious={() => {
            setAnchor(shiftPeriod(view, p.start, -1));
            reset();
          }}
          onNext={() => {
            const next = shiftPeriod(view, p.start, 1);
            if (next > today) return;
            setAnchor(next);
            reset();
          }}
          previousDisabled={p.start <= first}
          nextDisabled={isCurrent}
          currentLabel={NOW_LABEL[view]}
          showCurrent={!isCurrent}
          onCurrent={() => {
            setAnchor(null);
            reset();
          }}
        />
      </ReadoutRow>
      <ScrubChart
        label={`Portfolio value, ${p.label}. Drag to see each column.`}
        bars={bars}
        trend={trend}
        trendInDomain
        selectedIndex={restIdx >= 0 ? restIdx : null}
        view={view}
        color="count"
        trendColor="day"
        emptyText="There is no complete record in this period"
        onScrub={setScrub}
        onSelect={(i) => setPicked(points[i]?.key ?? null)}
      />
      <ChartLegend
        items={[
          { label: "Value (columns)", color: "count" },
          { label: "Cost basis (line)", color: "day" },
        ]}
      />
      <ChartHint>Drag your finger or the mouse across the bars.</ChartHint>
      {gaps > 0 ? (
        <p className={styles.gapNote} data-testid="invest-gap-note">
          {gaps === 1 ? "1 day" : `${gaps} days`} with an incomplete record (a price or position is missing) are shown as a gap, not as a drop.
        </p>
      ) : null}
      <p className={styles.pillsLabel}>{shown ? shown.label : p.label}</p>
      <ReadoutPills
        label="Selection details"
        items={[
          { label: "Value", value: shown?.value == null ? null : formatEuro(shown.value), color: "count" },
          { label: "Cost", value: shown?.cost == null ? null : formatEuro(shown.cost), color: "day" },
          {
            label: "Gain",
            value: shown?.gain == null ? null : `${shown.gain > 0 ? "▲ " : shown.gain < 0 ? "▼ " : ""}${formatSigned(shown.gain)}`,
            color: shown?.gain != null && shown.gain < 0 ? "health" : "in",
          },
        ]}
      />
    </section>
  );
}

const glyphOf = (ticker: string) => (ticker.split("-").pop() || ticker).slice(0, 3).toUpperCase();

function record(row: PositionRow, today: Iso): BrowseRecord {
  const age = row.valueDate ? Math.max(0, Math.round((Date.parse(today) - Date.parse(row.valueDate)) / 86_400_000)) : null;
  return {
    id: row.ticker,
    title: row.name ?? row.ticker,
    subtitle: (
      <span className={browseStyles.sub}>
        {[row.name ? row.ticker : null, row.platform, row.type, row.latestQuantity === null ? null : `${formatNumber(row.latestQuantity)} pcs`]
          .filter(Boolean)
          .join(" · ")}
      </span>
    ),
    amount: (
      <span className={styles.rowAmount}>
        <span>{formatEuro(row.latestValue)}</span>
        <Gain gain={row.gain} pct={row.gainPct} className={styles.rowGain} />
      </span>
    ),
    icon: <span className={styles.glyph}>{glyphOf(row.ticker)}</span>,
    sheetTitle: row.ticker,
    sheetDescription: row.name ?? undefined,
    chips:
      age !== null && age > 3 ? (
        <>
          <StatusChip status="estimate" label="estimate" />
          {age > 7 ? <StatusChip status="stale" label="stale" /> : null}
        </>
      ) : undefined,
    fields: [
      { label: "Symbol", value: row.ticker },
      { label: "Name", value: row.name },
      { label: "Type", value: row.type },
      { label: "Platform", value: row.platform },
      { label: "Currency", value: row.currency },
      { label: "Quantity", value: row.latestQuantity === null ? null : formatNumber(row.latestQuantity) },
      { label: "Average cost", value: row.avgCost === null ? null : `${formatNumber(row.avgCost)}${row.currency ? ` ${row.currency}` : ""}` },
      { label: "Cost basis", value: row.cost === null ? null : formatEuro(row.cost) },
      { label: "Value", value: row.latestValue === null ? null : formatEuro(row.latestValue) },
      { label: "Gain / Loss", value: row.gain === null ? null : <Gain gain={row.gain} pct={row.gainPct} /> },
      { label: "Value from", value: row.valueDate ? formatShortDate(row.valueDate) : null },
      { label: "Position opened", value: row.opened ? formatShortDate(row.opened) : null },
      { label: "Status", value: row.status },
      { label: "Last update", value: row.lastUpdated ? formatShortDate(row.lastUpdated) : null },
      { label: "Notes", value: row.notes },
    ],
    extra: (
      <>
        <h3 className={styles.logTitle}>Latest records</h3>
        {row.recent.length === 0 ? (
          <p className={styles.gapNote}>There are no records yet in Portfolio_Log.</p>
        ) : (
          <div className={styles.logWrap}>
            <table className={styles.log}>
              <caption className="sr-only-glass">Latest {row.recent.length} records of {row.ticker}</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Price</th>
                  <th scope="col">Value €</th>
                </tr>
              </thead>
              <tbody>
                {row.recent.map((r) => (
                  <tr key={r.date}>
                    <td>{formatShortDate(r.date)}</td>
                    <td>{formatNumber(r.quantity)}</td>
                    <td>{r.price === null ? UNKNOWN : `${formatNumber(r.price)}${r.currency ? ` ${r.currency}` : ""}`}</td>
                    <td>{formatEuro(r.valueEur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    ),
  };
}

export function InvestmentsScreen({ positions, log, today, error }: InvestmentsScreenProps) {
  const model = useMemo(() => investmentsModel(positions, log, today), [positions, log, today]);
  const h = model.headline;
  const ev = model.evidence;
  const gainTone = h?.gain == null ? undefined : h.gain > 0 ? "var(--ok)" : h.gain < 0 ? "var(--bad)" : undefined;
  const GainIcon = h?.gain != null && h.gain < 0 ? TrendingDown : TrendingUp;
  const empty = !model.hasPositions && !model.hasLog;

  const pins = (
    <>
      <PinnedCard
        id="pin-value"
        label="Portfolio value"
        color="count"
        icon={<Wallet />}
        when={h ? formatShortDate(h.date) : undefined}
        value={h?.value == null ? null : formatEuro(h.value)}
        note={
          h ? (
            model.asOf && model.asOf !== h.date ? `Last complete day · the ${formatShortDate(model.asOf)} is incomplete` : "Last complete day"
          ) : model.hasLog ? (
            "No complete day yet"
          ) : (
            "It will appear with the first record"
          )
        }
      />
      <PinnedCard
        id="pin-cost"
        label="Cost basis"
        color="day"
        icon={<Coins />}
        when={h ? formatShortDate(h.date) : undefined}
        value={h?.cost == null ? null : formatEuro(h.cost)}
        note={h && h.cost === null ? "Missing cost on some position" : "Total invested"}
      />
      <PinnedCard
        id="pin-gain"
        label="Gain / Loss"
        color={h?.gain != null && h.gain < 0 ? "health" : "in"}
        icon={<GainIcon />}
        when={h ? formatShortDate(h.date) : undefined}
        value={
          h?.gain == null ? null : (
            <span style={{ color: gainTone }} data-direction={h.gain > 0 ? "up" : h.gain < 0 ? "down" : "flat"}>
              {formatSigned(h.gain)}
            </span>
          )
        }
        note={h?.gain == null ? "Needs value and cost" : `${h.gain > 0 ? "▲" : h.gain < 0 ? "▼" : ""} ${formatSignedPct(h.gainPct)} relative to cost`.trim()}
      />
    </>
  );

  return (
    <CategoryPage
      title="Investments"
      color="count"
      icon={<TrendingUp />}
      description="The portfolio in your brokerage account: value per day, cost basis and gain or loss."
      headerChips={
        ev && (ev.estimate || ev.stale) ? (
          <>
            {ev.estimate ? <StatusChip status="estimate" label="estimate" /> : null}
            {ev.stale ? <StatusChip status="stale" label="stale" /> : null}
          </>
        ) : undefined
      }
      pins={pins}
      chart={!error && model.hasLog ? <InvestmentsChart model={model} today={today} /> : undefined}
      listLabel="Positions"
      groups={[{ key: "positions", header: "Positions", records: model.positions.map((r) => record(r, today)) }]}
      empty={{
        title: "No positions have been entered yet",
        detail: (
          <>
            Positions are entered in the <b>Portfolio</b> tab and the daily values in the <b>Portfolio_Log</b> of Google Sheet. As soon as there are
            rows, they will appear here.
          </>
        ),
      }}
      error={
        error
          ? { source: error, detail: `Reading the sheet “${error}” failed. Check that the tab exists in the Google Sheet.` }
          : null
      }
      footnote={
        <p>
          Prices are entered by a separate routine; the app only reads them. This is not investment advice.
          {empty || error ? null : model.asOf ? ` Last record: ${formatShortDate(model.asOf)}.` : null}
        </p>
      }
    />
  );
}
