"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";

import {
  AppFrame,
  BagIcon,
  BankIcon,
  CalendarIcon,
  ChartHint,
  ChartLegend,
  ChartReadout,
  DocIcon,
  DuoGrid,
  EmptyState,
  ErrorState,
  HeartIcon,
  Hero,
  HighlightCard,
  ListGroup,
  ListIcon,
  ListRow,
  MiniBars,
  PeriodNav,
  PinGrid,
  PinnedCard,
  ReadoutPills,
  ReadoutRow,
  Ring,
  ScrubChart,
  SectionHeader,
  Segmented,
  Sheet,
  Skeleton,
  StatusChip,
  ThemeSwitch,
  Toast,
  TrendCard,
  TrendIcon,
  WalletIcon,
  formatEuro,
  formatNumber,
  formatShortDate,
  type AppNavItem,
} from "@/components/glass";
import type { ThemePreference } from "@/lib/theme";

import {
  DAILY,
  FIXTURE_TODAY,
  MONTH_COMPARE,
  NOW_LABEL,
  TREND_COMPARE,
  VIEW_OPTIONS,
  WEEKS,
  WEEK_COMPARE,
  chartModel,
  dayRow,
  direction,
  edgeBars,
  period,
  shift,
  type View,
} from "./fixtures";

export const SHOWCASE_NAV: AppNavItem[] = [
  { href: "/", label: "Summary", icon: <HeartIcon />, color: "day" },
  { href: "/spending", label: "Spending", icon: <BagIcon />, color: "spend" },
  { href: "/spending/day", label: "Transactions of the day", shortLabel: "Transactions", icon: <ListIcon />, color: "count" },
  { href: "/insights", label: "Trends", icon: <TrendIcon />, color: "day", inTabBar: false },
  { href: "/obligations", label: "Obligations", icon: <CalendarIcon />, color: "bills", group: "Categories" },
  { href: "/browse/statements", label: "Statements", icon: <DocIcon />, color: "doc", group: "Categories" },
];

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

function Pins({ selected }: { selected: string }) {
  const row = dayRow(selected);
  const i = DAILY.findIndex((r) => r.date === selected);
  const win = DAILY.slice(Math.max(0, i - 6), i + 1);
  const when = formatShortDate(selected);
  return (
    <PinGrid label="Pinned">
      <PinnedCard
        label="Available"
        color="cash"
        icon={<WalletIcon />}
        when="until 24/11"
        value={formatEuro(612.35)}
        note="after the cycle's obligations"
        visual={<Ring progress={20 / 31} label="Day 21 of 31 of the pay cycle" />}
      />
      <PinnedCard label="Per day" color="day" icon={<CalendarIcon />} when="Today" value={formatEuro(55.67)} note="for 11 days, including today" />
      <PinnedCard
        label="Spending"
        color="spend"
        icon={<BagIcon />}
        when={when}
        value={row ? formatEuro(row.spent) : null}
        over={selected === FIXTURE_TODAY && (row?.spent ?? 0) > 55.67}
        href="/spending"
        visual={<MiniBars label="Spending over the last days" values={win.map((r) => ({ key: r.date, value: r.spent }))} />}
      />
      <PinnedCard label="Transactions" color="count" icon={<ListIcon />} when={when} value={row ? formatNumber(row.count) : null} unit="purchases" />
      <PinnedCard
        label="Largest purchase"
        color="max"
        icon={<BankIcon />}
        when={when}
        value={row?.maxAmount != null ? formatEuro(row.maxAmount) : null}
        note={row?.maxWhat || "No purchases"}
        noteSingleLine
      />
      <PinnedCard label="Statement" color="doc" icon={<DocIcon />} when="Bank" value="13/11" note={<StatusChip status="paid" label="Up to date" />} />
    </PinGrid>
  );
}

