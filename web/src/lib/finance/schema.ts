import { profile } from "@/lib/profile";
import {
  asBoolean,
  asIsoDate,
  asNullableNumber,
  asNullableString,
  asNumber,
  asString,
  normalizeTable,
  SheetContractError,
  type NormalizedRow,
  type SheetCell,
} from "@/lib/finance/normalizers";
import type {
  Account,
  Bill,
  Budget,
  FinancialGoal,
  InsurancePolicy,
  Investment,
  Obligation,
  PropertyLease,
  Transaction,
} from "@/lib/finance/types";

export type FinanceTableName =
  | "Accounts"
  | "Transactions"
  | "Bills"
  | "Obligations"
  | "Investments"
  | "Monthly Budget"
  | "Insurance Policies"
  | "Properties & Leases"
  | "Financial Goals";

type ParsedFinanceTable =
  | Account[]
  | Transaction[]
  | Bill[]
  | Obligation[]
  | Investment[]
  | Budget[]
  | InsurancePolicy[]
  | PropertyLease[]
  | FinancialGoal[];

function identity(row: NormalizedRow): { recordId: string; rowNumber: number } {
  const recordId = asString(row["Record ID"]);
  if (!recordId) throw new SheetContractError(`Missing Record ID on row ${row.__rowNumber}`);
  return { recordId, rowNumber: row.__rowNumber };
}

function billIdentity(row: NormalizedRow): { recordId: string; rowNumber: number } {
  const recordId = asString(row["Record ID"]);
  return { recordId: recordId || `legacy-readonly-bill-${row.__rowNumber}`, rowNumber: row.__rowNumber };
}

function leaseIdentity(row: NormalizedRow): { recordId: string; rowNumber: number } {
  const atak = asString(row["ATΑΚ"]);
  return { recordId: atak ? `lease-${atak}` : `lease-row-${row.__rowNumber}`, rowNumber: row.__rowNumber };
}

function dataRows(matrix: SheetCell[][], requiredHeaders: string[]): NormalizedRow[] {
  const [rawHeaders = [], ...rows] = matrix;
  const headers = rawHeaders.map((value) => asString(value));
  const businessHeaders = requiredHeaders.filter((header) => header !== "Record ID");
  return normalizeTable(headers, rows, requiredHeaders).filter((row) =>
    businessHeaders.some((header) => row[header] !== null),
  );
}

function parseAccounts(matrix: SheetCell[][]): Account[] {
  return dataRows(matrix, ["Record ID", "Account", "Type", "Status"]).map((row) => ({
    ...identity(row),
    name: asString(row.Account),
    institution: asNullableString(row.Institution),
    type: asString(row.Type),
    status: asString(row.Status),
    reportedBalance: asNullableNumber(row["Reported Balance"]),
    calculatedBalance: asNullableNumber(row["Calculated Balance"]),
    balanceAsOf: asIsoDate(row["Balance As Of"]),
    includeInLiquidity: asBoolean(row["Include in Liquidity"]),
    liquidityMissing: asBoolean(row["Liquidity Missing"]),
    creditCardDebt: asNullableNumber(row["Credit Card Debt"]),
    availableCredit: asNumber(row["Available Credit"]),
    notes: asNullableString(row.Notes),
  }));
}

function parseTransactions(matrix: SheetCell[][]): Transaction[] {
  return dataRows(matrix, ["Record ID", "Effective Date", "Transaction", "Type", "Status", "Amount"]).map(
    (row) => ({
      ...identity(row),
      effectiveDate: asIsoDate(row["Effective Date"]) ?? "",
      name: asString(row.Transaction),
      type: asString(row.Type),
      status: asString(row.Status),
      amount: asNumber(row.Amount),
      currency: asString(row.Currency, profile.currency),
      account: asString(row.Account),
      destinationAccount: asNullableString(row["Destination Account"]),
      category: asNullableString(row.Category),
      counterparty: asNullableString(row.Counterparty),
      notes: asNullableString(row.Notes),
    }),
  );
}

function parseBills(matrix: SheetCell[][]): Bill[] {
  return dataRows(matrix, ["Record ID", "Bill", "Due Date", "Status"]).map((row) => ({
    ...billIdentity(row),
    name: asString(row.Bill),
    provider: asNullableString(row.Provider),
    dueDate: asIsoDate(row["Due Date"]),
    amount: asNullableNumber(row.Amount),
    currency: asString(row.Currency, profile.currency),
    status: asString(row.Status),
    paymentType: asNullableString(row["Payment Type"]),
    frequency: asNullableString(row.Frequency),
    priority: asNullableString(row.Priority),
    essentiality: asNullableString(row.Essentiality),
    evidenceStatus: asNullableString(row["Evidence Status"]),
    paymentAccount: asNullableString(row["Payment Account"]),
    category: asNullableString(row.Category),
    notes: asNullableString(row.Notes),
  }));
}

function parseObligations(matrix: SheetCell[][]): Obligation[] {
  return dataRows(matrix, ["Record ID", "Obligation", "Status"]).map((row) => ({
    ...identity(row),
    name: asString(row.Obligation),
    creditor: asNullableString(row.Creditor),
    type: asNullableString(row.Type),
    status: asString(row.Status),
    priority: asNullableString(row.Priority),
    currentBalance: asNullableNumber(row["Current Balance"]),
    knownPayment: asNullableNumber(row["Known Payment"]),
    nextDueDate: asIsoDate(row["Next Due Date"]),
    strategy: asNullableString(row.Strategy),
    lastVerified: asIsoDate(row["Last Verified"]),
    notes: asNullableString(row.Notes),
  }));
}

