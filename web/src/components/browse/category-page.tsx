"use client";

import { Pencil } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { RecordForm } from "@/components/forms/record-form";
import { EmptyState, ErrorState, ListGroup, ListRow, PageHeader, PinGrid, Sheet, UNKNOWN, type MetricColor } from "@/components/glass";
import { QuickAddButton } from "@/components/quick-add/quick-add";
import type { EditSpec } from "@/lib/browse-model";

import styles from "./browse.module.css";

export type RecordField = { label: string; value: ReactNode | null | undefined };

export type BrowseRecord = {
  id: string;
  title: string;
  /** Grey line(s) under the title in the list; may hold chips. */
  subtitle?: ReactNode;
  /** Trailing amount: a number is formatted as euros, `null` renders "—". */
  amount?: number | null | ReactNode;
  icon?: ReactNode;
  iconColor?: MetricColor;
  /** Sheet title; defaults to `title`. */
  sheetTitle?: string;
  sheetDescription?: string;
  /** Chips shown at the top of the sheet. */
  chips?: ReactNode;
  /** Every field of the record; null/empty values render "—". */
  fields: RecordField[];
  /** Switches the sheet to the shared edit form (components/forms/record-form.tsx), wired to the kind's existing action. */
  edit?: EditSpec | null;
  /** Extra controls in the sheet (links, add-to-calendar). */
  actions?: ReactNode;
  /** Read-only content under the fields (e.g. a table of recent rows). */
  extra?: ReactNode;
};

export type RecordGroup = { key: string; header?: string; records: BrowseRecord[] };

export type CategoryPageProps = {
  /** The page's single h1. */
  title: string;
  color: MetricColor;
  icon: ReactNode;
  description?: ReactNode;
  /** Chips under the description (e.g. the legacy-source chip). */
  headerChips?: ReactNode;
  /** 1–3 <PinnedCard/>s. */
  pins?: ReactNode;
  pinsLabel?: string;
  /** Optional chart card, only when the data has a time axis. */
  chart?: ReactNode;
  /** Free cards between the chart and the list. */
  before?: ReactNode;
  /** Accessible name of the record list when a group has no header. */
  listLabel: string;
  groups: RecordGroup[];
  empty?: { title: string; detail?: ReactNode };
  /** When set, the read failed: shown instead of the records. */
  error?: { detail?: ReactNode; source?: string } | null;
  /** Free cards after the list. */
  after?: ReactNode;
  /** Small grey print at the bottom. */
  footnote?: ReactNode;
  /** Record sheet size; "wide" for pages whose records carry long values or sections. */
  sheetSize?: "default" | "wide";
  /** "columns": labels left (40%), values right (60%) at every width, values wrapping. */
  fieldLayout?: "default" | "columns";
};

/** Header of the Περιήγηση screens: the shared glass PageHeader with the category glyph and the Quick Add "+". */
export function CategoryHeader({
  title,
  color,
  icon,
  description,
  chips,
  back = true,
}: {
  title: string;
  color: MetricColor;
  icon?: ReactNode;
  description?: ReactNode;
  chips?: ReactNode;
  back?: boolean;
}) {
  return (
    <PageHeader
      title={title}
      back={back}
      glyph={icon ? { icon, color } : undefined}
      lead={description}
      chips={chips}
      action={<QuickAddButton />}
    />
  );
}

/** Label/value pairs of a record, "—" for unknown. */
export function FieldList({ fields, layout = "default" }: { fields: RecordField[]; layout?: "default" | "columns" }) {
  return (
    <dl className={layout === "columns" ? `${styles.fields} ${styles.fieldsColumns}` : styles.fields}>
      {fields.map((field) => (
        <div key={field.label} className={styles.field}>
          <dt>{field.label}</dt>
          <dd>{field.value === null || field.value === undefined || field.value === "" ? UNKNOWN : field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The shared Περιήγηση category template: one h1 → 1–3 pinned cards → optional
 * chart → list of records → each record opens a detail sheet with all its
 * fields and, where an action exists, the existing edit form.
 */
export function CategoryPage({
  title,
  color,
  icon,
  description,
  headerChips,
  pins,
  pinsLabel = "Pinned",
  chart,
  before,
  listLabel,
  groups,
  empty = { title: "No records" },
  error,
  after,
  footnote,
  sheetSize = "default",
  fieldLayout = "default",
}: CategoryPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editOpenId, setEditOpenId] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const flat = groups.flatMap((group) => group.records);
  const selected = selectedId ? (flat.find((record) => record.id === selectedId) ?? null) : null;
  const closeSheet = () => {
    setSelectedId(null);
    setEditing(false);
  };

  const fallbackFocus = () => {
    const index = flat.findIndex((record) => record.id === selectedId);
    return listRef.current?.querySelectorAll<HTMLElement>("li > button")[index] ?? null;
  };

  return (
    <div className={styles.page}>
      <CategoryHeader title={title} color={color} icon={icon} description={description} chips={headerChips} />
      {pins ? <PinGrid label={pinsLabel}>{pins}</PinGrid> : null}
      {error ? null : chart}
      {error ? null : before}
      {error ? (
        <ErrorState detail={error.detail} source={error.source} />
      ) : flat.length === 0 ? (
        <EmptyState title={empty.title} detail={empty.detail} />
      ) : (
        <div ref={listRef} style={{ display: "grid", gap: 14 }}>
          {groups
            .filter((group) => group.records.length > 0)
            .map((group) => (
              <ListGroup key={group.key} header={group.header} label={listLabel}>
                {group.records.map((record) => (
                  <ListRow
                    key={record.id}
                    title={record.title}
                    subtitle={record.subtitle}
                    icon={record.icon}
                    iconColor={record.iconColor ?? color}
                    amount={record.amount}
                    onClick={() => {
                      setEditing(false);
                      setSelectedId(record.id);
                    }}
                  />
                ))}
              </ListGroup>
            ))}
        </div>
      )}
      {after}
      {footnote ? <div className={styles.footer}>{footnote}</div> : null}

      <Sheet
        open={selected !== null}
        onClose={closeSheet}
        title={selected ? `${editing ? "Edit · " : ""}${selected.sheetTitle ?? selected.title}` : ""}
        description={editing ? undefined : selected?.sheetDescription}
        fallbackFocus={fallbackFocus}
        size={sheetSize}
      >
        {selected && editing && selected.edit ? (
          <div className={styles.editBody}>
            <button type="button" className={styles.backButton} onClick={() => setEditing(false)}>
              <span aria-hidden="true">‹</span> Details
            </button>
            <RecordForm key={`${selected.id}-${editOpenId}`} kind={selected.edit.kind} mode="edit" values={selected.edit.values} inlineReadBack />
          </div>
        ) : selected ? (
          <>
            {selected.chips ? <div className={styles.sheetChips}>{selected.chips}</div> : null}
            <FieldList fields={selected.fields} layout={fieldLayout} />
            {selected.extra}
            {selected.edit || selected.actions ? (
              <div className={styles.sheetActions}>
                {selected.actions}
                {selected.edit ? (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={() => {
                      setEditOpenId((n) => n + 1);
                      setEditing(true);
                    }}
                  >
                    <Pencil aria-hidden="true" size={16} /> Edit
                  </button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </div>
  );
}