function SpendingCard({ onDay }: { onDay: (date: string) => void }) {
  const [view, setView] = useState<View>("month");
  const [anchor, setAnchor] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const p = period(view, anchor ?? FIXTURE_TODAY);
  const current = period(view, FIXTURE_TODAY);
  const isCurrent = p.start === current.start;
  const model = useMemo(() => chartModel(period(view, anchor ?? FIXTURE_TODAY)), [view, anchor]);
  const lastLive = model.bars.reduce((acc, b, i) => (b.value != null && b.value > 0 ? i : acc), -1);
  const selectedIndex = selected ?? (lastLive >= 0 ? lastLive : null);
  const shownIndex = scrub ?? null;
  const bar = shownIndex != null ? model.bars[shownIndex] : null;
  const selBar = selectedIndex != null ? model.bars[selectedIndex] : null;
  const selRow = selBar && model.kind === "day" ? dayRow(selBar.date) : undefined;

  const note = (line: string) => setLog((l) => [line, ...l].slice(0, 4));

  return (
    <>
      <section className="glass glass-card" aria-label="Spending per day">
        <Segmented
          label="Period"
          fullWidth
          options={VIEW_OPTIONS}
          value={view}
          onChange={(v) => {
            setAnchor(selBar?.date ?? null);
            setView(v);
            setSelected(null);
            setScrub(null);
          }}
        />
        <ReadoutRow>
          {bar ? (
            <ChartReadout
              eyebrow={model.kind === "day" ? "Day total" : model.kind === "week" ? "Weekly average" : "Monthly average"}
              value={bar.value}
              unit={model.kind === "day" ? undefined : "per day"}
              detail={bar.label}
            />
          ) : (
            <ChartReadout
              eyebrow="Average"
              value={model.average}
              unit="per day"
              detail={`${p.label} · total ${formatEuro(model.total)}`}
            />
          )}
          <PeriodNav
            onPrevious={() => {
              setAnchor(shift(view, p.start, -1));
              setSelected(null);
            }}
            onNext={() => {
              const next = shift(view, p.start, 1);
              if (next <= FIXTURE_TODAY) setAnchor(next);
              setSelected(null);
            }}
            previousDisabled={p.start <= "2026-01-01" && view !== "half"}
            nextDisabled={isCurrent}
            currentLabel={NOW_LABEL[view]}
            showCurrent={!isCurrent}
            onCurrent={() => {
              setAnchor(null);
              setSelected(null);
            }}
          />
        </ReadoutRow>
        <ScrubChart
          label={`Spending, ${p.label}. Drag to see each column.`}
          bars={model.bars}
          trend={model.trend}
          average={model.average}
          selectedIndex={selectedIndex}
          view={view}
          onScrub={(i) => {
            setScrub(i);
            note(`onScrub(${i ?? "null"})`);
          }}
          onSelect={(i) => {
            setSelected(i);
            note(`onSelect(${i})`);
            if (model.kind === "day") onDay(model.bars[i].date);
          }}
        />
        <ChartLegend
          items={[
            { label: view === "half" || view === "year" ? "Trend: average of the last 3 columns" : "Trend: average of the last 7 days", color: "day" },
            { label: "Period average", color: "count", dashed: true },
          ]}
        />
        <ChartHint>Drag your finger or the mouse across the bars.</ChartHint>
        <ReadoutPills
          label="Details of the selected column"
          items={[
            { label: "Spending", value: selBar?.value != null ? formatEuro(selBar.value) : null, color: "spend" },
            { label: "Transactions", value: selRow ? formatNumber(selRow.count) : null, color: "count" },
            { label: "Largest", value: selRow?.maxAmount != null ? formatEuro(selRow.maxAmount) : null, color: "max" },
          ]}
        />
        <p data-testid="scrub-log" style={{ margin: "10px 0 0", fontSize: 12, color: "var(--fg-2)", fontFamily: "ui-monospace, monospace" }}>
          {log.length ? log.join(" · ") : "callbacks: —"}
        </p>
      </section>
    </>
  );
}