function parseInvestments(matrix: SheetCell[][]): Investment[] {
  return dataRows(matrix, ["Record ID", "Investment", "Record Type"]).map((row) => ({
    ...identity(row),
    name: asString(row.Investment),
    status: asString(row["Record Type"]),
    currentValue: asNullableNumber(row["Market Value EUR"]),
    currency: "EUR",
    lastVerified: asIsoDate(row["Snapshot Date"]),
    notes: asNullableString(row.Notes),
  }));
}

function parseBudgets(matrix: SheetCell[][]): Budget[] {
  return dataRows(matrix, ["Record ID", "Budget Period", "Period Start", "Category"]).map((row) => ({
    ...identity(row),
    period: asString(row["Budget Period"]),
    periodStart: asIsoDate(row["Period Start"]) ?? "",
    category: asString(row.Category),
    parentGroup: asNullableString(row["Parent Group"]),
    plannedAmount: asNullableNumber(row["Planned Amount"]),
    actual: asNumber(row.Actual),
    projectedRemaining: asNullableNumber(row["Projected Remaining"]),
    state: asNullableString(row.State),
    essentiality: asNullableString(row.Essentiality),
    notes: asNullableString(row.Notes),
  }));
}

function parsePolicies(matrix: SheetCell[][]): InsurancePolicy[] {
  return dataRows(matrix, ["Record ID", "Policy", "Status"]).map((row) => ({
    ...identity(row),
    name: asString(row.Policy),
    insurer: asNullableString(row.Insurer),
    policyType: asNullableString(row["Policy Type"]),
    policyReference: asNullableString(row["Policy Reference"]),
    status: asString(row.Status),
    paymentStatus: asNullableString(row["Payment Status"]),
    evidenceStatus: asNullableString(row["Evidence Status"]),
    insuredSubject: asNullableString(row["Insured Subject"]),
    coverageStart: asIsoDate(row["Coverage Start"]),
    coverageEnd: asIsoDate(row["Coverage End"]),
    renewalDate: asIsoDate(row["Renewal Date"]),
    nextPaymentDue: asIsoDate(row["Next Payment Due"]),
    lastPaymentDate: asIsoDate(row["Last Payment Date"]),
    lastVerified: asIsoDate(row["Last Verified"]),
    paymentFrequency: asNullableString(row["Payment Frequency"]),
    lastPremiumPaid: asNullableNumber(row["Last Premium Paid"]),
    coverageLimit: asNullableNumber(row["Coverage Limit"]),
    mainCoverage: asNullableString(row["Main Coverage"]),
    keyExclusions: asNullableString(row["Key Exclusions"]),
    deductibles: asNullableString(row.Deductibles),
    claimContact: asNullableString(row["Claim Contact"]),
    sourceFolder: asNullableString(row["Source Folder"]),
    sourceEvidence: asNullableString(row["Source Evidence"]),
    notes: asNullableString(row.Notes),
  }));
}

function parsePropertyLeases(matrix: SheetCell[][]): PropertyLease[] {
  return dataRows(matrix, ["Property", "Lease Status"]).map((row) => ({
    ...leaseIdentity(row),
    property: asString(row.Property),
    propertyType: asNullableString(row.Type),
    areaSqm: asNullableNumber(row["Area sqm"]),
    useStatus: asNullableString(row["Use Status"]),
    leaseStatus: asNullableString(row["Lease Status"]),
    tenant: asNullableString(row.Tenant),
    monthlyRent: asNullableNumber(row["Monthly Rent"]),
    leaseStart: asIsoDate(row["Lease Start"]),
    leaseEnd: asIsoDate(row["Lease End"]),
    annualRent: asNullableNumber(row["Annual Rent"]),
    incomeStatus: asNullableString(row["Income Status"]),
    incomeBeneficiary: asNullableString(row["Income Beneficiary"]),
    atak: asNullableString(row["ATΑΚ"]),
    evidence: asNullableString(row.Evidence),
    actionRisk: asNullableString(row["Action / Risk"]),
    notionSource: asNullableString(row["Notion Source"]),
  }));
}

function parseGoals(matrix: SheetCell[][]): FinancialGoal[] {
  return dataRows(matrix, ["Record ID", "Goal", "Status"]).map((row) => ({
    ...identity(row),
    name: asString(row.Goal),
    type: asNullableString(row.Type),
    status: asString(row.Status),
    priority: asNullableString(row.Priority),
    targetAmount: asNullableNumber(row["Target Amount"]),
    targetDate: asIsoDate(row["Target Date"]),
    monthlyFunding: asNullableNumber(row["Monthly Funding"]),
    fundingLocation: asNullableString(row["Funding Location"]),
    fundingRule: asNullableString(row["Funding Rule"]),
    activationGate: asNullableString(row["Activation Gate"]),
    lastVerified: asIsoDate(row["Last Verified"]),
    notes: asNullableString(row.Notes),
  }));
}

export function parseFinanceTable(name: FinanceTableName, matrix: SheetCell[][]): ParsedFinanceTable {
  switch (name) {
    case "Accounts":
      return parseAccounts(matrix);
    case "Transactions":
      return parseTransactions(matrix);
    case "Bills":
      return parseBills(matrix);
    case "Obligations":
      return parseObligations(matrix);
    case "Investments":
      return parseInvestments(matrix);
    case "Monthly Budget":
      return parseBudgets(matrix);
    case "Insurance Policies":
      return parsePolicies(matrix);
    case "Properties & Leases":
      return parsePropertyLeases(matrix);
    case "Financial Goals":
      return parseGoals(matrix);
  }
}
