"use client";

import { useState } from "react";

import { formatEuro, formatShortDate } from "@/components/glass";
import type { ReferenceWalletMonth } from "@/lib/reference-wallet-model";

import styles from "./browse.module.css";
import { dateFormat } from "@/lib/locale";

const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  const label = dateFormat( { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  return label.charAt(0).toUpperCase() + label.slice(1);
};

/** Monthly reference payments and refunds. */
export function ReferenceWalletSection({ months }: { months: ReferenceWalletMonth[] }) {
  const [selectedKey, setSelectedKey] = useState(months[0]?.key ?? null);
  const selected = months.find((m) => m.key === selectedKey) ?? months[0] ?? null;
  const max = Math.max(1, ...(selected?.categories.map((c) => Math.abs(c.total)) ?? [1]));

  return (
    <section className={styles.referenceWallet} aria-labelledby="reference-wallet-title">
      <h3 id="reference-wallet-title" className={styles.referenceWalletTitle}>Reference payments by month</h3>
      <p className={styles.referenceWalletNote}>
        For information only. This wallet is funded outside the tracked accounts. Its amounts are not
        deducted from any balance, from the available amount or from what is free to spend, and they don&apos;t count in
        personal spending.
      </p>

      {months.length === 0 ? (
        <p className={styles.referenceWalletNote}>No recorded reference payments.</p>
      ) : (
        <>
          <ul className={styles.referenceWalletMonths} aria-label="Total per month">
            {months.map((m) => (
              <li key={m.key}>
                <button
                  type="button"
                  className={styles.referenceWalletMonth}
                  aria-pressed={m.key === selected?.key}
                  onClick={() => setSelectedKey(m.key)}
                >
                  <span>
                    {monthLabel(m.key)}
                    {m.until ? <span className={styles.referenceWalletUntil}> · until {formatShortDate(m.until)}</span> : null}
                  </span>
                  <span className={styles.referenceWalletAmount}>{formatEuro(m.total)}</span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <div className={styles.referenceWalletDetail}>
              <h4 className={styles.referenceWalletSub}>{monthLabel(selected.key)} · by category</h4>
              {selected.categories.length ? (
                <ul className={styles.referenceWalletCats}>
                  {selected.categories.map((c) => (
                    <li key={c.key} className={styles.referenceWalletCat}>
                      <span className={styles.referenceWalletCatName}>{c.label}</span>
                      <span className={styles.referenceWalletBarTrack} aria-hidden="true">
                        <span className={styles.referenceWalletBar} style={{ width: `${Math.max(0, (c.total / max) * 100)}%` }} />
                      </span>
                      <span className={styles.referenceWalletAmount}>{formatEuro(c.total)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.referenceWalletNote}>No payments this month.</p>
              )}

              {selected.payments.length ? (
                <>
                  <h4 className={styles.referenceWalletSub}>Payments</h4>
                  <ul className={styles.referenceWalletPayments}>
                    {selected.payments.map((p) => (
                      <li key={p.id} className={styles.referenceWalletPayment}>
                        <span className={styles.referenceWalletDate}>{formatShortDate(p.date)}</span>
                        <span className={styles.referenceWalletMerchant}>
                          {p.merchant}
                          {p.refund ? <span className={styles.referenceWalletUntil}> · refund</span> : null}
                        </span>
                        <span className={styles.referenceWalletAmount}>{formatEuro(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