function DayList({ date }: { date: string }) {
  const row = dayRow(date);
  if (!row || !row.count) return <EmptyState title="No transactions on this day." detail={formatShortDate(date)} />;
  return (
    <ListGroup header={`${formatShortDate(date)} · ${formatEuro(row.spent)}`}>
      <ListRow icon="F" iconColor="food" title={row.maxWhat} subtitle="09:12 · Food · Bank" amount={row.maxAmount} />
      {row.count > 1 ? <ListRow icon="T" iconColor="move" title="Metro ticket" subtitle="Transport · card" amount={1.2} /> : null}
      <ListRow icon="+" iconColor="in" title="Purchase refund" subtitle="Refund" amount={6.5} incoming />
      <ListRow icon="•" iconColor="other" title="Pending amount" subtitle="Unknown amount" amount={null} />
    </ListGroup>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SectionHeader title={title} detail="test" />
      {children}
    </>
  );
}

export function GlassShowcase({ theme, themePreference }: { theme?: "light" | "dark"; themePreference: ThemePreference }) {
  const [day, setDay] = useState(FIXTURE_TODAY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const sheetTrigger = useRef<HTMLButtonElement>(null);
  const monthDir = direction(MONTH_COMPARE.current, MONTH_COMPARE.previous);
  const weekDir = direction(WEEK_COMPARE.current, WEEK_COMPARE.previous);

  return (
    <AppFrame nav={SHOWCASE_NAV} currentPath="/" theme={theme}>
      <Hero name="DEMO" subtitle="Finances" subtitleHref="/" sync="Updated: Today at 06:47"  />
      <SectionHeader detail="Drag across the chart for another day" onGlow />
      <Pins selected={day} />
      <ListGroup label="Shortcuts">
        <ListRow icon={<CalendarIcon />} iconColor="bills" title="Obligations of the next cycle" amount={1284.6} href="/obligations" />
      </ListGroup>

      <SectionHeader title="Spending" detail="per day" id="trends" />
      <SpendingCard onDay={setDay} />
      <DayList date={day} />

      <SectionHeader title="Trends" detail="daily spending" />
      <TrendCard label="Spending" icon={<BagIcon />} direction={TREND_COMPARE.dir} weeks={WEEKS} recent={TREND_COMPARE.a} base={TREND_COMPARE.b} />

      <SectionHeader title="Highlights" detail="compared with before" />
      <DuoGrid label="Highlights">
        <HighlightCard
          label="Month"
          icon={<CalendarIcon />}
          direction={monthDir}
          sentences={MONTH_SENTENCES}
          current={{ label: "This month", value: MONTH_COMPARE.current }}
          previous={{ label: "Previous month", value: MONTH_COMPARE.previous }}
        />
        <HighlightCard
          label="Week"
          icon={<CalendarIcon />}
          direction={weekDir}
          sentences={WEEK_SENTENCES}
          current={{ label: "This week", value: WEEK_COMPARE.current }}
          previous={{ label: "Previous week", value: null }}
        />
      </DuoGrid>

      <SectionHeader title="Obligations" detail="per pay cycle" action={{ label: "All", href: "/obligations" }} />
      <ListGroup header="This cycle · €420,00">
        <ListRow title="Rent" subtitle="Due 01/12/2026" amount={350} trailing={<StatusChip status="open" />} />
        <ListRow title="Electricity" subtitle="Due 10/11/2026" amount={70} trailing={<StatusChip status="overdue" />} />
        <ListRow title="Mobile" subtitle="Due 05/11/2026" amount={22} trailing={<StatusChip status="paid" />} />
        <ListRow title="Water" subtitle="No date" amount={null} trailing={<StatusChip status="unknown" />} />
      </ListGroup>

      <Block title="Status">
        <div className="glass glass-card" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <StatusChip status="paid" />
          <StatusChip status="open" />
          <StatusChip status="overdue" />
          <StatusChip status="estimate" />
          <StatusChip status="stale" />
          <StatusChip status="unknown" />
        </div>
        <DuoGrid>
          <EmptyState title="Nothing open" detail="There are no obligations for this cycle." action={{ label: "Add", onClick: () => setToast("Added") }} />
          <ErrorState source="Transactions" onRetry={() => setToast("Trying again…")} />
        </DuoGrid>
        <PinGrid>
          <Skeleton variant="pin" />
          <Skeleton variant="row" count={2} />
        </PinGrid>
        <Skeleton variant="chart" />
      </Block>

      <Block title="Sheet & notification">
        <div className="glass glass-card" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
          <button ref={sheetTrigger} type="button" className="glass-focus" onClick={() => setSheetOpen(true)} style={pillStyle}>
            Open sheet
          </button>
          <button type="button" className="glass-focus" onClick={() => setToast("The payment was recorded.")} style={pillStyle}>
            Show notification
          </button>
          <ThemeSwitch initial={themePreference} />
        </div>
      </Block>

      <Block title="Edge cases">
        <section className="glass glass-card" aria-label="No data">
          <ScrubChart label="No data" bars={[]} />
        </section>
        <DuoGrid>
          <section className="glass glass-card" aria-label="One column">
            <ScrubChart label="One column" bars={edgeBars("single")} average={18.4} />
          </section>
          <section className="glass glass-card" aria-label="All zero">
            <ScrubChart label="All zero" bars={edgeBars("zero")} average={0} view="week" />
          </section>
        </DuoGrid>
        <section className="glass glass-card" aria-label="365 columns">
          <ScrubChart label="365 columns" bars={edgeBars("year")} average={22.5} />
        </section>
      </Block>

      <Block title="Two themes">
        <DuoGrid>
          {(["light", "dark"] as const).map((t) => (
            <div key={t} data-theme={t} style={{ background: "var(--bg)", color: "var(--fg)", borderRadius: 30, padding: 14, display: "grid", gap: 14, position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: "0 0 auto 0", height: 160, zIndex: 0, background: "radial-gradient(70% 90% at 15% 0%, var(--glow-magenta) 0%, transparent 70%), radial-gradient(70% 100% at 90% 0%, var(--glow-indigo) 0%, transparent 72%), linear-gradient(to bottom, var(--glow-violet) 0%, color-mix(in srgb, var(--glow-violet) 0%, var(--bg)) 100%)" }} />
              <div style={{ position: "relative", display: "grid", gap: 14 }}>
                <PinnedCard label={t === "light" ? "Light" : "Dark"} color="spend" icon={<BagIcon />} when="Today" value={formatEuro(23.4)} visual={<MiniBars label="Spending" values={DAILY.slice(-7).map((r) => ({ key: r.date, value: r.spent }))} />} />
                <ListGroup label="List sample">
                  <ListRow icon={<CalendarIcon />} iconColor="bills" title="Obligations" amount={420} href="/obligations" />
                </ListGroup>
              </div>
            </div>
          ))}
        </DuoGrid>
      </Block>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Mark as paid" description="Rent · €350,00" triggerRef={sheetTrigger}>
        <div style={{ display: "grid", gap: 12, paddingTop: 4 }}>
          <label style={{ display: "grid", gap: 6, fontSize: 14, color: "var(--fg-2)" }}>
            Payment date
            <input type="date" defaultValue={FIXTURE_TODAY} style={{ font: "inherit", fontSize: 17, padding: "12px 14px", borderRadius: 14, border: "1px solid var(--edge)", background: "var(--fill-1)", color: "var(--fg)" }} />
          </label>
          <button
            type="button"
            className="glass-focus"
            style={{ ...pillStyle, justifyContent: "center", color: "#fff", background: "var(--c-cash)", minHeight: 48 }}
            onClick={() => {
              setSheetOpen(false);
              setToast("Marked as paid.");
            }}
          >
            Paid
          </button>
        </div>
      </Sheet>
      <Toast message={toast} onDismiss={() => setToast(null)} />
    </AppFrame>
  );
}

const pillStyle = {
  all: "unset",
  boxSizing: "border-box",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "8px 16px",
  borderRadius: 999,
  fontSize: 15,
  fontWeight: 600,
  color: "var(--c-day)",
  background: "color-mix(in srgb, var(--c-day) 15%, transparent)",
} as const;
