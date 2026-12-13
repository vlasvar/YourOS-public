export type Nullable<T> = T | null;

export type RecordIdentity = {
  recordId: string;
  rowNumber: number;
};

export type Account = RecordIdentity & {
  name: string;
  institution: Nullable<string>;
  type: string;
  status: string;
  reportedBalance: Nullable<number>;
  calculatedBalance?: Nullable<number>;
  balanceAsOf: Nullable<string>;
  includeInLiquidity: boolean;
  liquidityMissing: boolean;
  creditCardDebt: Nullable<number>;
  availableCredit: number;
  notes: Nullable<string>;
};

export type Transaction = RecordIdentity & {
  effectiveDate: string;
  name: string;
  type: "Expense" | "Income" | "Transfer" | string;
  status: string;
  amount: number;
  currency: string;
  account: string;
  destinationAccount: Nullable<string>;
  category: Nullable<string>;
  counterparty: Nullable<string>;
  notes: Nullable<string>;
};

export type Bill = RecordIdentity & {
  name: string;
  provider: Nullable<string>;
  dueDate: Nullable<string>;
  amount: Nullable<number>;
  currency: string;
  status: string;
  paymentType: Nullable<string>;
  frequency: Nullable<string>;
  priority: Nullable<string>;
  essentiality: Nullable<string>;
  evidenceStatus: Nullable<string>;
  paymentAccount: Nullable<string>;
  category: Nullable<string>;
  notes: Nullable<string>;
};

export type Obligation = RecordIdentity & {
  name: string;
  creditor: Nullable<string>;
  type: Nullable<string>;
  status: string;
  priority: Nullable<string>;
  currentBalance: Nullable<number>;
  knownPayment: Nullable<number>;
  nextDueDate: Nullable<string>;
  strategy: Nullable<string>;
  lastVerified: Nullable<string>;
  notes: Nullable<string>;
};

export type Investment = RecordIdentity & {
  name: string;
  status: string;
  currentValue: Nullable<number>;
  currency: string;
  lastVerified: Nullable<string>;
  notes: Nullable<string>;
};

export type Budget = RecordIdentity & {
  period: string;
  periodStart: string;
  category: string;
  parentGroup: Nullable<string>;
  plannedAmount: Nullable<number>;
  actual: number;
  projectedRemaining: Nullable<number>;
  state: Nullable<string>;
  essentiality: Nullable<string>;
  notes: Nullable<string>;
};

export type InsurancePolicy = RecordIdentity & {
  name: string;
  insurer: Nullable<string>;
  policyType: Nullable<string>;
  policyReference?: Nullable<string>;
  status: string;
  paymentStatus: Nullable<string>;
  evidenceStatus: Nullable<string>;
  insuredSubject: Nullable<string>;
  coverageStart: Nullable<string>;
  coverageEnd: Nullable<string>;
  renewalDate: Nullable<string>;
  nextPaymentDue: Nullable<string>;
  lastPaymentDate?: Nullable<string>;
  lastVerified?: Nullable<string>;
  paymentFrequency: Nullable<string>;
  lastPremiumPaid: Nullable<number>;
  coverageLimit: Nullable<number>;
  mainCoverage?: Nullable<string>;
  keyExclusions?: Nullable<string>;
  deductibles?: Nullable<string>;
  claimContact?: Nullable<string>;
  sourceFolder?: Nullable<string>;
  sourceEvidence?: Nullable<string>;
  notes: Nullable<string>;
};

export type PropertyLease = RecordIdentity & {
  property: string;
  propertyType: Nullable<string>;
  areaSqm: Nullable<number>;
  useStatus: Nullable<string>;
  leaseStatus: Nullable<string>;
  tenant: Nullable<string>;
  monthlyRent: Nullable<number>;
  leaseStart: Nullable<string>;
  leaseEnd: Nullable<string>;
  annualRent: Nullable<number>;
  incomeStatus: Nullable<string>;
  incomeBeneficiary: Nullable<string>;
  atak: Nullable<string>;
  evidence: Nullable<string>;
  actionRisk: Nullable<string>;
  notionSource: Nullable<string>;
};

export type FinancialGoal = RecordIdentity & {
  name: string;
  type: Nullable<string>;
  status: string;
  priority: Nullable<string>;
  targetAmount: Nullable<number>;
  targetDate: Nullable<string>;
  monthlyFunding: Nullable<number>;
  fundingLocation: Nullable<string>;
  fundingRule: Nullable<string>;
  activationGate: Nullable<string>;
  lastVerified: Nullable<string>;
  notes: Nullable<string>;
};

export type AnnualPlanPoint = {
  month: string;
  income: Nullable<number>;
  commitments: Nullable<number>;
  baseSurplus: Nullable<number>;
};

export type WorkbookCheck = {
  name: string;
  status: string;
  actual: Nullable<number>;
  expected: Nullable<number>;
  notes: Nullable<string>;
};

export type FinanceTables = {
  accounts: Account[];
  transactions: Transaction[];
  bills: Bill[];
  obligations: Obligation[];
  investments: Investment[];
  budgets: Budget[];
  insurancePolicies: InsurancePolicy[];
  propertyLeases?: PropertyLease[];
  goals: FinancialGoal[];
  annualPlan: AnnualPlanPoint[];
  checks: WorkbookCheck[];
};

export type CommandCenterKpis = {
  confirmedLiquidity: Nullable<number>;
  billsNext30Days: Nullable<number>;
  totalDebt: Nullable<number>;
  budgetRemaining: Nullable<number>;
  investments: Nullable<number>;
  safeDiscretionaryCapacity: Nullable<number>;
};

export type AttentionPriority = "Critical" | "High" | "Medium" | "Informational";

export type AttentionItem = {
  id: string;
  code:
    | "bill-overdue"
    | "bill-due-soon"
    | "balance-missing"
    | "balance-stale"
    | "insurance-renewal"
    | "insurance-missing"
    | "obligation-date-missing"
    | "goal-review"
    | "workbook-check";
  priority: AttentionPriority;
  title: string;
  detail: string;
  href: string;
  amount: Nullable<number>;
  dueDate: Nullable<string>;
  action?: {
    kind: "account" | "bill" | "obligation" | "insurance" | "goal";
    recordId: string;
  };
};

export type CommandCenterSnapshot = FinanceTables & {
  kpis: CommandCenterKpis;
  refreshedAt: string;
  sectionErrors: Partial<Record<keyof FinanceTables, string>>;
};
