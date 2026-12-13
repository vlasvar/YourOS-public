import { profile } from "@/lib/profile";
import { SheetContractError, type SheetCell } from "@/lib/finance/normalizers";
import { appNow } from "@/lib/clock";
import { parseFinanceTable, type FinanceTableName } from "@/lib/finance/schema";
import { buildSnapshot } from "@/lib/finance/selectors";
import { parseAnnualPlan, parseWorkbookChecks } from "@/lib/finance/matrix-parsers";
import type {
  Account,
  Bill,
  Budget,
  CommandCenterSnapshot,
  FinancialGoal,
  InsurancePolicy,
  Investment,
  Obligation,
  PropertyLease,
  Transaction,
} from "@/lib/finance/types";
import type { SheetRecord, SheetsRepository, WritableTableName } from "@/lib/sheets/contracts";
import { filterWritableFields } from "@/lib/sheets/write-policy";

export class DuplicateRecordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DuplicateRecordError";
  }
}

export class VerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VerificationError";
  }
}

export type MarkBillPaidInput = {
  paymentAccount: string;
  effectiveDate: string;
  transactionName: string;
  amount: number;
};

function normalizedText(value: SheetCell): string {
  return String(value ?? "").trim().toLocaleLowerCase("en-US");
}

function comparableValue(value: SheetCell): string {
  if (typeof value === "number") return value.toFixed(8).replace(/0+$/, "").replace(/\.$/, "");
  if (typeof value === "boolean") return value ? "true" : "false";
  return normalizedText(value);
}

function sheetSerialAsIso(value: SheetCell): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const milliseconds = Math.round((value - 25569) * 86_400_000);
  return new Date(milliseconds).toISOString().slice(0, 10);
}

function comparableDateValue(value: SheetCell): string {
  return sheetSerialAsIso(value) ?? comparableValue(value);
}

function transactionKey(record: SheetRecord): string {
  return [
    comparableDateValue(record["Effective Date"]),
    comparableValue(record.Transaction),
    comparableValue(record.Type),
    comparableValue(record.Amount),
    comparableValue(record.Account),
  ].join("|");
}

function billKey(record: SheetRecord): string {
  return [
    comparableValue(record.Provider),
    comparableDateValue(record["Due Date"]),
    comparableValue(record.Amount),
    comparableValue(record.Bill),
  ].join("|");
}

function valuesMatch(left: SheetCell, right: SheetCell): boolean {
  const leftSerialDate = sheetSerialAsIso(left);
  const rightSerialDate = sheetSerialAsIso(right);
  if (leftSerialDate && typeof right === "string" && /^\d{4}-\d{2}-\d{2}$/.test(right)) {
    return leftSerialDate === right;
  }
  if (rightSerialDate && typeof left === "string" && /^\d{4}-\d{2}-\d{2}$/.test(left)) {
    return rightSerialDate === left;
  }
  return comparableValue(left) === comparableValue(right);
}

export class CommandCenterService {
  constructor(private readonly repository: SheetsRepository) {}

  private async typedTable<T>(table: FinanceTableName): Promise<T[]> {
    const records = await this.repository.readTable(table);
    if (records.length === 0) return [];
    const headers = Array.from(
      records.reduce((set, record) => {
        Object.keys(record).forEach((header) => {
          if (header !== "__rowNumber") set.add(header);
        });
        return set;
      }, new Set<string>()),
    );
    const rows = records.map((record) => headers.map((header) => record[header]));
    return parseFinanceTable(table, [headers, ...rows]) as T[];
  }

  async loadSnapshot(now = appNow()): Promise<CommandCenterSnapshot> {
    if (this.repository.loadActiveSnapshot) return this.repository.loadActiveSnapshot(now);
    const requests = {
      accounts: this.typedTable<Account>("Accounts"),
      transactions: this.typedTable<Transaction>("Transactions"),
      bills: this.typedTable<Bill>("Bills"),
      obligations: this.typedTable<Obligation>("Obligations"),
      investments: this.typedTable<Investment>("Investments"),
      budgets: this.typedTable<Budget>("Monthly Budget"),
      insurancePolicies: this.typedTable<InsurancePolicy>("Insurance Policies"),
      propertyLeases: this.typedTable<PropertyLease>("Properties & Leases"),
      goals: this.typedTable<FinancialGoal>("Financial Goals"),
      annualPlan: this.repository.readMatrix("Annual Plan").then(parseAnnualPlan),
      checks: this.repository.readMatrix("Checks").then(parseWorkbookChecks),
    };
    const keys = Object.keys(requests) as Array<keyof typeof requests>;
    const results = await Promise.allSettled(keys.map((key) => requests[key]));
    const sectionErrors: CommandCenterSnapshot["sectionErrors"] = {};
    const loaded = Object.fromEntries(keys.map((key, index) => {
      const result = results[index];
      if (result.status === "fulfilled") return [key, result.value];
      sectionErrors[key] = result.reason instanceof SheetContractError
        ? `${key}: ${result.reason.message}`
        : `The ${key} section could not be refreshed from the live Sheet.`;
      return [key, []];
    })) as unknown as Parameters<typeof buildSnapshot>[0];

    return buildSnapshot(loaded, now, sectionErrors);
  }

