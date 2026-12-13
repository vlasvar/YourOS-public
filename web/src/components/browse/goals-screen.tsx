"use client";

import { Target } from "lucide-react";

import { PinnedCard, Ring, WalletIcon, formatEuro, formatShortDate } from "@/components/glass";
import { goalEditValues, type GoalRow } from "@/lib/browse-model";
import type { LevelProgress } from "@/lib/active-register/daily-budget";

import styles from "./browse.module.css";
import { CategoryPage, type BrowseRecord } from "./category-page";

function record(row: GoalRow): BrowseRecord {
  const g = row.goal;
  return {
    id: row.id,
    title: row.name,
    subtitle: [row.type, row.status].filter(Boolean).join(" · "),
    amount: row.targetAmount,
    icon: <Target />,
    fields: [
      { label: "Type", value: g.type },
      { label: "Status", value: g.status },
      { label: "Priority", value: g.priority },
      { label: "Goal", value: g.targetAmount === null ? null : formatEuro(g.targetAmount) },
      { label: "Target date", value: row.targetDate ? formatShortDate(row.targetDate) : null },
      { label: "Monthly funding", value: g.monthlyFunding === null ? null : formatEuro(g.monthlyFunding) },
      { label: "Where it is funded", value: g.fundingLocation },
      { label: "Funding rule", value: g.fundingRule },
      { label: "Activation condition", value: g.activationGate },
      { label: "Verified", value: g.lastVerified ? formatShortDate(g.lastVerified) : null },
      { label: "Notes", value: g.notes },
    ],
    edit: { kind: "goal", values: goalEditValues(g) },
  };
}

export type GoalsScreenProps = {
  goals: GoalRow[] | null;
  /** DailyPicture.level2 — the same values as the home screen. */
  level2: LevelProgress | null;
  goalsError?: string | null;
  level2Error?: boolean;
};

export function GoalsScreen({ goals, level2, goalsError, level2Error }: GoalsScreenProps) {
  const l2 = level2;
  const pins = (
    <>
      <PinnedCard
        id="pin-level2"
        label="Level 2"
        color="goal"
        icon={<WalletIcon />}
        when="Stability"
        value={l2?.percent == null ? null : `${l2.percent}%`}
        note={l2 ? `Goal ${formatEuro(l2.target)} · 3 months of essential expenses` : "The daily register could not be read"}
        visual={<Ring color="goal" progress={l2?.percent == null ? null : 1 - l2.percent / 100} label={`Level 2: ${l2?.percent ?? "—"}% of the target`} />}
      />
      <PinnedCard
        id="pin-saved"
        label="Saved"
        color="cash"
        icon={<WalletIcon />}
        value={l2 && l2.savingsAccountFound ? formatEuro(l2.saved) : null}
        note={l2 && !l2.savingsAccountFound ? "There is no savings account yet" : "Emergency"}
      />
      <PinnedCard
        id="pin-remaining"
        label="Balance"
        color="goal"
        icon={<Target />}
        value={l2?.remaining == null ? null : formatEuro(l2.remaining)}
        note="To the level target 2"
      />
    </>
  );

  return (
    <CategoryPage
      title="Goals · Level 2"
      color="goal"
      icon={<Target />}
      description="Emergency savings and the goals you fund."
      pins={pins}
      before={
        <section className="glass glass-card" aria-label="Next debt to end">
          <h2 className={styles.cardTitle}>Next debt to end</h2>
          {l2?.nextDebt ? (
            <>
              <span className={styles.big}>{l2.nextDebt.name}</span>
              <p className={styles.noteCard}>
                Last instalment {formatShortDate(l2.nextDebt.ends)} · frees up {formatEuro(l2.nextDebt.monthly)} a month.
              </p>
            </>
          ) : (
            <p className={styles.noteCard}>{level2Error ? "The daily register could not be read." : "No debt with a known last instalment."}</p>
          )}
        </section>
      }
      listLabel="Goals"
      groups={[{ key: "goals", header: "Goals", records: (goals ?? []).map(record) }]}
      empty={{ title: "No goals", detail: "Add a financial goal when you're ready to fund it." }}
      error={goalsError ? { source: goalsError } : null}
    />
  );
}
