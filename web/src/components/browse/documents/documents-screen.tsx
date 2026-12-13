"use client";

import { ArrowUpRight, FileText, FolderLock } from "lucide-react";
import { useState, useTransition } from "react";

import {
  CalendarIcon,
  DocIcon,
  EmptyState,
  ErrorState,
  PageHeader,
  ListGroup,
  ListRow,
  PinGrid,
  PinnedCard,
  SectionHeader,
  StatusChip,
  Toast,
  formatLongDate,
  formatNumber,
  type ChipStatus,
} from "@/components/glass";
import { recheckStatementsAction } from "@/app/actions/statements";
import { QuickAddButton } from "@/components/quick-add/quick-add";
import { routeHref } from "@/components/shell/nav-config";
import { DOT_LABELS, dotsSummary, formatReceived, type DocumentsData, type DotState } from "@/lib/documents";
import { dm, dmy } from "@/lib/insights/dates";

import styles from "./documents.module.css";

type OkData = Extract<DocumentsData, { status: "ok" }>;

const CHIP: Record<OkData["freshness"]["state"], ChipStatus> = { ok: "paid", expected: "estimate", late: "overdue" };
const LEGEND: DotState[] = ["received", "missing", "pending", "unknown"];

/** "Έλεγχος τώρα": the same Server Action and cooldown handling as the home screen's Statement pin. */
function useRecheck() {
  const [pending, startTransition] = useTransition();
  const [cooling, setCooling] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const recheck = () => {
    setCooling(true);
    window.setTimeout(() => setCooling(false), 4000);
    startTransition(async () => {
      const result = await recheckStatementsAction();
      // The action revalidates this page too, so its listing re-reads itself.
      setToast({ text: result.message, ok: result.ok });
    });
  };
  return { pending, cooling, toast, setToast, recheck };
}

function RecheckButton({ check }: { check: ReturnType<typeof useRecheck> }) {
  return (
    <button type="button" className={styles.recheck} onClick={check.recheck} disabled={check.pending || check.cooling}>
      {check.pending ? "Checking…" : "Check now"}
    </button>
  );
}

function Dot({ state }: { state: DotState }) {
  return <span className={styles.dot} data-state={state} aria-hidden="true" />;
}

function DotsCard({ data }: { data: OkData }) {
  return (
    <section className="glass glass-card" aria-labelledby="dots-title">
      <h2 id="dots-title" className={styles.cardTitle}>
        Working days · last 30
      </h2>
      <p className={styles.small}>{dotsSummary(data)}</p>
      <ol className={styles.dots} aria-label="Statement per working day">
        {data.dots.map((d) => (
          <li key={d.date} title={`${dm(d.date)} · ${DOT_LABELS[d.state]}`} data-today={d.date === data.today ? "" : undefined}>
            <Dot state={d.state} />
            <span className="sr-only-glass">
              {formatLongDate(d.date)}: {DOT_LABELS[d.state]}
            </span>
          </li>
        ))}
      </ol>
      <div className={styles.dotAxis} aria-hidden="true">
        <span>{data.dots[0] ? dm(data.dots[0].date) : ""}</span>
        <span>{data.dots.at(-1) ? dm(data.dots.at(-1)!.date) : ""}</span>
      </div>
      <ul className={styles.legend} aria-label="Legend">
        {LEGEND.filter((s) => s !== "unknown" || data.counts.unknown > 0).map((s) => (
          <li key={s}>
            <Dot state={s} />
            {DOT_LABELS[s].charAt(0).toUpperCase() + DOT_LABELS[s].slice(1)}
          </li>
        ))}
      </ul>
      <p className={styles.small}>
        The statement of a day arrives on the next working day (Friday&apos;s on Monday). Holidays are not taken into account.
        {data.truncated ? " The list shows only the most recent files; older days are “not on the list”, not “missing”." : ""}
      </p>
    </section>
  );
}

