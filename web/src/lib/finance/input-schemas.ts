import { profile } from "@/lib/profile";
import { z } from "zod";

// Preserve an explicit empty string so edit actions can clear optional Sheet
// cells. Omission remains undefined; record IDs use their own schema below.
const optionalText = z.string().trim().optional();
const optionalRecordId = z.string().trim().optional().transform((value) => value || undefined);
const positiveAmount = z.coerce.number().finite().positive();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

export const transactionInputSchema = z
  .object({
    recordId: optionalRecordId,
    effectiveDate: isoDate,
    name: z.string().trim().min(1, "Transaction name is required"),
    type: z.enum(["Expense", "Income", "Transfer", "Debt Payment", "Refund"]),
    status: z.enum(["Confirmed", "Pending", "Provisional"]),
    amount: positiveAmount,
    currency: z.string().trim().length(3).default(profile.currency),
    account: z.string().trim().min(1, "Account is required"),
    destinationAccount: optionalText,
    category: optionalText,
    counterparty: optionalText,
    essentiality: optionalText,
    notes: optionalText,
  })
  .superRefine((value, context) => {
    if (value.type === "Transfer") {
      if (!value.destinationAccount) {
        context.addIssue({ code: "custom", path: ["destinationAccount"], message: "Destination account is required" });
      } else if (value.destinationAccount.toLowerCase() === value.account.toLowerCase()) {
        context.addIssue({ code: "custom", path: ["destinationAccount"], message: "Destination must differ from source" });
      }
    }
  });

export const billInputSchema = z
  .object({
    recordId: optionalRecordId,
    name: z.string().trim().min(1, "Bill name is required"),
    provider: optionalText,
    dueDate: isoDate,
    amount: z.union([positiveAmount, z.literal("")]).optional(),
    currency: z.string().trim().length(3).default(profile.currency),
    status: z.enum(["Upcoming", "Overdue", "Payment Pending", "Paid", "Cancelled"]),
    paymentType: optionalText,
    frequency: optionalText,
    priority: optionalText,
    essentiality: optionalText,
    evidenceStatus: optionalText,
    paymentAccount: optionalText,
    category: optionalText,
    notes: optionalText,
    isRecurring: z.union([z.literal("true"), z.literal("false"), z.boolean()]).optional()
      .transform((value) => value === true || value === "true"),
  })
  .superRefine((value, context) => {
    if (value.isRecurring && !value.frequency) {
      context.addIssue({ code: "custom", path: ["frequency"], message: "Frequency is required for recurring payments" });
    }
  });

export const insuranceInputSchema = z.object({
  recordId: optionalRecordId,
  name: z.string().trim().min(1),
  insurer: optionalText,
  policyType: optionalText,
  policyReference: optionalText,
  status: z.string().trim().min(1),
  evidenceStatus: optionalText,
  insuredSubject: optionalText,
  coverageStart: z.union([isoDate, z.literal("")]).optional(),
  coverageEnd: z.union([isoDate, z.literal("")]).optional(),
  renewalDate: z.union([isoDate, z.literal("")]).optional(),
  nextPaymentDue: z.union([isoDate, z.literal("")]).optional(),
  paymentFrequency: optionalText,
  lastPremiumPaid: z.union([positiveAmount, z.literal("")]).optional(),
  notes: optionalText,
});

export const goalInputSchema = z.object({
  recordId: optionalRecordId,
  name: z.string().trim().min(1),
  type: optionalText,
  status: z.string().trim().min(1),
  priority: optionalText,
  targetAmount: z.union([positiveAmount, z.literal("")]).optional(),
  targetDate: z.union([isoDate, z.literal("")]).optional(),
  monthlyFunding: z.union([z.coerce.number().finite().nonnegative(), z.literal("")]).optional(),
  fundingLocation: optionalText,
  fundingRule: optionalText,
  activationGate: optionalText,
  notes: optionalText,
});

export const accountUpdateSchema = z.object({
  recordId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  status: z.string().trim().min(1),
  reportedBalance: z.union([z.coerce.number().finite(), z.literal("")]).optional(),
  balanceAsOf: z.union([isoDate, z.literal("")]).optional(),
  includeInLiquidity: z.union([z.literal("true"), z.literal("false"), z.boolean()]).optional()
    .transform((value) => value === true || value === "true"),
  notes: optionalText,
});

export const obligationUpdateSchema = z.object({
  recordId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  status: z.string().trim().min(1),
  priority: optionalText,
  currentBalance: z.union([z.coerce.number().finite().nonnegative(), z.literal("")]).optional(),
  knownPayment: z.union([positiveAmount, z.literal("")]).optional(),
  nextDueDate: z.union([isoDate, z.literal("")]).optional(),
  strategy: optionalText,
  lastVerified: z.union([isoDate, z.literal("")]).optional(),
  notes: optionalText,
});
