import { profile } from "@/lib/profile";
import type { CommandCenterSnapshot, FinanceTables } from "@/lib/finance/types";
import type { Budget } from "@/lib/finance/types";

const millisecondsPerDay = 86_400_000;

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function athensMonthKey(value: Date | string): string {
  const parts = new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "2-digit",
    timeZone: profile.timeZone,
  }).formatToParts(new Date(value));
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

function protectedLivingEnvelope(liquidity: number): number {
  return Math.max(100, Math.min(150, liquidity * 0.1));
}

function normalizedDebtName(value: string): string {
  return value.trim().toLocaleLowerCase("en-US").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function selectActiveBudgets(
  budgets: Budget[],
  refreshedAt: Date | string,
): Budget[] {
  const activeMonth = athensMonthKey(refreshedAt);
  return budgets.filter((budget) => budget.periodStart.startsWith(activeMonth));
}

export function buildSnapshot(tables: FinanceTables, now = new Date(), sectionErrors: CommandCenterSnapshot["sectionErrors"] = {}): CommandCenterSnapshot {
  const liquidityAccounts = tables.accounts.filter((account) => account.includeInLiquidity);
  const hasCompleteLiquidity = liquidityAccounts.length > 0
    && liquidityAccounts.every((account) => (
      !account.liquidityMissing
      && (account.calculatedBalance ?? account.reportedBalance) !== null
    ));
  const confirmedLiquidity = hasCompleteLiquidity
    ? liquidityAccounts.reduce(
      (total, account) => total + ((account.calculatedBalance ?? account.reportedBalance) as number),
      0,
    )
    : null;

  const nearTermBills = tables.bills.filter((bill) => {
    const countsAsOpen = ["Upcoming", "Overdue", "Payment Pending"].includes(bill.status);
    if (!countsAsOpen || !bill.dueDate) return false;
    return parseLocalDate(bill.dueDate).getTime() <= startOfLocalDay(now).getTime() + 30 * millisecondsPerDay;
  });
  const billsNext30Days = nearTermBills.every((bill) => bill.amount !== null)
    ? nearTermBills.reduce((total, bill) => total + (bill.amount as number), 0)
    : null;

  const settledStatuses = new Set(["paid", "cancelled", "closed"]);
  const activeObligations = tables.obligations.filter(
    (obligation) => !settledStatuses.has(obligation.status.toLowerCase()),
  );
  const activeCardAccounts = tables.accounts.filter(
    (account) => account.type.toLowerCase() === "credit card"
      && !settledStatuses.has(account.status.toLowerCase()),
  );
  const accountCardNames = new Set(activeCardAccounts.map((account) => normalizedDebtName(account.name)));
  const obligationBalances = activeObligations.filter(
    (obligation) => obligation.type?.toLowerCase() !== "credit card"
      || !accountCardNames.has(normalizedDebtName(obligation.name)),
  );
  const hasCompleteDebt = obligationBalances.every((item) => item.currentBalance !== null)
    && activeCardAccounts.every((account) => account.creditCardDebt !== null);
  const totalDebt = hasCompleteDebt
    ? obligationBalances.reduce((total, item) => total + (item.currentBalance as number), 0)
      + activeCardAccounts.reduce((total, account) => total + (account.creditCardDebt as number), 0)
    : null;

  const activeBudgetRows = selectActiveBudgets(tables.budgets, now);
  const budgetRemaining = activeBudgetRows.length > 0
    && activeBudgetRows.every((budget) => budget.projectedRemaining !== null)
    ? activeBudgetRows.reduce((total, budget) => total + (budget.projectedRemaining as number), 0)
    : null;

  const holdings = tables.investments.filter((investment) => investment.status === "Holding");
  const investments = holdings.every((investment) => investment.currentValue !== null)
    ? holdings.reduce((total, investment) => total + (investment.currentValue as number), 0)
    : null;

  const safeDiscretionaryCapacity = confirmedLiquidity !== null && billsNext30Days !== null
    ? Math.max(0, confirmedLiquidity - billsNext30Days - protectedLivingEnvelope(confirmedLiquidity))
    : null;

  return {
    ...tables,
    kpis: {
      confirmedLiquidity,
      billsNext30Days,
      totalDebt,
      budgetRemaining,
      investments,
      safeDiscretionaryCapacity,
    },
    refreshedAt: now.toISOString(),
    sectionErrors,
  };
}
