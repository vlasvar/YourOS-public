"use client";

import type { ReactNode } from "react";

import { Sheet, formatEuro } from "@/components/glass";
import type { AnnualOutlook } from "@/lib/finance/year-outlook";
import type { YearScenarioInput } from "@/lib/finance/year-projection";
import { ENFIA_COUNT_OPTIONS, ENFIA_START_OPTIONS, type YearModel } from "@/lib/year2027";

import styles from "./year.module.css";

type Props = {
  open: boolean;
  onClose: () => void;
  data: AnnualOutlook;
  input: YearScenarioInput;
  onChange: (next: YearScenarioInput) => void;
  onReset: () => void;
  model: YearModel;
  fallbackFocus?: () => HTMLElement | null;
};

function NumberField({ label, value, step, onChange }: { label: string; value: string; step: number; onChange: (v: string) => void }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <input inputMode="decimal" type="number" min="0" step={step} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={styles.toggle}>
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/**
 * "Σενάρια": every what-if control of the old /budget page. Changes stay in
 * this browser tab; they recalculate through lib/finance/year-projection.ts
 * and never touch the Sheet.
 */
export function ScenarioSheet({ open, onClose, data, input, onChange, onReset, model, fallbackFocus }: Props) {
  const set = <K extends keyof YearScenarioInput>(key: K) => (value: YearScenarioInput[K]) => onChange({ ...input, [key]: value });
  const { scenario, totals } = model;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Scenarios"
      description="Changes here don't affect real payments or the Sheet."
      fallbackFocus={fallbackFocus}
    >
      <div className={styles.form}>
        <p className={styles.formHead}>Estimated bills</p>
        <div className={styles.grid2}>
          <NumberField label="Electricity · €/month" value={input.electricity} step={5} onChange={set("electricity")} />
          <NumberField label="Mobile · €/month" value={input.mobile} step={5} onChange={set("mobile")} />
          <NumberField label="Landline · €/month" value={input.landline} step={1} onChange={set("landline")} />
          <NumberField label="Water · €/quarter" value={input.water} step={5} onChange={set("water")} />
        </div>
        <p className={styles.hintText}>
          The amounts come from your payments. Water appears in the February, May, August and November cycles.
        </p>

        <p className={styles.formHead}>Property tax · your own scenario</p>
        <div className={styles.grid2}>
          <NumberField label="Yearly property tax · €" value={input.propertyAmount} step={10} onChange={set("propertyAmount")} />
          <SelectField label="Number of instalments" value={input.propertyCount} options={ENFIA_COUNT_OPTIONS} onChange={set("propertyCount")} />
          <SelectField label="First cycle month" value={input.propertyStart} options={ENFIA_START_OPTIONS} onChange={set("propertyStart")} />
        </div>
        <p className={styles.hintText}>
          In the current scenario: {model.taxMonths} instalments within {data.year}, about {formatEuro(model.enfiaInstallment)} each. This is
          planning, not an official tax authority date.
        </p>

        <p className={styles.formHead}>Personal spending and extra taxes</p>
        <NumberField label="Goal personal spending · €/month" value={input.target} step={25} onChange={set("target")} />
        <Toggle
          label={`Possible extra tax instalment ${formatEuro(data.potentialTax114)} from March (separate from property tax)`}
          checked={input.tax}
          onChange={set("tax")}
        />

        <p className={styles.formHead}>Bonus</p>
        <NumberField label="Annual bonus · planning amount €" value={input.bonusAmount} step={100} onChange={set("bonusAmount")} />
        <Toggle label="Count the bonus in the annual scenario" checked={input.bonusEnabled} onChange={set("bonusEnabled")} />

        <div className={styles.result} aria-live="polite">
          <div>
            <span>Total income</span>
            <b>{formatEuro(totals.income)}</b>
          </div>
          <div>
            <span>Obligations, bills and taxes</span>
            <b>{formatEuro(totals.fixed)}</b>
          </div>
          <div>
            <span>Indicative personal margin</span>
            <b>{formatEuro(totals.spending)}</b>
          </div>
        </div>
        {scenario.monthlyTarget !== null ? (
          <p className={styles.callout}>
            If you keep personal spending of {formatEuro(scenario.monthlyTarget)} every month, the theoretical annual margin after it
            is <strong>{formatEuro(totals.leftover ?? 0)}</strong>. This is not a bank balance or automatic savings.
          </p>
        ) : null}
        <button type="button" className={styles.secondary} onClick={onReset}>
          Reset to defaults
        </button>
      </div>
    </Sheet>
  );
}
