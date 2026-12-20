"use client";

import { CalendarRange, ShieldAlert } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import {
  CalendarIcon,
  ChartHint,
  ChartLegend,
  ChartReadout,
  ErrorState,
  PageHeader,
  ListGroup,
  ListRow,
  PinGrid,
  PinnedCard,
  ReadoutPills,
  ReadoutRow,
  SectionHeader,
  Sheet,
  TrendIcon,
  WalletIcon,
  formatEuro,
  type ChartLegendItem,
  type ReadoutPill,
} from "@/components/glass";
import { QuickAddButton } from "@/components/quick-add/quick-add";
import { routeHref } from "@/components/shell/nav-config";
import type { AnnualOutlook } from "@/lib/finance/year-outlook";
import { defaultScenarioInput, type YearScenarioInput } from "@/lib/finance/year-projection";
import { ENFIA_START_OPTIONS, incomeCycleName, incomeEventAmount, yearModel, type YearModel, type YearPeriodView } from "@/lib/year2027";

import { ScenarioSheet } from "./scenario-sheet";
import { SignedBarChart } from "./signed-bar-chart";
import styles from "./year.module.css";
import { numberFormat } from "@/lib/locale";

const compact = numberFormat( { maximumFractionDigits: 0 });
const tickEuro = (v: number) => `${v < 0 ? "-" : ""}€${compact.format(Math.abs(v))}`;
const minus = (v: number) => `−${formatEuro(v)}`;
const plus = (v: number) => `+${formatEuro(v)}`;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function periodPills(view: YearPeriodView, target: number | null): ReadoutPill[] {
  const pills: ReadoutPill[] = [
    { label: "Income", value: formatEuro(view.income), color: "in" },
    { label: "Obligations", value: formatEuro(view.obligations), color: "bills" },
    { label: "Margin", value: formatEuro(view.room), color: view.room < 0 ? "health" : "cash" },
  ];
  if (target !== null) pills.push({ label: "After the target", value: formatEuro(view.afterTarget), color: "count" });
  const a = view.period.actual;
  if (a) {
    pills.push(
      { label: "Income · actual", value: formatEuro(a.income), color: "day" },
      { label: "Spending · actual", value: formatEuro(a.expenses), color: "day" },
      { label: "Difference · actual", value: formatEuro(a.delta), color: "day" },
    );
  }
  return pills;
}

function yearPills(model: YearModel): ReadoutPill[] {
  const pills: ReadoutPill[] = [
    { label: "Income", value: formatEuro(model.totals.income), color: "in" },
    { label: "Obligations", value: formatEuro(model.totals.fixed), color: "bills" },
    { label: "Margin", value: formatEuro(model.totals.spending), color: model.totals.spending < 0 ? "health" : "cash" },
  ];
  if (model.totals.leftover !== null) pills.push({ label: "After the target", value: formatEuro(model.totals.leftover), color: "count" });
  return pills;
}

function PeriodDetail({ view, target }: { view: YearPeriodView; target: number | null }) {
  const p = view.period;
  const f = view.flow;
  return (
    <div className={styles.sheetStack}>
      <ListGroup header="Cycle income">
        <ListRow title="Regular income" amount={plus(p.income)} />
        {p.extraIncome.map((extra) => (
          <ListRow key={extra.id} title={extra.name} subtitle={extra.basis} amount={<span className={styles.in}>{plus(extra.amount)}</span>} />
        ))}
        <ListRow title={<b>Total cycle income</b>} amount={formatEuro(p.incomeWithExtras)} />
      </ListGroup>
      <ListGroup header="Obligations and charges">
        <ListRow title="Fixed obligations and transport" amount={minus(p.fixed)} />
        <ListRow title="Estimated bills" amount={minus(p.monthBills)} />
        {p.enfia > 0 ? <ListRow title="Property tax · instalment (scenario)" amount={minus(p.enfia)} /> : null}
        {p.charges.map((c) => (
          <ListRow key={c.recordId + c.date} title={c.name} subtitle={`${dm(c.date)} · ${c.basis}`} amount={minus(c.amount)} />
        ))}
        {p.pendingTax > 0 ? <ListRow title="Extra tax instalment (scenario)" amount={minus(p.pendingTax)} /> : null}
      </ListGroup>
      <ListGroup header="Result">
        <ListRow title={<b>Cycle margin</b>} subtitle="After obligations, bills and taxes" amount={formatEuro(p.spendable)} />
        {target !== null ? <ListRow title="After the personal target" amount={formatEuro(p.postLiving)} /> : null}
      </ListGroup>
      <ListGroup header="Budget and Actual">
        <ListRow title="Income · Budget" amount={formatEuro(f.income)} />
        <ListRow title="Spending · Budget" subtitle="Includes the personal target" amount={formatEuro(f.expenses)} />
        <ListRow title="Difference · Budget" amount={formatEuro(f.delta)} />
        <ListRow title="Income · Actual" amount={formatEuro(f.actualIncome)} />
        <ListRow title="Spending · Actual" amount={formatEuro(f.actualExpenses)} />
        <ListRow title="Difference · Actual" amount={formatEuro(f.actualDelta)} />
      </ListGroup>
      {p.actual ? null : <p className={styles.hintText}>There are no recorded transactions in this cycle yet (“—”).</p>}
    </div>
  );
}

