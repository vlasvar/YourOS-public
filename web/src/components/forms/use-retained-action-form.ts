"use client";

import { useEffect, useRef, type FormEvent } from "react";

import type { ActionResult } from "@/app/actions/finance";

type RetainableControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isRetainableControl(element: Element): element is RetainableControl {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  );
}

function restoreSubmittedValues(form: HTMLFormElement, submitted: FormData) {
  for (const element of form.elements) {
    if (!isRetainableControl(element) || !element.name || element.name.startsWith("$")) {
      continue;
    }

    const values = submitted
      .getAll(element.name)
      .filter((value): value is string => typeof value === "string");

    if (element instanceof HTMLInputElement) {
      if (element.type === "checkbox" || element.type === "radio") {
        element.checked = values.includes(element.value);
        continue;
      }

      if (element.type === "file") continue;
    }

    element.value = values[0] ?? "";
  }
}

export function useRetainedActionForm(state: ActionResult | null) {
  const formRef = useRef<HTMLFormElement>(null);
  const submittedRef = useRef<FormData | null>(null);

  const retainOnSubmit = (event: FormEvent<HTMLFormElement>) => {
    submittedRef.current = new FormData(event.currentTarget);
  };

  useEffect(() => {
    if (!state || state.ok || !submittedRef.current || !formRef.current) return;
    restoreSubmittedValues(formRef.current, submittedRef.current);
  }, [state]);

  return { formRef, retainOnSubmit };
}
