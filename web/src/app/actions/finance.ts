"use server";

import { revalidatePath } from "next/cache";
import { z, type ZodType } from "zod";

import { requireAllowedSession } from "@/auth";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { createPaymentLock } from "@/lib/integrations/payment-lock";
import {
  billInputSchema,
  accountUpdateSchema,
  goalInputSchema,
  insuranceInputSchema,
  obligationUpdateSchema,
  transactionInputSchema,
} from "@/lib/finance/input-schemas";
import { demoRepositorySeed } from "@/lib/finance/fixtures";
import { FakeSheetsRepository } from "@/lib/sheets/fake-repository";
import { ActiveRegisterRepository } from "@/lib/active-register/repository";
import { CommandCenterService } from "@/lib/sheets/service";
import type { SheetRecord, WritableTableName } from "@/lib/sheets/contracts";

export type ActionResult<T = SheetRecord> =
  | { ok: true; data: T }
  | { ok: false; fieldErrors?: Record<string, string[]>; message: string };

const demoRepository = new FakeSheetsRepository(demoRepositorySeed());

async function authorizedService() {
  const demo = isCommandCenterDemo();
  if (!demo) await requireAllowedSession();
  return new CommandCenterService(
    demo ? demoRepository : new ActiveRegisterRepository(),
  );
}

function formObject(formData: FormData): Record<string, FormDataEntryValue> {
  return Object.fromEntries(formData.entries());
}

async function runAction<T extends { recordId?: string }>(
  formData: FormData,
  schema: ZodType<T>,
  table: WritableTableName,
  mapper: (input: T) => SheetRecord,
  create: (service: CommandCenterService, fields: SheetRecord) => Promise<SheetRecord>,
  paths: string[],
): Promise<ActionResult> {
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) {
    return { ok: false, message: "Check the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]> };
  }
  try {
    const service = await authorizedService();
    const fields = mapper(parsed.data);
    const data = parsed.data.recordId
      ? await service.updateRecord(table, parsed.data.recordId, fields)
      : await create(service, fields);
    paths.forEach((path) => revalidatePath(path));
    return { ok: true, data };
  } catch (error) {
    const message = error instanceof Error && ["DuplicateRecordError", "VerificationError"].includes(error.name)
      ? error.message
      : "The live Sheet could not verify this change. Nothing is being reported as saved.";
    return { ok: false, message };
  }
}

export async function getQuickAddOptions(): Promise<{ accounts: string[]; categories: string[] }> {
  const snapshot = await (await authorizedService()).loadSnapshot();
  return {
    accounts: [...new Set(snapshot.accounts
      .filter((account) => account.status.toLowerCase() === "active")
      .map((account) => account.name)
      .filter(Boolean))].sort(),
    categories: [...new Set([
      ...snapshot.transactions.map((item) => item.category),
      ...snapshot.budgets.map((item) => item.category),
    ].filter((value): value is string => Boolean(value)))].sort(),
  };
}

export async function saveTransaction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return runAction(formData, transactionInputSchema, "Transactions", (input) => ({
    "Effective Date": input.effectiveDate, Transaction: input.name, Type: input.type, Status: input.status,
    Amount: input.amount, Currency: input.currency, Account: input.account,
    "Destination Account": input.destinationAccount, Category: input.category,
    Counterparty: input.counterparty, Essentiality: input.essentiality,
    Source: "Command Center", "Original Input": "Structured Command Center form", Notes: input.notes,
  }), (service, fields) => service.createTransaction(fields), ["/", "/finance", "/spending", "/browse", "/browse/accounts", "/browse/2027", "/browse/attention"]);
}

export async function saveBill(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  if (formData.get("status") === "Paid") {
    return { ok: false, message: "Use the confirmed payment flow to mark a bill paid." };
  }
  return runAction(formData, billInputSchema, "Bills", (input) => ({
    Bill: input.name, Provider: input.provider, "Due Date": input.dueDate, Amount: input.amount,
    Currency: input.currency, Status: input.status, "Payment Type": input.paymentType,
    Frequency: input.frequency, Priority: input.priority, Essentiality: input.essentiality,
    "Evidence Status": input.evidenceStatus, "Payment Account": input.paymentAccount,
    Category: input.category, Notes: input.notes,
  }), (service, fields) => service.createBill(fields), ["/", "/bills", "/obligations", "/browse", "/browse/2027", "/browse/attention"]);
}

