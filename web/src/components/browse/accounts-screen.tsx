"use client";

import { Landmark, PiggyBank, Wallet } from "lucide-react";

import { PinnedCard, StatusChip, WalletIcon, formatEuro, formatShortDate } from "@/components/glass";
import { accountsModel, type AccountRow, type AccountsModel } from "@/lib/browse-model";
import type { AnnualPlanPoint } from "@/lib/finance/types";
import { REFERENCE_WALLET_ACCOUNT } from "@/lib/insights/daily-spend";
import type { ReferenceWalletMonth } from "@/lib/reference-wallet-model";

import styles from "./browse.module.css";
import { CashFlowCard } from "./cash-flow-card";
import { CategoryPage, type BrowseRecord } from "./category-page";
import { EvidenceChips, EvidenceDots } from "./evidence";
import { ReferenceWalletSection } from "./reference-wallet-section";

export type AccountsScreenProps = {
  model: AccountsModel | null;
  plan: AnnualPlanPoint[];
  /** Name of the failed read, if any. */
  accountsError?: string | null;
  /** Reference payments per month (information only); null when the read failed. */
  referenceWallet?: ReferenceWalletMonth[] | null;
};

function record(row: AccountRow, referenceWallet: ReferenceWalletMonth[] | null | undefined): BrowseRecord {
  const shown = row.isCreditCard ? row.debt : row.balance;
  return {
    id: row.id,
    title: row.name,
    subtitle: (
      <span className={styles.sub}>
        <EvidenceChips evidence={row.evidence} />
      </span>
    ),
    amount: shown,
    icon: row.isCreditCard ? <Landmark /> : <Wallet />,
    iconColor: row.isCreditCard ? "debt" : "cash",
    sheetDescription: [row.institution, row.type].filter(Boolean).join(" · ") || undefined,
    chips: (
      <>
        {row.evidence.estimate ? <StatusChip status="estimate" label="estimate" /> : null}
        {row.evidence.stale ? <StatusChip status="stale" label="stale" /> : null}
      </>
    ),
    fields: [
      { label: "Institution", value: row.institution },
      { label: "Type", value: row.type },
      { label: "Status", value: row.status },
      { label: row.isCreditCard ? "Card debt" : row.calculated ? "Current balance (calculated)" : "Confirmed balance", value: formatEuro(shown) },
      { label: "Bank balance", value: row.calculated ? formatEuro(row.reportedBalance) : null },
      { label: "Evidence date", value: row.evidence.date ? formatShortDate(row.evidence.date) : null },
      { label: "Evidence age", value: row.evidence.ageDays === null ? null : `${row.evidence.ageDays} days` },
      { label: "In liquidity", value: row.isCreditCard ? "No · debt, not liquidity" : row.includeInLiquidity ? "Yes" : "No" },
      { label: "Available limit", value: row.isCreditCard ? formatEuro(row.availableCredit) : null },
      { label: "Notes", value: row.notes },
    ],
    edit: row.edit,
    extra: row.name.trim() === REFERENCE_WALLET_ACCOUNT && referenceWallet ? <ReferenceWalletSection months={referenceWallet} /> : undefined,
  };
}

export function AccountsScreen({ model, plan, accountsError, referenceWallet }: AccountsScreenProps) {
  const m = model ?? accountsModel([], "1970-01-01");
  const l = m.liquidity;
  const unknownNote = l.unknownBalances ? ` · ${l.unknownBalances} no balance` : "";
  const pins = model ? (
    <>
      <PinnedCard
        id="pin-liquidity"
        label={l.firm ? "Liquidity" : "Liquidity · estimate"}
        color="cash"
        icon={<WalletIcon />}
        value={l.total === null ? null : formatEuro(l.total)}
        note={
          l.accounts === 0
            ? "No account in liquidity"
            : l.firm
              ? `${l.accounts} accounts · all balances up to 3 days old`
              : `${l.accounts} accounts${unknownNote} · estimate, a balance is older than 3 days or unknown`
        }
      />
      <PinnedCard
        id="pin-primaryAccount"
        label={m.primaryAccount?.name ?? "Primary account"}
        color="day"
        icon={<Landmark />}
        value={m.primaryAccount && m.primaryAccount.balance !== null ? formatEuro(m.primaryAccount.balance) : null}
        note={
          m.primaryAccount ? (
            <span className={styles.sub}>
              <EvidenceChips evidence={m.primaryAccount.evidence} />
            </span>
          ) : (
            "No account included in liquidity"
          )
        }
      />
      <PinnedCard
        id="pin-savings"
        label="Savings"
        color="goal"
        icon={<PiggyBank />}
        value={m.savings.total === null ? null : formatEuro(m.savings.total)}
        note={
          m.savings.found ? (
            <span className={styles.sub}>
              {m.savings.rows.length} account{m.savings.rows.length === 1 ? "" : "s"}
              {m.savings.estimate ? <StatusChip status="estimate" label="estimate" /> : null}
              {m.savings.stale ? <StatusChip status="stale" label="stale" /> : null}
            </span>
          ) : (
            "There is no savings account yet"
          )
        }
      />
    </>
  ) : undefined;

  return (
    <CategoryPage
      title="Money & accounts"
      color="cash"
      icon={<Wallet />}
      description="Balances with their evidence date. Credit cards and investments stay out of liquidity."
      pins={pins}
      chart={
        model && m.dots.length ? (
          <section className="glass glass-card" aria-label="Evidence timeline">
            <h2 className={styles.cardTitle}>When each balance was confirmed</h2>
            <EvidenceDots dots={m.dots} />
            <p className={styles.noteCard} style={{ marginTop: 10 }}>
              Green: up to 3 days · orange: estimate (over 3) · red outline: stale (over 7).
            </p>
          </section>
        ) : undefined
      }
      listLabel="Accounts"
      groups={[{ key: "accounts", header: "Accounts", records: m.rows.map((row) => record(row, referenceWallet)) }]}
      empty={{ title: "No accounts", detail: "The active register has no account records." }}
      error={accountsError ? { source: accountsError } : null}
      after={<CashFlowCard points={plan} />}
      sheetSize="wide"
      fieldLayout="columns"
    />
  );
}
