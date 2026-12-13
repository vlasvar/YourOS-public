"use client";

import { CalendarPlus, ExternalLink } from "lucide-react";
import { useState, useTransition } from "react";

import { addPayableToCalendarAction } from "@/app/actions/calendar";

import styles from "./obligations.module.css";

/** The action's English messages in Greek. */
const CALENDAR_MESSAGES: Record<string, string> = {
  "Choose a valid payable item.": "The record is not valid for the calendar.",
  "Google Calendar could not verify this reminder.": "The Google Calendar did not confirm the reminder. Perhaps the account Google isn't connected.",
};

type State =
  | { kind: "idle" }
  | { kind: "added"; link: string | null; reused: boolean }
  | { kind: "error"; message: string };

/**
 * "Προσθήκη στο ημερολόγιο" through the existing `addPayableToCalendarAction`,
 * with the same states the previous calendar button had: idle,
 * adding, added (link to the event when Google returns one) and the action's
 * own error message in Greek (which is what a not-connected Google account produces).
 */
export function CalendarButton({
  recordId,
  name,
  sourceKind = "bill",
}: {
  recordId: string;
  name: string;
  /** What the record is (the action's `sourceKind`): a Schedule bill, an insurance policy or an obligation. */
  sourceKind?: "bill" | "insurance" | "obligation";
}) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<State>({ kind: "idle" });

  if (state.kind === "added") {
    return (
      <div role="status" className={styles.status}>
        {state.link ? (
          <a className={`${styles.secondary} ${styles.calLink}`} href={state.link} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" size={16} /> Open calendar
          </a>
        ) : (
          <span>{state.reused ? "It's already in the calendar." : "Added to the calendar."}</span>
        )}
      </div>
    );
  }

  const add = () => {
    const form = new FormData();
    form.set("sourceKind", sourceKind);
    form.set("recordId", recordId);
    startTransition(async () => {
      const result = await addPayableToCalendarAction(null, form);
      setState(
        result.ok
          ? { kind: "added", link: result.data.htmlLink ?? null, reused: result.data.reused }
          : { kind: "error", message: CALENDAR_MESSAGES[result.message] ?? result.message },
      );
    });
  };

  return (
    <>
      <button type="button" className={styles.secondary} onClick={add} disabled={pending} aria-label={`Add ${name} to the calendar`}>
        <CalendarPlus aria-hidden="true" size={18} style={{ marginRight: 8 }} />
        {pending ? "Add…" : "Add to the calendar"}
      </button>
      {state.kind === "error" ? (
        <p role="alert" className={styles.alert}>
          {state.message}
        </p>
      ) : null}
    </>
  );
}
