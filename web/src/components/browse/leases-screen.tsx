"use client";

import { currencySymbol } from "@/lib/locale";
import { Building2 } from "lucide-react";

import { CalendarIcon, PinnedCard, StatusChip, formatEuro, formatShortDate } from "@/components/glass";
import { PROPERTY_STATUS_UNKNOWN, isRented, type PropertiesModel, type PropertyRecord } from "@/lib/properties-model";

import styles from "./browse.module.css";
import { CategoryPage, type BrowseRecord } from "./category-page";

function statusChip(p: PropertyRecord) {
  if (p.status === null) return <StatusChip status="unknown" label={PROPERTY_STATUS_UNKNOWN} />;
  if (isRented(p)) return <StatusChip status="paid" label={p.status} />;
  return <StatusChip status="unknown" label={p.status} />;
}

function record(p: PropertyRecord): BrowseRecord {
  return {
    id: p.id,
    title: p.name,
    subtitle: (
      <span className={styles.sub}>
        <span>{[p.address, p.tenant, p.leaseEnd ? `until ${formatShortDate(p.leaseEnd)}` : null].filter(Boolean).join(" · ") || p.type || "—"}</span>
        {p.status === null ? <StatusChip status="unknown" label={PROPERTY_STATUS_UNKNOWN} /> : null}
      </span>
    ),
    amount: p.monthlyRent,
    icon: <Building2 />,
    sheetDescription: [p.type, p.address].filter(Boolean).join(" · ") || undefined,
    chips: statusChip(p),
    fields: [
      { label: "Address", value: p.address },
      { label: "Type", value: p.type },
      { label: "Owner", value: p.owner },
      { label: "Status", value: p.status ?? PROPERTY_STATUS_UNKNOWN },
      { label: "Tenant", value: p.tenant },
      { label: `Rent ${currencySymbol}/month`, value: p.monthlyRent === null ? null : formatEuro(p.monthlyRent) },
      { label: "Lease start", value: p.leaseStart ? formatShortDate(p.leaseStart) : null },
      { label: "Lease end", value: p.leaseEnd ? formatShortDate(p.leaseEnd) : null },
      { label: "Deposit", value: p.deposit === null ? null : formatEuro(p.deposit) },
      {
        label: "Lease document",
        value: p.documentUrl ? (
          <a className={styles.link} href={p.documentUrl} target="_blank" rel="noopener noreferrer">
            Open document
          </a>
        ) : null,
      },
      { label: "In your budget", value: p.inOwnerBudget === null ? null : p.inOwnerBudget ? "Yes" : "No" },
      { label: "Note", value: p.note },
    ],
  };
}

export function LeasesScreen({ model, error }: { model: PropertiesModel | null; error?: string | null }) {
  const pins = model ? (
    <>
      <PinnedCard
        id="pin-rent"
        label="Monthly rents"
        color="home"
        icon={<Building2 />}
        value={model.monthlyRent === null ? null : formatEuro(model.monthlyRent)}
        note={
          model.rentedCount === 0
            ? "No rented property with a known rent"
            : model.rentIsOthers
              ? `${model.rentedCount} rented · income of ${model.rentOwners.join(", ") || "a third party"}`
              : `${model.rentedCount} rented · your income`
        }
      />
      <PinnedCard
        id="pin-properties"
        label="Properties"
        color="day"
        icon={<Building2 />}
        value={String(model.rows.length)}
        note={
          model.unknownStatusCount
            ? `${model.rentedCount} rented · ${model.unknownStatusCount} no recorded status`
            : `${model.rentedCount} rented`
        }
      />
      <PinnedCard
        id="pin-lease-end"
        label="Next lease end"
        color="bills"
        icon={<CalendarIcon />}
        value={model.nextLeaseEnd ? formatShortDate(model.nextLeaseEnd.date) : null}
        note={model.nextLeaseEnd ? model.nextLeaseEnd.name : "No lease with a known end date"}
      />
    </>
  ) : undefined;
  return (
    <CategoryPage
      title="Property & leases"
      color="home"
      icon={<Building2 />}
      description="Properties by owner, tenants, rents and lease documents."
      pins={pins}
      listLabel="Properties and leases"
      groups={(model?.groups ?? []).map((g) => ({
        key: g.owner,
        header: g.mine ? `Owner · ${g.owner}` : `Owner · ${g.owner} (outside your budget)`,
        records: g.rows.map(record),
      }))}
      empty={{ title: "No recorded properties", detail: "The tab Properties has no rows yet." }}
      error={error ? { source: error } : null}
    />
  );
}