  private async createVerified(
    table: WritableTableName,
    rawFields: SheetRecord,
    duplicateKey?: (record: SheetRecord) => string,
  ): Promise<SheetRecord> {
    const fields = filterWritableFields(table, rawFields);
    if (duplicateKey) {
      const requestedKey = duplicateKey(fields);
      const duplicate = (await this.repository.readTable(table)).some(
        (record) => duplicateKey(record) === requestedKey,
      );
      if (duplicate) throw new DuplicateRecordError(`A matching ${table} record already exists`);
    }

    const appended = await this.repository.appendInputRow(table, fields);
    const recordId = String(appended["Record ID"] ?? "");
    if (!recordId) throw new VerificationError(`${table} append returned no Record ID`);
    return this.verify(table, recordId, fields);
  }

  private async verify(
    table: WritableTableName,
    recordId: string,
    expected: SheetRecord,
  ): Promise<SheetRecord> {
    const actual = await this.repository.findByRecordId(table, recordId);
    if (!actual) throw new VerificationError(`Could not re-read ${table} record ${recordId}`);
    const mismatch = Object.entries(expected).find(
      ([header, value]) => !valuesMatch(actual[header], value),
    );
    if (mismatch) {
      throw new VerificationError(`Post-write verification failed for ${table}.${mismatch[0]}`);
    }
    return actual;
  }

  createTransaction(fields: SheetRecord): Promise<SheetRecord> {
    return this.createVerified("Transactions", fields, transactionKey);
  }

  createBill(fields: SheetRecord): Promise<SheetRecord> {
    return this.createVerified("Bills", fields, billKey);
  }

  createInsurancePolicy(fields: SheetRecord): Promise<SheetRecord> {
    return this.createVerified("Insurance Policies", fields);
  }

  createGoal(fields: SheetRecord): Promise<SheetRecord> {
    return this.createVerified("Financial Goals", fields);
  }

  async updateRecord(
    table: WritableTableName,
    recordId: string,
    rawFields: SheetRecord,
  ): Promise<SheetRecord> {
    const before = await this.repository.findByRecordId(table, recordId);
    if (!before || before["Record ID"] !== recordId) {
      throw new VerificationError(`Stable Record ID check failed for ${table}`);
    }
    const fields = filterWritableFields(table, rawFields);
    await this.repository.updateInputFields(table, recordId, fields);
    return this.verify(table, recordId, fields);
  }

  async markBillPaid(recordId: string, input: MarkBillPaidInput): Promise<SheetRecord> {
    if (!input.paymentAccount.trim()) throw new Error("A payment account is required");
    if (!input.effectiveDate || !input.transactionName.trim() || !(input.amount > 0)) {
      throw new Error("Reported transaction details are required");
    }
    const bill = await this.repository.findByRecordId("Bills", recordId);
    if (!bill) throw new Error(`Bill ${recordId} was not found`);

    if (normalizedText(bill.Status) === "paid") return bill;

    const paymentType = normalizedText(bill["Payment Type"]);
    const debtPaymentTypes = new Set([
      "debt", "debt / obligation", "debt/obligation", "obligation",
      "loan", "bnpl", "installment", "tax",
    ]);
    const transactionType = debtPaymentTypes.has(paymentType)
      ? "Debt Payment"
      : "Expense";
    const transactionFields: SheetRecord = {
      "Effective Date": input.effectiveDate,
      Transaction: input.transactionName,
      Type: transactionType,
      Status: "Provisional",
      Amount: input.amount,
      Currency: bill.Currency ?? profile.currency,
      Account: input.paymentAccount,
      Category: bill.Category ?? null,
      Counterparty: bill.Provider ?? null,
      Source: "YourOS payment log",
      "Original Input": `YourOS bill payment:${recordId}`,
      Notes: `Reported payment for ${String(bill.Bill ?? "bill")}; awaiting bank reconciliation`,
    };
    const transactions = await this.repository.readTable("Transactions");
    const existingPayment = transactions.find(
      (record) => (
        normalizedText(record.Source) === "youros payment log"
        && comparableValue(record["Original Input"]) === comparableValue(transactionFields["Original Input"])
      ),
    );
    let transaction: SheetRecord;
    if (!existingPayment) {
      transaction = await this.createVerified("Transactions", transactionFields);
    } else if (normalizedText(existingPayment.Status) === "provisional") {
      const existingId = String(existingPayment["Record ID"] ?? "");
      if (!existingId) throw new VerificationError("Existing YourOS payment has no stable Record ID");
      transaction = transactionKey(existingPayment) === transactionKey(transactionFields)
        ? existingPayment
        : await this.updateRecord("Transactions", existingId, transactionFields);
    } else if (normalizedText(existingPayment.Status) === "confirmed") {
      transaction = existingPayment;
    } else {
      throw new VerificationError("Existing YourOS payment requires review before the bill can be updated");
    }

    const evidenceStatus = normalizedText(transaction.Status) === "confirmed"
      ? "Confirmed"
      : "Provisional";
    const reconciliationNote = evidenceStatus === "Confirmed"
      ? `Payment linked to a bank-confirmed YourOS transaction on ${input.effectiveDate}`
      : `Payment reported in YourOS on ${input.effectiveDate}; awaiting bank reconciliation`;
    return this.updateRecord("Bills", recordId, {
      Status: "Paid",
      "Evidence Status": evidenceStatus,
      "Payment Account": input.paymentAccount,
      "Related Transaction": transaction.Transaction ?? input.transactionName,
      Notes: `${String(bill.Notes ?? "").trim()}${bill.Notes ? "\n" : ""}${reconciliationNote}`,
    });
  }
}
