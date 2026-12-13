import type { SheetRecord, WritableTableName } from "@/lib/sheets/contracts";

export class WritableFieldError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WritableFieldError";
  }
}

const writableHeaders: Record<WritableTableName, ReadonlySet<string>> = {
  Accounts: new Set([
    "Status",
    "Snapshot Balance",
    "Snapshot As Of",
    "Notes",
  ]),
  Transactions: new Set([
    "Effective Date",
    "Logged At",
    "Transaction",
    "Type",
    "Status",
    "Amount",
    "Currency",
    "Account",
    "Destination Account",
    "Category",
    "Budget Period",
    "Counterparty",
    "Essentiality",
    "Source",
    "Original Input",
    "Notes",
  ]),
  Bills: new Set([
    "Bill",
    "Provider",
    "Service Policy Key",
    "Due Date",
    "Amount",
    "Currency",
    "Status",
    "Payment Type",
    "Frequency",
    "Priority",
    "Essentiality",
    "Evidence Status",
    "Payment Account",
    "Category",
    "Budget Period",
    "Related Transaction",
    "Related Obligation",
    "Related Insurance Policy",
    "Source Evidence",
    "Notes",
  ]),
  Obligations: new Set([
    "Status",
    "Priority",
    "Current Balance",
    "Known Payment",
    "Next Due Date",
    "Strategy",
    "Last Verified",
    "Notes",
  ]),
  "Insurance Policies": new Set([
    "Policy",
    "Insurer",
    "Policy Type",
    "Policy Reference",
    "Status",
    "Payment Status",
    "Evidence Status",
    "Insured Subject",
    "Coverage Start",
    "Coverage End",
    "Renewal Date",
    "Next Payment Due",
    "Last Payment Date",
    "Last Verified",
    "Payment Frequency",
    "Last Premium Paid",
    "Coverage Limit",
    "Main Coverage",
    "Key Exclusions",
    "Deductibles",
    "Claim Contact",
    "Source Folder",
    "Source Evidence",
    "Notes",
    "Linked Bill",
  ]),
  "Financial Goals": new Set([
    "Goal",
    "Type",
    "Status",
    "Priority",
    "Target Amount",
    "Target Date",
    "Monthly Funding",
    "Monthly Budget Impact",
    "Frequency",
    "Funding Location",
    "Funding Rule",
    "Activation Gate",
    "Last Verified",
  ]),
  "Bill Intake": new Set([
    "Gmail Message ID",
    "Thread ID",
    "Received At",
    "Provider",
    "Bill",
    "Due Date",
    "Amount",
    "Currency",
    "Evidence Status",
    "Scan Status",
    "Source Evidence",
    "Notes",
    "Created At",
    "Updated At",
    "Reviewed At",
    "Linked Bill Record ID",
    "Fingerprint",
  ]),
};

export function filterWritableFields(table: string, fields: SheetRecord): SheetRecord {
  const allowed = writableHeaders[table as WritableTableName];
  if (!allowed) {
    throw new WritableFieldError(`Writes are not permitted for ${table}`);
  }

  const rejected = Object.keys(fields).filter((header) => !allowed.has(header));
  if (rejected.length > 0) {
    throw new WritableFieldError(
      `The following fields are not user-editable on ${table}: ${rejected.join(", ")}`,
    );
  }

  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  );
}

export function getWritableHeaders(table: WritableTableName): ReadonlySet<string> {
  return writableHeaders[table];
}
