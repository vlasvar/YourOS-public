"use client";

import { useMemo, useState } from "react";

import { ChartHint, ChartReadout, EmptyState, ReadoutPills, ScrubChart, SectionHeader, formatEuro, type ScrubBar } from "@/components/glass";
import type { AnnualPlanPoint } from "@/lib/finance/types";
import { dateFormat } from "@/lib/locale";

const monthLong = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" });

/** Σύνολο περιθωρίου των γνωστών μηνών; null όταν κανένας μήνας δεν έχει τιμή. */
export function annualSurplus(points: AnnualPlanPoint[]): number | null {
  const known = points.filter((p) => p.baseSurplus !== null);
  return known.length ? Math.round(known.reduce((t, p) => t + (p.baseSurplus as number), 0) * 100) / 100 : null;
}

/** The rolling 12-month cash-flow plan, restyled as a glass card (was cash-flow-plan.tsx). */
export function CashFlowCard({ points }: { points: AnnualPlanPoint[] }) {
  const [scrub, setScrub] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const bars: ScrubBar[] = useMemo(
    () =>
      points.map((p) => ({
        key: p.month,
        date: `${p.month}-01`,
        label: monthLong.format(new Date(`${p.month}-01T00:00:00Z`)),
        value: p.commitments,
      })),
    [points],
  );
  const surplus = annualSurplus(points);
  const index = scrub ?? selected ?? (points.length ? points.length - 1 : null);
  const point = index != null ? points[index] : null;

  return (
    <>
      <SectionHeader title="Cash-flow plan" detail="next 12 months" />
      {points.length === 0 ? (
        <EmptyState title="No annual plan" detail="The Annual Plan has not been migrated to the active register yet; the chart will appear when there are totals." />
      ) : (
        <section className="glass glass-card" aria-label="12-month cash-flow plan">
          <ChartReadout
            eyebrow={scrub != null ? "Month commitments" : "12-month margin"}
            value={scrub != null ? (point?.commitments ?? null) : surplus}
            detail={
              scrub != null
                ? bars[scrub]?.label
                : "Investments and unconfirmed income are not included"
            }
          />
          <ScrubChart
            label="Commitments per month. Drag to see each month."
            bars={bars}
            view="year"
            color="bills"
            selectedIndex={selected}
            onScrub={setScrub}
            onSelect={setSelected}
            emptyText="No commitments"
          />
          <ReadoutPills
            label="Month details"
            items={[
              { label: "Income", value: point ? formatEuro(point.income) : null, color: "in" },
              { label: "Commitments", value: point ? formatEuro(point.commitments) : null, color: "bills" },
              { label: "Margin", value: point ? formatEuro(point.baseSurplus) : null, color: "cash" },
            ]}
          />
          <ChartHint>Drag your finger or the mouse across the bars.</ChartHint>
        </section>
      )}
    </>
  );
}
