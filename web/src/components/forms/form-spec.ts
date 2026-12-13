import { currencySymbol } from "@/lib/locale";
import { profile } from "@/lib/profile";
/**
 * The six record forms (Quick Add and the edit sheets) described as data:
 * which fields each kind shows, with English labels, English client validation
 * that mirrors `lib/finance/input-schemas.ts`, English wording for the server
 * messages, and the read-back sentence built from the action's result.
 *
 * Field names and values are exactly the ones the existing Server Actions in
 * app/actions/finance.ts take: this file never changes what is written.
 */
import { formatEuro } from "@/components/glass/format";

export type FormKind = "transaction" | "bill" | "insurance" | "goal" | "account" | "obligation";
export type FormMode = "create" | "edit";
export type FormValues = Record<string, string | number | boolean | null | undefined>;

export type Choice = { value: string; label: string };

export type FieldSpec = {
  name: string;
  label: string;
  /** amount: the big field at the top; number: a plain numeric row. */
  type: "amount" | "number" | "text" | "date" | "select" | "textarea";
  required?: boolean;
  /** Numeric rule the schema applies (when the field is not empty). */
  rule?: "positive" | "nonnegative" | "finite";
  choices?: Choice[];
  /** `accounts` / `categories` suggestion list (datalist), or `accounts` options for a select. */
  list?: "accounts" | "categories";
  placeholder?: string;
  /** Default in create mode ("today" = the Athens calendar day). */
  initial?: string | "today";
  /** Only for these transaction types. */
  types?: string[];
};

export const KIND_TITLES: Record<FormKind, string> = {
  transaction: "Transaction",
  bill: "Bill",
  insurance: "Insurance",
  goal: "Goal",
  account: "Bank account",
  obligation: "Debt",
};

export const CREATE_TITLES: Record<FormKind, string> = {
  transaction: "New transaction",
  bill: "New bill",
  insurance: "New insurance",
  goal: "New goal",
  account: "Account balance",
  obligation: "Debt balance",
};

export const TRANSACTION_TYPES: Choice[] = [
  { value: "Expense", label: "Expense" },
  { value: "Income", label: "Income" },
  { value: "Transfer", label: "Transfer" },
  { value: "Debt Payment", label: "Debt payment" },
  { value: "Refund", label: "Refund" },
];

export const STATUS_CHOICES: Record<FormKind, Choice[]> = {
  transaction: [
    { value: "Confirmed", label: "Confirmed" },
    { value: "Pending", label: "Pending" },
    { value: "Provisional", label: "Provisional" },
  ],
  bill: [
    { value: "Upcoming", label: "Upcoming" },
    { value: "Overdue", label: "Overdue" },
    { value: "Payment Pending", label: "Payment pending" },
    { value: "Cancelled", label: "Cancelled" },
  ],
  insurance: [
    { value: "Active", label: "Active" },
    { value: "Paused", label: "Suspended" },
    { value: "Cancelled", label: "Cancelled" },
  ],
  goal: [
    { value: "Active", label: "Active" },
    { value: "Waiting", label: "On hold" },
    { value: "Paused", label: "Paused" },
    { value: "Completed", label: "Completed" },
    { value: "Cancelled", label: "Cancelled" },
  ],
  account: [
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" },
    { value: "Closed", label: "Closed" },
  ],
  obligation: [
    { value: "Active", label: "Active" },
    { value: "Closing", label: "Closing" },
  ],
};

const EVIDENCE: Choice[] = [
  { value: "Confirmed", label: "Confirmed" },
  { value: "Provisional", label: "Provisional" },
  { value: "Missing", label: "Missing" },
];

export const FREQUENCIES: Choice[] = [
  { value: "Monthly", label: "Monthly" },
  { value: "Quarterly", label: "Quarterly" },
  { value: "Semiannual", label: "Half-yearly" },
  { value: "Annual", label: "Yearly" },
];

const notes: FieldSpec = { name: "notes", label: "Notes", type: "textarea" };

