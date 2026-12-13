"use client";

import { Landmark } from "lucide-react";
import Link from "next/link";

import { CalendarIcon, PinnedCard, formatEuro } from "@/components/glass";
import type { DebtModel } from "@/lib/browse-model";

import styles from "./browse.module.css";
import { CategoryPage, type BrowseRecord } from "./category-page";

export const DEBT_DISCLAIMER =
  "Balances reflect the last recorded amounts. Ask your assistant to reconcile duplicate or outdated entries.";

export function DebtScreen({ model, error }: { model: DebtModel | null; error?: string | null }) {
  const records: BrowseRecord[] = (model?.rows ?? []).map((row) => ({
    id: row.id,
    title: row.name,
    subtitle: row.monthlyPayment !== null && row.monthlyPayment > 0 ? `Recorded instalment ${formatEuro(row.monthlyPayment)} / month` : undefined,
    amount: row.currentBalance,
    icon: <Landmark />,
    fields: [
      { label: "Current balance", value: formatEuro(row.currentBalance) },
      { label: "Monthly instalment", value: row.monthlyPayment === null ? null : formatEuro(row.monthlyPayment) },
      { label: "Confirmation date", value: null },
    ],
    actions: <p className={styles.noteCard}>{DEBT_DISCLAIMER}</p>,
  }));

  const pins = model ? (
    <>
      <PinnedCard
        id="pin-debt-total"
        label="Total debts"
        color="debt"
        icon={<Landmark />}
        value={model.total === null ? null : formatEuro(model.total)}
        note={
          model.unknownBalances
            ? `Sum of the known balances · ${model.unknownBalances} no balance (not included in the sum)`
            : `Sum ${model.rows.length} recorded balances`
        }
      />
      <PinnedCard
        id="pin-debt-monthly"
        label="Monthly instalments"
        color="bills"
        icon={<CalendarIcon />}
        value={model.monthly === null ? null : formatEuro(model.monthly)}
        note={model.unknownMonthly ? `${model.unknownMonthly} no recorded instalment` : "Recorded instalments"}
      />
    </>
  ) : undefined;

  return (
    <CategoryPage
      title="Loans & cards"
      color="debt"
      icon={<Landmark />}
      description={
        <>
          A summary of what is owed. Payments are made on the{" "}
          <Link href="/" prefetch={false} className={styles.link}>
            Summary
          </Link>
          .
        </>
      }
      pins={pins}
      listLabel="Loans and cards"
      groups={[{ key: "debts", header: "Debts", records }]}
      empty={{ title: "No active loans or cards" }}
      error={error ? { source: error } : null}
      before={
        model && records.length ? (
          <p className={styles.note}>
            No instalment chart is shown: the data has no end dates. Which debt ends first is shown on the{" "}
            <Link href="/browse/goals" prefetch={false} className={styles.link}>
              Goals · Level 2
            </Link>
            .
          </p>
        ) : undefined
      }
      footnote={<p>{DEBT_DISCLAIMER}</p>}
    />
  );
}