function IncomeDetail({ data, model }: { data: AnnualOutlook; model: YearModel }) {
  return (
    <div className={styles.sheetStack}>
      <ListGroup header="Regular income">
        <ListRow title="Salary · 12×" amount={formatEuro(data.salary * 12)} />
        <ListRow title="Secondary income · 12×" amount={formatEuro(data.receipt27 * 12)} />
        <ListRow title="Car allowance · 12×" amount={formatEuro(data.allowance * 12)} />
      </ListGroup>
      <ListGroup header={`Extra annual receipts (estimate) · ${formatEuro(model.extrasAnnual)}`}>
        {data.incomeEvents.map((item) => (
          <ListRow
            key={item.id}
            title={item.name}
            subtitle={`${dm(item.date)} · cycle ${incomeCycleName(item.date)} · ${item.kind === "performance" ? "Bonus by assumption" : "Statutory allowance"}`}
            amount={<span className={styles.in}>{formatEuro(incomeEventAmount(item, model.scenario))}</span>}
          />
        ))}
      </ListGroup>
      <p className={styles.hintText}>
        Bonus amounts are approximations of net pay based on the known monthly salary, not a payroll settlement. The bonus does not
        constitute guaranteed income.
      </p>
    </div>
  );
}

function scenarioLine(model: YearModel): string {
  const s = model.scenario;
  const start = ENFIA_START_OPTIONS.find((o) => Number(o.value) === s.firstInstallment)?.label ?? `month ${s.firstInstallment}`;
  return [
    `Accounts ${formatEuro(s.monthlyElectricity + s.monthlyMobile + s.monthlyLandline)}/month`,
    `Property tax ${formatEuro(s.yearlyEnfia)} in ${s.installments} instalments from ${start}`,
    s.tax ? "with extra tax instalment" : "without extra tax instalment",
    s.bonusEnabled ? `bonus ${formatEuro(s.plannedBonus)}` : "without bonus",
    s.monthlyTarget === null ? "without a target" : `target ${formatEuro(s.monthlyTarget)}/month`,
  ].join(" · ");
}