function OkBody({ data, check }: { data: OkData; check: ReturnType<typeof useRecheck> }) {
  const f = data.freshness;
  return (
    <>
      <PinGrid label="Pinned">
        <PinnedCard
          id="pin-latest"
          label="Latest statement"
          color="doc"
          icon={<DocIcon />}
          when="Statements"
          value={data.latest ? dm(data.latest) : null}
          note={
            <>
              <span className={styles.evidence}>
                <StatusChip status={CHIP[f.state]} label={f.pill} />
              </span>
              <br />
              {f.long}
            </>
          }
        >
          <RecheckButton check={check} />
        </PinnedCard>
        <PinnedCard
          id="pin-days"
          label="Days without statement"
          color={data.daysWithout ? "health" : "doc"}
          icon={<CalendarIcon />}
          when={`expected from ${dm(f.expected)}`}
          value={data.daysWithout == null ? null : formatNumber(data.daysWithout)}
          unit={data.daysWithout == null ? undefined : data.daysWithout === 1 ? "working day" : "working days"}
          note={
            data.daysWithout == null
              ? "None statement dated in the folder"
              : data.daysWithout === 0
                ? "The folder is up to date"
                : `after the statement of ${dmy(data.latest)}`
          }
        />
      </PinGrid>

      <DotsCard data={data} />

      <SectionHeader title="Files in the folder" detail={`${data.files.length} most recent`} />
      {data.files.length ? (
        <ListGroup header="Statements · newest first">
          {data.files.map((file) => (
            <ListRow
              key={file.id}
              icon={<DocIcon />}
              iconColor="doc"
              title={<span className={styles.fileName}>{file.name}</span>}
              subtitle={`${file.date ? `Statement ${dmy(file.date)}` : "No date in the name"} · received ${formatReceived(file.received)}`}
            />
          ))}
        </ListGroup>
      ) : (
        <EmptyState title="The folder is empty" detail="There is no file in the folder statements." icon={<DocIcon />} />
      )}
      <p className={styles.sectionNote}>File details only (name, dates). The statements are neither opened nor read by the app.</p>
    </>
  );
}

/** /browse/documents — statement freshness and the statements folder listing (plan §3.4). */
export function DocumentsScreen({ data, driveFolderUrl }: { data: DocumentsData; driveFolderUrl: string }) {
  const check = useRecheck();
  return (
    <>
      <PageHeader
        title="Documents & statements"
        back={{ href: routeHref("/browse"), label: "Browse" }}
        glyph={{ icon: <FileText strokeWidth={2.2} />, color: "doc" }}
        lead={`Today ${dmy(data.today)} · Optional statements`}
        action={<QuickAddButton />}
      />
      <SectionHeader detail="File details from Drive" onGlow />

      {data.status === "ok" ? <OkBody data={data} check={check} /> : null}

      {data.status === "no-access" ? (
        <EmptyState
          icon={<FolderLock />}
          title="There is no access to the folder"
          detail={
            <>
              The folder “Statements” has not been shared with the app&apos;s service account. Once it is shared with
              view access, the statements will appear here. Nothing else is needed.
              <br />
              <RecheckButton check={check} />
            </>
          }
        />
      ) : null}

      {data.status === "error" ? (
        <ErrorState title="The folder could not be read" detail="Reading the folder statements in Drive failed. Try again in a moment." onRetry={check.recheck} retryLabel="Check now" />
      ) : null}

      <footer className={styles.footer}>
        <a className={styles.driveLink} href={driveFolderUrl} target="_blank" rel="noopener noreferrer">
          Open documents folder
          <ArrowUpRight aria-hidden="true" />
        </a>
      </footer>
      {/* Outside the cards: a backdrop-filter ancestor would trap the fixed toast. */}
      <Toast message={check.toast?.text ?? null} tone={check.toast?.ok === false ? "info" : "ok"} onDismiss={() => check.setToast(null)} />
    </>
  );
}
