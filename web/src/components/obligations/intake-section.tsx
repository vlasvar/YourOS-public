"use client";

import { Check, Inbox, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { approveBillCandidateAction, rejectBillCandidateAction, scanBillEmailAction } from "@/app/actions/bill-intake";
import { ErrorState, SectionHeader, StatusChip, formatAthensTime, formatEuro, formatShortDate } from "@/components/glass";
import type { BillCandidate } from "@/lib/bill-intake/types";
import type { CandidatesResult } from "@/lib/obligations";

import styles from "./obligations.module.css";

const EVIDENCE = {
  "Confirmed candidate": { status: "open", label: "Ready for approval" },
  "Needs review": { status: "estimate", label: "Needs review" },
  "Notice only": { status: "unknown", label: "Plain notice" },
} as const;

/** Approve needs a confirmed candidate with both amount and due date (as the old intake did). */
export const canApprove = (c: BillCandidate) => c.evidenceStatus === "Confirmed candidate" && c.amount !== null && Boolean(c.dueDate);

function Candidate({
  candidate,
  busy,
  onReview,
}: {
  candidate: BillCandidate;
  busy: boolean;
  onReview: (c: BillCandidate, op: "approve" | "reject") => void;
}) {
  const pending = candidate.scanStatus === "Pending review";
  const evidence = EVIDENCE[candidate.evidenceStatus] ?? EVIDENCE["Needs review"];
  return (
    <li className={styles.cand}>
      <div className={styles.candTop}>
        <span className={styles.candTitle}>{candidate.bill}</span>
        <span className={styles.candAmount}>{formatEuro(candidate.amount)}</span>
      </div>
      <span className={styles.candMeta}>
        {candidate.provider} · Due {formatShortDate(candidate.dueDate)} · Received {formatShortDate(candidate.receivedAt.slice(0, 10))}
      </span>
      <div className={styles.candChips}>
        <StatusChip status={evidence.status} label={evidence.label} />
        {candidate.scanStatus === "Approved" ? <StatusChip status="paid" label="Approved" /> : null}
        {candidate.scanStatus === "Rejected" ? <StatusChip status="stale" label="Rejected" /> : null}
      </div>
      {pending ? (
        <>
          {!canApprove(candidate) ? (
            <span className={styles.candMeta}>The amount and due date must be confirmed before approval.</span>
          ) : null}
          <div className={styles.actions}>
            <button
              type="button"
              className={`${styles.primary} ${styles.compact}`}
              disabled={!canApprove(candidate) || busy}
              aria-label={`Approve ${candidate.bill}`}
              onClick={() => onReview(candidate, "approve")}
            >
              <Check aria-hidden="true" size={18} style={{ marginRight: 6 }} /> Approve
            </button>
            <button
              type="button"
              className={`${styles.secondary} ${styles.compact}`}
              disabled={busy}
              aria-label={`Dismiss ${candidate.bill}`}
              onClick={() => onReview(candidate, "reject")}
            >
              <X aria-hidden="true" size={18} style={{ marginRight: 6 }} /> Dismiss
            </button>
          </div>
        </>
      ) : null}
    </li>
  );
}

/**
 * "From e-mail": bill candidates found in the mailbox, with Approve / Reject and
 * "Σάρωση τώρα" (the existing actions). The data carries no scan timestamp, so
 * none is invented: after a manual scan the time shown is this device's clock.
 */
/** The actions' English messages in Greek. */
const INTAKE_MESSAGES: Record<string, string> = {
  "Email bills could not be checked.": "No check was made of the e-mail bills.",
  "Choose a valid bill candidate.": "The bill proposal is not valid.",
  "The bill candidate could not be reviewed.": "The proposal was not recorded.",
};

export function IntakeSection({ candidates }: { candidates: CandidatesResult }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [statuses, setStatuses] = useState<Record<string, BillCandidate["scanStatus"]>>({});
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<{ at: Date; text: string } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const list = candidates.ok ? candidates.candidates.map((c) => ({ ...c, scanStatus: statuses[c.candidateId] ?? c.scanStatus })) : [];
  const waiting = list.filter((c) => c.scanStatus === "Pending review");
  const done = list.filter((c) => c.scanStatus !== "Pending review");

  const review = (candidate: BillCandidate, op: "approve" | "reject") => {
    setError(null);
    const form = new FormData();
    form.set("candidateId", candidate.candidateId);
    startTransition(async () => {
      const result = await (op === "approve" ? approveBillCandidateAction : rejectBillCandidateAction)(null, form);
      if (result.ok) {
        setStatuses((s) => ({ ...s, [candidate.candidateId]: op === "approve" ? "Approved" : "Rejected" }));
      } else {
        setError(INTAKE_MESSAGES[result.message] ?? result.message);
      }
    });
  };

  const scanNow = () => {
    setScanError(null);
    startTransition(async () => {
      const result = await scanBillEmailAction();
      if (result.ok) {
        const d = result.data;
        setScan({ at: new Date(), text: `Checked ${d.searched} messages · ${d.created} new · ${d.duplicates} already known.` });
      } else {
        setScanError(INTAKE_MESSAGES[result.message] ?? result.message);
      }
    });
  };

  // The loader keeps only candidates still worth a look; with none, no section at all.
  if (candidates.ok && list.length === 0) return null;

  return (
    <>
      <SectionHeader title="From e-mail" detail={candidates.ok ? `${waiting.length} pending` : undefined} id="intake" />
      <p className={styles.sectionNote}>Review first. Nothing is added to obligations without your approval.</p>
      <section className="glass glass-card" aria-label="Candidate bills from e-mail">
        <div className={styles.intakeHead}>
          <button type="button" className={`${styles.primary} ${styles.compact}`} onClick={scanNow} disabled={pending} aria-label="Scan now">
            <Inbox aria-hidden="true" size={18} style={{ marginRight: 8 }} />
            {pending ? "Scanning…" : "Scan now"}
          </button>
        </div>
        <p className={styles.small}>
          {scan
            ? `Last scan from here: ${formatAthensTime(scan.at)}. ${scan.text}`
            : "The time of the last scan isn't recorded in the sheet. The automatic scan runs once a day."}
        </p>
        {scanError ? (
          <p role="alert" className={styles.alert} style={{ marginTop: 10 }}>
            {scanError}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className={styles.alert} style={{ marginTop: 10 }}>
            {error}
          </p>
        ) : null}
      </section>
      {!candidates.ok ? (
        <ErrorState source="INBOX" onRetry={() => router.refresh()} />
      ) : (
        <>
          {waiting.length ? (
            <ul className="glass" style={{ listStyle: "none", margin: 0, padding: 0 }} aria-label="On hold approval">
              {waiting.map((c) => (
                <Candidate key={c.candidateId} candidate={c} busy={pending} onReview={review} />
              ))}
            </ul>
          ) : null}
          {done.length ? (
            <ul className="glass" style={{ listStyle: "none", margin: 0, padding: 0 }} aria-label="Already reviewed">
              {done.map((c) => (
                <Candidate key={c.candidateId} candidate={c} busy={pending} onReview={review} />
              ))}
            </ul>
          ) : null}
        </>
      )}
    </>
  );
}