/** Quick Add (create) fields, in the order shown. Status / currency hidden values live in CREATE_HIDDEN. */
export const CREATE_FIELDS: Partial<Record<FormKind, FieldSpec[]>> = {
  transaction: [
    { name: "amount", label: `Amount (${currencySymbol})`, type: "amount", required: true, rule: "positive" },
    { name: "type", label: "Type", type: "select", required: true, choices: TRANSACTION_TYPES, initial: "Expense" },
    { name: "name", label: "Description", type: "text", required: true, placeholder: "e.g. Supermarket" },
    { name: "effectiveDate", label: "Date", type: "date", required: true, initial: "today" },
    { name: "account", label: "Account", type: "select", required: true, list: "accounts" },
    { name: "destinationAccount", label: "To account", type: "select", required: true, list: "accounts", types: ["Transfer"] },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.transaction },
    { name: "category", label: "Category", type: "text", list: "categories" },
    { name: "counterparty", label: "Counterparty", type: "text" },
    notes,
  ],
  bill: [
    { name: "amount", label: `Amount (${currencySymbol})`, type: "amount", rule: "positive", placeholder: "Unknown" },
    { name: "name", label: "Description", type: "text", required: true, placeholder: "e.g. Electricity" },
    { name: "provider", label: "Provider", type: "text" },
    { name: "dueDate", label: "Due", type: "date", required: true, initial: "today" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.bill.slice(0, 3), initial: "Upcoming" },
    { name: "paymentAccount", label: "Payment account", type: "select", list: "accounts" },
    { name: "category", label: "Category", type: "text", list: "categories" },
    notes,
  ],
  insurance: [
    { name: "lastPremiumPaid", label: `Last premium (${currencySymbol})`, type: "amount", rule: "positive", placeholder: "Unknown" },
    { name: "name", label: "Policy", type: "text", required: true },
    { name: "insurer", label: "Insurer", type: "text" },
    { name: "policyType", label: "Type", type: "text" },
    { name: "insuredSubject", label: "Insured item", type: "text" },
    { name: "renewalDate", label: "Renewal", type: "date" },
    { name: "coverageEnd", label: "Coverage end", type: "date" },
    notes,
  ],
  goal: [
    { name: "targetAmount", label: `Target amount (${currencySymbol})`, type: "amount", rule: "positive", placeholder: "Unknown" },
    { name: "name", label: "Goal", type: "text", required: true },
    { name: "type", label: "Type", type: "text" },
    { name: "targetDate", label: "Target date", type: "date" },
    { name: "monthlyFunding", label: `Monthly funding (${currencySymbol})`, type: "number", rule: "nonnegative" },
    { name: "activationGate", label: "Activation condition", type: "text" },
    notes,
  ],
};

/** Fixed values Quick Add always sends (as the old Quick Add did). */
export const CREATE_HIDDEN: Partial<Record<FormKind, Record<string, string>>> = {
  transaction: { currency: profile.currency },
  bill: { currency: profile.currency },
  insurance: { status: "Active" },
  goal: { status: "Active" },
};

/**
 * Edit fields: the same fields the old EditRecord let the owner change; every
 * other value of the record travels unchanged as a hidden input.
 */
export const EDIT_FIELDS: Record<FormKind, FieldSpec[]> = {
  transaction: [
    { name: "amount", label: `Amount (${currencySymbol})`, type: "amount", required: true, rule: "positive" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.transaction },
    { name: "account", label: "Account", type: "text", required: true, list: "accounts" },
    { name: "category", label: "Category", type: "text", list: "categories" },
  ],
  bill: [
    { name: "amount", label: `Amount (${currencySymbol})`, type: "amount", rule: "positive", placeholder: "Unknown" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.bill },
    { name: "dueDate", label: "Due", type: "date", required: true },
    { name: "paymentAccount", label: "Payment account", type: "text", list: "accounts" },
    { name: "category", label: "Category", type: "text", list: "categories" },
    { name: "evidenceStatus", label: "Evidence status", type: "select", choices: EVIDENCE },
  ],
  insurance: [
    { name: "lastPremiumPaid", label: `Last premium (${currencySymbol})`, type: "amount", rule: "positive", placeholder: "Unknown" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.insurance },
    { name: "insurer", label: "Insurer", type: "text" },
    { name: "renewalDate", label: "Renewal", type: "date" },
    { name: "evidenceStatus", label: "Evidence status", type: "select", choices: EVIDENCE },
  ],
  goal: [
    { name: "targetAmount", label: `Target amount (${currencySymbol})`, type: "amount", rule: "positive", placeholder: "Unknown" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.goal },
    { name: "monthlyFunding", label: `Monthly funding (${currencySymbol})`, type: "number", rule: "nonnegative" },
  ],
  account: [
    { name: "reportedBalance", label: `Confirmed balance (${currencySymbol})`, type: "amount", rule: "finite", placeholder: "Unknown" },
    { name: "balanceAsOf", label: "Balance as of", type: "date" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.account },
  ],
  obligation: [
    { name: "currentBalance", label: `Current balance (${currencySymbol})`, type: "amount", rule: "nonnegative", placeholder: "Unknown" },
    { name: "knownPayment", label: `Known instalment (${currencySymbol})`, type: "number", rule: "positive" },
    { name: "nextDueDate", label: "Next due date", type: "date" },
    { name: "status", label: "Status", type: "select", required: true, choices: STATUS_CHOICES.obligation },
  ],
};