const paidBillSchema = z.object({
  recordId: z.string().min(1),
  paymentAccount: z.string().trim().min(1),
  effectiveDate: z.iso.date(),
  transactionName: z.string().trim().min(1),
  amount: z.coerce.number().positive(),
});

export async function markBillPaid(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = paidBillSchema.safeParse(formObject(formData));
  if (!parsed.success) return { ok: false, message: "Enter the payment account, date and reported amount." };
  try {
    const service = await authorizedService();
    const writePayment = () => service.markBillPaid(parsed.data.recordId, parsed.data);
    const data = isCommandCenterDemo()
      ? await writePayment()
      : await createPaymentLock().withBillLock(parsed.data.recordId, writePayment);
    ["/", "/finance", "/bills", "/obligations", "/spending", "/browse", "/browse/accounts", "/browse/attention"].forEach((path) => revalidatePath(path));
    return { ok: true, data };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The payment could not be verified." };
  }
}

export async function saveInsurance(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return runAction(formData, insuranceInputSchema, "Insurance Policies", (input) => ({
    Policy: input.name, Insurer: input.insurer, "Policy Type": input.policyType,
    "Policy Reference": input.policyReference, Status: input.status,
    "Evidence Status": input.evidenceStatus, "Insured Subject": input.insuredSubject,
    "Coverage Start": input.coverageStart, "Coverage End": input.coverageEnd,
    "Renewal Date": input.renewalDate, "Next Payment Due": input.nextPaymentDue,
    "Payment Frequency": input.paymentFrequency, "Last Premium Paid": input.lastPremiumPaid,
    Notes: input.notes,
  }), (service, fields) => service.createInsurancePolicy(fields), ["/", "/insurance", "/browse", "/browse/insurance", "/browse/2027", "/browse/attention"]);
}

export async function saveGoal(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return runAction(formData, goalInputSchema, "Financial Goals", (input) => ({
    Goal: input.name, Type: input.type, Status: input.status, Priority: input.priority,
    "Target Amount": input.targetAmount, "Target Date": input.targetDate,
    "Monthly Funding": input.monthlyFunding, "Funding Location": input.fundingLocation,
    "Funding Rule": input.fundingRule, "Activation Gate": input.activationGate,
  }), (service, fields) => service.createGoal(fields), ["/", "/plans", "/browse", "/browse/goals", "/browse/attention"]);
}

export async function saveAccount(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return runAction(formData, accountUpdateSchema, "Accounts", (input) => ({
    Status: input.status,
    // The form declares a snapshot (Accounts D + E). K "today" and the liquidity flag are the Sheet's.
    // An empty field is left alone, never written as an empty cell.
    "Snapshot Balance": input.reportedBalance === "" ? undefined : input.reportedBalance,
    "Snapshot As Of": input.balanceAsOf === "" ? undefined : input.balanceAsOf,
    Notes: input.notes,
  }), async () => { throw new Error("Accounts can only be updated"); }, ["/", "/finance", "/spending", "/browse", "/browse/accounts", "/browse/goals", "/browse/attention"]);
}

export async function saveObligation(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return runAction(formData, obligationUpdateSchema, "Obligations", (input) => ({
    Status: input.status,
    Priority: input.priority,
    "Current Balance": input.currentBalance,
    "Known Payment": input.knownPayment,
    "Next Due Date": input.nextDueDate,
    Strategy: input.strategy,
    "Last Verified": input.lastVerified,
    Notes: input.notes,
  }), async () => { throw new Error("Obligations can only be updated"); }, ["/", "/debt", "/obligations", "/browse", "/browse/debt", "/browse/goals", "/browse/attention"]);
}
