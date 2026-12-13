"use client";

import { ShieldCheck } from "lucide-react";

import { CalendarIcon, PinnedCard, StatusChip, formatEuro, formatShortDate } from "@/components/glass";
import { CalendarButton } from "@/components/obligations/calendar-button";
import { insuranceEditValues, type InsuranceModel, type PolicyRow } from "@/lib/browse-model";

import styles from "./browse.module.css";
import { CategoryPage, type BrowseRecord } from "./category-page";

function renewalChip(row: PolicyRow) {
  if (row.renewal === "soon") {
    const d = row.daysToRenewal as number;
    return <StatusChip status="open" label={d === 0 ? "Renews today" : `Renews in ${d} d`} />;
  }
  if (row.renewal === "past") return <StatusChip status="overdue" label="Renewal date has passed" />;
  return null;
}

const isUrl = (value: string | null | undefined) => Boolean(value && /^https?:\/\//i.test(value.trim()));

function record(row: PolicyRow): BrowseRecord {
  const p = row.policy;
  const evidenceText = p.sourceEvidence ?? p.sourceFolder ?? null;
  return {
    id: row.id,
    title: row.name,
    subtitle: (
      <span className={styles.sub}>
        <span>Policy no. {p.policyReference || "—"}</span>
        <span>{[row.insurer, row.policyType].filter(Boolean).join(" · ") || "—"}</span>
        <span>Renewal {row.renewalDate ? formatShortDate(row.renewalDate) : "—"}</span>
        {renewalChip(row)}
      </span>
    ),
    amount: row.annualPremium,
    icon: <ShieldCheck />,
    sheetDescription: [p.insurer, p.policyType].filter(Boolean).join(" · ") || undefined,
    chips: (
      <>
        <StatusChip status={row.active ? "paid" : "unknown"} label={p.status} />
        {renewalChip(row)}
      </>
    ),
    fields: [
      { label: "Policy number", value: p.policyReference },
      { label: "Insurer", value: p.insurer },
      { label: "Type", value: p.policyType },
      { label: "Insured item", value: p.insuredSubject },
      { label: "Annual premium", value: row.annualPremium === null ? null : formatEuro(row.annualPremium) },
      { label: "Last premium", value: p.lastPremiumPaid === null ? null : formatEuro(p.lastPremiumPaid) },
      { label: "Frequency payment", value: p.paymentFrequency },
      { label: "Next payment", value: p.nextPaymentDue ? formatShortDate(p.nextPaymentDue) : null },
      { label: "Last payment", value: p.lastPaymentDate ? formatShortDate(p.lastPaymentDate) : null },
      { label: "Renewal", value: row.renewalDate ? formatShortDate(row.renewalDate) : null },
      { label: "Coverage period", value: p.coverageStart || p.coverageEnd ? `${p.coverageStart ?? "—"} → ${p.coverageEnd ?? "—"}` : null },
      { label: "Coverage limit", value: p.coverageLimit === null ? null : formatEuro(p.coverageLimit) },
      { label: "Main coverage", value: p.mainCoverage },
      { label: "Exclusions", value: p.keyExclusions },
      { label: "Deductibles", value: p.deductibles },
      { label: "Claims contact", value: p.claimContact },
      { label: "Evidence status", value: row.evidence },
      {
        label: "Evidence",
        value: isUrl(evidenceText) ? (
          <a className={styles.link} href={(evidenceText as string).trim()} target="_blank" rel="noopener noreferrer">
            Open evidence
          </a>
        ) : (
          evidenceText
        ),
      },
      { label: "Verified", value: p.lastVerified ? formatShortDate(p.lastVerified) : null },
      { label: "Notes", value: p.notes },
    ],
    edit: { kind: "insurance", values: insuranceEditValues(p) },
    actions:
      row.active && p.nextPaymentDue ? <CalendarButton sourceKind="insurance" recordId={p.recordId} name={p.name} /> : undefined,
  };
}

export function InsuranceScreen({ model, error }: { model: InsuranceModel | null; error?: string | null }) {
  const next = model?.nextRenewal ?? null;
  const pins = model ? (
    <>
      <PinnedCard
        id="pin-premiums"
        label="Annual premiums"
        color="health"
        icon={<ShieldCheck />}
        value={model.annualTotal === null ? null : formatEuro(model.annualTotal)}
        note={
          model.unknownPremiums
            ? `Active policies · ${model.unknownPremiums} with an unknown premium`
            : "Last premium × payments a year"
        }
      />
      <PinnedCard
        id="pin-renewal"
        label="Next renewal"
        color="bills"
        icon={<CalendarIcon />}
        value={next ? formatShortDate(next.date) : null}
        note={
          next ? (
            <span className={styles.sub}>
              <span>{next.name}</span>
              {next.soon ? <StatusChip status="open" label={next.days === 0 ? "today" : `in ${next.days} d`} /> : null}
            </span>
          ) : (
            "No upcoming renewal with a known date"
          )
        }
      />
      <PinnedCard
        id="pin-policies"
        label="Policies"
        color="day"
        icon={<ShieldCheck />}
        value={String(model.rows.length)}
        note={`${model.activeCount} active · ${model.soonCount} renew within 30 days`}
      />
    </>
  ) : undefined;

  return (
    <CategoryPage
      title="Insurance"
      color="health"
      icon={<ShieldCheck />}
      description="Coverage, premiums, evidence and renewals."
      pins={pins}
      listLabel="Insurance policies"
      groups={[{ key: "policies", header: "Policies", records: (model?.rows ?? []).map(record) }]}
      empty={{ title: "No insurance policies", detail: "Add a policy to track coverage and renewals." }}
      error={error ? { source: error } : null}
    />
  );
}