/** A value the owner declared paid is final: the edit form never offers to change it. */
export function isPaidStatus(value: unknown): boolean {
  return typeof value === "string" && value.trim().toLowerCase() === "paid";
}

export function fieldsFor(kind: FormKind, mode: FormMode): FieldSpec[] {
  if (mode === "edit") return EDIT_FIELDS[kind];
  return CREATE_FIELDS[kind] ?? EDIT_FIELDS[kind];
}

/* ------------------------------------------------------------- validation */

export type FieldErrors = Record<string, string>;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const REQUIRED_MESSAGES: Record<string, string> = {
  amount: "Enter the amount.",
  name: "Fill in the description.",
  effectiveDate: "Enter a date.",
  dueDate: "Enter a due date.",
  account: "Choose an account.",
  destinationAccount: "Choose a destination account.",
  status: "Choose a status.",
  type: "Choose a type.",
  frequency: "Choose how often it repeats.",
  recordId: "Choose a record.",
};

/**
 * English mirror of the schema checks, run before the action. The server still
 * validates; this only catches what would come back as an English zod message.
 */
export function validate(fields: FieldSpec[], values: Record<string, string>): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of fields) {
    if (field.types && !field.types.includes(values.type ?? "")) continue;
    const raw = (values[field.name] ?? "").trim();
    if (!raw) {
      if (field.required) errors[field.name] = REQUIRED_MESSAGES[field.name] ?? `Fill in: ${field.label}.`;
      continue;
    }
    if (field.type === "date" && (!ISO.test(raw) || Number.isNaN(Date.parse(raw)))) {
      errors[field.name] = "The date is not valid.";
    }
    if (field.type === "amount" || field.type === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n)) errors[field.name] = "Enter a number, e.g. 12.50.";
      else if (field.rule === "positive" && n <= 0) errors[field.name] = "The amount must be greater than 0.";
      else if (field.rule === "nonnegative" && n < 0) errors[field.name] = "The amount can't be negative.";
    }
  }
  if (values.type === "Transfer" && values.destinationAccount && values.account
    && values.destinationAccount.trim().toLowerCase() === values.account.trim().toLowerCase()) {
    errors.destinationAccount = "The destination account must be a different one.";
  }
  if (values.isRecurring === "true" && !values.frequency?.trim()) errors.frequency = REQUIRED_MESSAGES.frequency;
  return errors;
}

/* -------------------------------------------------------- server messages */

const SERVER_MESSAGES: Record<string, string> = {
  "Check the highlighted fields.": "Check the marked fields.",
  "The live Sheet could not verify this change. Nothing is being reported as saved.":
    "The sheet did not confirm the change. Nothing is recorded as saved.",
  "Use the confirmed payment flow to mark a bill paid.": "To pay, use “Paid” under Obligations.",
};

/** Known English action messages in Greek; anything else (a verification detail) is shown as the server wrote it. */
export function greekServerMessage(message: string): string {
  if (SERVER_MESSAGES[message]) return SERVER_MESSAGES[message];
  if (/^A matching .+ record already exists$/.test(message)) return "An identical record already exists in the sheet. A second one was not added.";
  if (/verification failed|Could not re-read|returned no Record ID|Record ID check failed/.test(message)) {
    return `The sheet did not confirm the change (${message}). Nothing is recorded as saved.`;
  }
  return message;
}

/** Field errors from the action's zod schema, in Greek. */
export function greekFieldErrors(fieldErrors: Record<string, string[] | undefined> | undefined, fields: FieldSpec[]): FieldErrors {
  const out: FieldErrors = {};
  for (const [name, list] of Object.entries(fieldErrors ?? {})) {
    if (!list?.length) continue;
    const field = fields.find((f) => f.name === name);
    out[name] = field?.type === "date" ? "The date is not valid." : field?.type === "amount" || field?.type === "number" ? "The amount is not valid." : REQUIRED_MESSAGES[name] ?? "The value is not valid.";
  }
  return out;
}