/** /browse/2027 — the 2027 annual outlook (plan §3.4), replacing /budget. */
export function YearScreen({ data }: { data: AnnualOutlook }) {
  const [input, setInput] = useState<YearScenarioInput>(() => defaultScenarioInput(data));
  const model = useMemo(() => yearModel(data, input), [data, input]);
  const [scrub, setScrub] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [periodOpen, setPeriodOpen] = useState<number | null>(null);
  const scenarioTrigger = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const target = model.scenario.monthlyTarget;
  const focusIndex = scrub ?? selected;
  const focus = focusIndex != null ? model.periods[focusIndex] : null;
  const negatives = model.periods.filter((p) => p.room < 0).length;
  const legend: ChartLegendItem[] = [{ label: "Cycle margin (below zero: red)", color: "cash" }];
  if (target !== null) legend.push({ label: `Personal target ${formatEuro(target)}/month`, color: "count", dashed: true });
  if (model.hasActual) legend.push({ label: "○ Actual difference (income − bank spending)", color: "day" });
  const openPeriod = periodOpen != null ? model.periods[periodOpen] : null;

  return (
    <>
      <PageHeader
        title="2027"
        back={{ href: routeHref("/browse"), label: "Browse" }}
        glyph={{ icon: <CalendarRange strokeWidth={2.2} />, color: "day" }}
        lead="12 pay cycles · from payday to payday · Projection, not a new debt"
        action={<QuickAddButton />}
      />
      <SectionHeader detail="Drag across the chart for another cycle" onGlow />
        <PinGrid label="Pinned">
          <PinnedCard
            id="pin-income"
            label="Annual income"
            color="in"
            icon={<WalletIcon />}
            when="2027"
            value={formatEuro(model.totals.income)}
            note={`Regular ${formatEuro(model.baseAnnualIncome)} + extra ${formatEuro(model.extrasAnnual)}`}
            onClick={() => setIncomeOpen(true)}
          />
          <PinnedCard
            id="pin-fixed"
            label="Fixed"
            color="bills"
            icon={<CalendarIcon />}
            when="2027"
            value={formatEuro(model.totals.fixed)}
            note={`Obligations, bills and taxes · fixed ${formatEuro(data.monthlyFixed)}/month before bills`}
          />
          <PinnedCard
            id="pin-room"
            label="Living margin/month"
            color="cash"
            icon={<TrendIcon />}
            when="average"
            value={formatEuro(model.roomPerMonth)}
            over={model.roomPerMonth < 0}
            note={
              <>
                Year total {formatEuro(model.totals.spending)}
                {model.totals.leftover !== null ? (
                  <>
                    <br />
                    After the target {formatEuro(target)}/month: {formatEuro(model.totals.leftover)}
                  </>
                ) : null}
              </>
            }
          />
        </PinGrid>

      <SectionHeader title="Month by month" action={{ label: "Scenarios", onClick: () => setScenarioOpen(true) }} id="periods" />
      <section className="glass glass-card" aria-label="Margin per pay cycle">
        <ReadoutRow>
          {focus ? (
            <ChartReadout eyebrow="Margin of the cycle" value={focus.room} detail={`${focus.name} · ${focus.range}`} />
          ) : (
            <ChartReadout eyebrow="Average" value={model.roomPerMonth} unit="a month" detail={`2027 · total ${formatEuro(model.totals.spending)}`} />
          )}
          {selected != null ? (
            <button type="button" className={styles.textButton} onClick={() => setSelected(null)}>
              Whole year
            </button>
          ) : null}
        </ReadoutRow>
        <div className={styles.pillsWrap}>
          <ReadoutPills label={focus ? `Cycle details ${focus.name}` : "Year details 2027"} items={focus ? periodPills(focus, target) : yearPills(model)} />
        </div>
        <SignedBarChart
          label="Margin per pay cycle 2027. Drag to see each cycle."
          bars={model.periods.map((p) => ({
            key: String(p.period.month),
            tick: p.period.label.replace(".", "").slice(0, 3),
            label: `${p.name} · ${p.range}`,
            value: p.room,
            marker: p.period.actual?.delta ?? null,
          }))}
          selectedIndex={selected}
          reference={target}
          referenceLabel="target"
          formatTick={tickEuro}
          onScrub={setScrub}
          onSelect={setSelected}
        />
        <ChartLegend items={legend} />
        <ChartHint>
          Drag your finger or the mouse across the bars.{negatives ? ` ${negatives} cycles have a negative margin.` : ""}
        </ChartHint>
        <p className={styles.hintText}>
          Spending includes the personal target. Difference = income − spending. Actual: only recorded bank transactions, not a full
          bank reconciliation. Transfers to other banks count once as outflows.
        </p>
        {!model.hasActual ? (
          <p className={styles.hintText}>
            There are no actual transactions in the 2027 cycles yet. The comparison will appear as they are recorded.
          </p>
        ) : null}
      </section>

      <div ref={scenarioTrigger}>
        <ListGroup label="Scenario">
          <ListRow icon={<TrendIcon />} iconColor="count" title="Scenarios" subtitle={scenarioLine(model)} onClick={() => setScenarioOpen(true)} />
        </ListGroup>
      </div>

      <div ref={listRef}>
        <ListGroup header="The 12 cycles · margin">
          {model.periods.map((p, i) => (
            <ListRow
              key={p.period.month}
              icon={<span>{String(p.period.month).padStart(2, "0")}</span>}
              iconColor={p.room < 0 ? "health" : "day"}
              title={p.name}
              subtitle={`${p.range}${p.period.actual ? " · with actuals" : ""}`}
              amount={<span className={p.room < 0 ? styles.negative : undefined}>{formatEuro(p.room)}</span>}
              onClick={() => setPeriodOpen(i)}
            />
          ))}
        </ListGroup>
      </div>

      <SectionHeader title="Totals 2027" />
      <ListGroup label="Totals 2027">
        <ListRow title="Total income" amount={formatEuro(model.totals.income)} />
        <ListRow title="Obligations, bills and taxes" amount={formatEuro(model.totals.fixed)} />
        <ListRow
          title="Indicative personal margin"
          subtitle="In total after the known obligations, the bill estimates, the recurring premiums and the property tax scenario."
          amount={formatEuro(model.totals.spending)}
        />
        <ListRow title="Spending · Budget" subtitle="Obligations together with the personal target" amount={formatEuro(model.flowTotals.expenses)} />
        <ListRow
          title="After the personal target"
          subtitle={target === null ? "No target in the scenario" : "Theoretical annual margin. This is not a bank balance or automatic savings."}
          amount={model.totals.leftover}
        />
      </ListGroup>

      <SectionHeader title="What I have calculated" />
      <ListGroup label="What I have calculated">
        <ListRow title="Salary" amount={`${formatEuro(data.salary)} / month`} />
        <ListRow title="Recurring secondary income" amount={`${formatEuro(data.receipt27)} / month`} />
        <ListRow title="Car allowance" amount={`${formatEuro(data.allowance)} / month`} />
        <ListRow title="Fixed and transport" subtitle="before bills" amount={`${formatEuro(data.monthlyFixed)} / month`} />
      </ListGroup>

      <section className={`glass glass-card ${styles.footnote}`} aria-label="Assumptions and exclusions">
        <h2 className={styles.footHead}>Assumptions and exclusions</h2>
        <ul className={styles.notes}>
          {data.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
        {data.unpriced.length ? (
          <p className={styles.unpriced}>
            <ShieldAlert aria-hidden="true" />
            <span>The following have no reliable annual amount: {data.unpriced.join(" · ")}. They are not treated as zero.</span>
          </p>
        ) : null}
      </section>

      <ScenarioSheet
        open={scenarioOpen}
        onClose={() => setScenarioOpen(false)}
        data={data}
        input={input}
        onChange={setInput}
        onReset={() => setInput(defaultScenarioInput(data))}
        model={model}
        fallbackFocus={() => scenarioTrigger.current?.querySelector("button") ?? null}
      />
      <Sheet
        open={incomeOpen}
        onClose={() => setIncomeOpen(false)}
        title="Where the money comes from"
        description="The regular income and extra receipts we have placed in the right pay cycle."
        fallbackFocus={() => document.getElementById("pin-income")}
      >
        <IncomeDetail data={data} model={model} />
      </Sheet>
      <Sheet
        open={openPeriod != null}
        onClose={() => setPeriodOpen(null)}
        title={openPeriod ? `${openPeriod.name} 2027` : ""}
        description={openPeriod ? `Pay cycle ${openPeriod.range}` : undefined}
        fallbackFocus={() => (periodOpen != null ? listRef.current?.querySelectorAll("button")[periodOpen] ?? null : null)}
      >
        {openPeriod ? <PeriodDetail view={openPeriod} target={target} /> : null}
      </Sheet>
    </>
  );
}

/** Calm failure state when the outlook could not be read (the old page crashed to the error boundary). */
export function YearError({ message }: { message: string }) {
  return (
    <>
      <PageHeader
        title="2027"
        back={{ href: routeHref("/browse"), label: "Browse" }}
        glyph={{ icon: <CalendarRange strokeWidth={2.2} />, color: "day" }}
        action={<QuickAddButton />}
      />
      <ErrorState
        title="The annual projection didn't load"
        detail={`Reading the budget from the register failed: ${message}`}
      />
    </>
  );
}