export const FIELD_NAMES: Record<string, string> = {
  amount: "Amount",
  name: "Description",
  effectiveDate: "Date",
  type: "Type",
  status: "Status",
  account: "Account",
  destinationAccount: "Destination account",
  currency: "Currency",
  dueDate: "Due",
  frequency: "Frequency",
  recordId: "Record",
};

/* --------------------------------------------------------------- read-back */

type Data = Record<string, unknown>;

const text = (v: unknown) => (v == null || v === "" ? null : String(v));
const euro = (v: unknown) => (typeof v === "number" ? formatEuro(v) : text(v) && Number.isFinite(Number(v)) ? formatEuro(Number(v)) : null);
const day = (v: unknown) => {
  const s = text(v);
  return s && ISO.test(s.slice(0, 10)) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s;
};

/** The sheet row the action read back, when the record carries it. */
export function readBackRow(data: Data): number | null {
  const row = Number(data.__rowNumber ?? data["Source Row ID"]);
  return Number.isInteger(row) && row > 0 ? row : null;
}

/** `Αποθηκεύτηκε · “Καφές” 3,50 ${currencySymbol} · γραμμή 573 επιβεβαιώθηκε` — built only from the action's read-back record. */
export function readBackSentence(kind: FormKind, data: Data): string {
  const parts: (string | null)[] = [];
  const quote = (v: unknown) => (text(v) ? `“${text(v)}”` : null);
  if (kind === "transaction") parts.push(quote(data.Transaction), euro(data.Amount));
  if (kind === "bill") parts.push(quote(data.Bill), euro(data.Amount), data["Due Date"] ? `· due ${day(data["Due Date"])}` : null);
  if (kind === "insurance") parts.push(quote(data.Policy), euro(data["Last Premium Paid"]));
  if (kind === "goal") parts.push(quote(data.Goal), euro(data["Target Amount"]));
  if (kind === "account") {
    parts.push(quote(data.Account ?? data.Name), euro(data["Reported Balance"]), data["Balance As Of"] ? `· at ${day(data["Balance As Of"])}` : null);
  }
  if (kind === "obligation") parts.push(quote(data.Obligation ?? data.Name), euro(data["Current Balance"]));
  const row = readBackRow(data);
  const what = parts.filter(Boolean).join(" ");
  return ["Saved", what || null, row ? `row ${row} confirmed` : "confirmed in the sheet"].filter(Boolean).join(" · ");
}

/** Label/value pairs of the read-back record, for the inline confirmation in edit sheets. */
export function readBackPairs(kind: FormKind, data: Data): [string, string][] {
  const status = (v: unknown) => STATUS_CHOICES[kind].find((c) => c.value === v)?.label ?? text(v) ?? "—";
  const rows: Record<FormKind, [string, string | null][]> = {
    transaction: [["Transaction", text(data.Transaction)], ["Amount", euro(data.Amount)], ["Status", status(data.Status)], ["Account", text(data.Account)], ["Category", text(data.Category)]],
    bill: [["Bill", text(data.Bill)], ["Amount", euro(data.Amount)], ["Due", day(data["Due Date"])], ["Status", status(data.Status)]],
    insurance: [["Policy", text(data.Policy)], ["Premium", euro(data["Last Premium Paid"])], ["Renewal", day(data["Renewal Date"])], ["Status", status(data.Status)]],
    goal: [["Goal", text(data.Goal)], ["Target amount", euro(data["Target Amount"])], ["Monthly", euro(data["Monthly Funding"])], ["Status", status(data.Status)]],
    account: [["Account", text(data.Account ?? data.Name)], ["Balance", euro(data["Reported Balance"])], ["As of", day(data["Balance As Of"])], ["Status", status(data.Status)]],
    obligation: [["Debt", text(data.Obligation ?? data.Name)], ["Balance", euro(data["Current Balance"])], ["Instalment", euro(data["Known Payment"])], ["Next due date", day(data["Next Due Date"])]],
  };
  const row = readBackRow(data);
  return [...rows[kind].map(([k, v]) => [k, v ?? "—"] as [string, string]), ...(row ? [["Sheet row", String(row)] as [string, string]] : [])];
}
