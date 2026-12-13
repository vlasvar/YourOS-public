import type {
  AttentionItem,
  AttentionPriority,
  CommandCenterSnapshot,
} from "@/lib/finance/types";

const priorityRank: Record<AttentionPriority, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Informational: 3,
};

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

function dayDifference(value: string, now: Date): number {
  const localNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parseDate(value).getTime() - localNow.getTime()) / 86_400_000);
}

export function buildAttention(
  snapshot: CommandCenterSnapshot,
  now = new Date(),
): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const bill of snapshot.bills) {
    if (!bill.dueDate || !["Upcoming", "Overdue", "Payment Pending"].includes(bill.status)) {
      continue;
    }
    const days = dayDifference(bill.dueDate, now);
    if (days < 0 || bill.status === "Overdue" || bill.status === "Payment Pending") {
      items.push({
        id: `bill-overdue:${bill.recordId}`,
        code: "bill-overdue",
        priority: "Critical",
        title: bill.name,
        detail: `Payment status needs confirmation; due ${bill.dueDate}.`,
        href: `/bills#${bill.recordId}`,
        amount: bill.amount,
        dueDate: bill.dueDate,
        action: { kind: "bill", recordId: bill.recordId },
      });
    } else if (days <= 7) {
      items.push({
        id: `bill-due-soon:${bill.recordId}`,
        code: "bill-due-soon",
        priority: "High",
        title: bill.name,
        detail: `Due in ${days} day${days === 1 ? "" : "s"}.`,
        href: `/bills#${bill.recordId}`,
        amount: bill.amount,
        dueDate: bill.dueDate,
        action: { kind: "bill", recordId: bill.recordId },
      });
    }
  }

  for (const account of snapshot.accounts) {
    if (!account.includeInLiquidity) continue;
    if (account.liquidityMissing || account.reportedBalance === null) {
      items.push({
        id: `balance-missing:${account.recordId}`,
        code: "balance-missing",
        priority: "High",
        title: `${account.name} balance is missing`,
        detail: "Update the confirmed account balance before using liquidity figures.",
        href: "/finance",
        amount: null,
        dueDate: null,
        action: { kind: "account", recordId: account.recordId },
      });
    } else if (account.balanceAsOf && dayDifference(account.balanceAsOf, now) < -7) {
      items.push({
        id: `balance-stale:${account.recordId}`,
        code: "balance-stale",
        priority: "High",
        title: `${account.name} balance is stale`,
        detail: `Last confirmed ${account.balanceAsOf}.`,
        href: "/finance",
        amount: account.reportedBalance,
        dueDate: account.balanceAsOf,
        action: { kind: "account", recordId: account.recordId },
      });
    }
  }

  for (const policy of snapshot.insurancePolicies) {
    if (policy.status !== "Active") continue;
    const renewalDate = policy.renewalDate ?? policy.coverageEnd;
    if (renewalDate) {
      const days = dayDifference(renewalDate, now);
      if (days >= 0 && days <= 30) {
        items.push({
          id: `insurance-renewal:${policy.recordId}`,
          code: "insurance-renewal",
          priority: "High",
          title: `${policy.name} renewal`,
          detail: `Renewal is due in ${days} day${days === 1 ? "" : "s"}.`,
          href: `/insurance#${policy.recordId}`,
          amount: policy.lastPremiumPaid,
          dueDate: renewalDate,
          action: { kind: "insurance", recordId: policy.recordId },
        });
      }
    }
    if (!policy.insurer || policy.lastPremiumPaid === null || policy.evidenceStatus === "Missing") {
      items.push({
        id: `insurance-missing:${policy.recordId}`,
        code: "insurance-missing",
        priority: "Medium",
        title: `${policy.name} needs details`,
        detail: "Insurer, premium, or policy evidence is missing.",
        href: `/insurance#${policy.recordId}`,
        amount: null,
        dueDate: renewalDate,
        action: { kind: "insurance", recordId: policy.recordId },
      });
    }
  }

  for (const obligation of snapshot.obligations) {
    if (obligation.status === "Active" && !obligation.nextDueDate) {
      items.push({
        id: `obligation-date-missing:${obligation.recordId}`,
        code: "obligation-date-missing",
        priority: "Medium",
        title: `${obligation.name} needs a due date`,
        detail: "The active obligation has no confirmed next due date.",
        href: `/debt#${obligation.recordId}`,
        amount: obligation.currentBalance,
        dueDate: null,
        action: { kind: "obligation", recordId: obligation.recordId },
      });
    }
  }

  for (const goal of snapshot.goals) {
    if (["Waiting", "Active"].includes(goal.status) && (goal.activationGate || goal.monthlyFunding === null)) {
      items.push({
        id: `goal-review:${goal.recordId}`,
        code: "goal-review",
        priority: "Informational",
        title: `${goal.name} needs review`,
        detail: goal.activationGate ?? "Monthly funding is still missing.",
        href: `/plans#${goal.recordId}`,
        amount: goal.targetAmount,
        dueDate: goal.targetDate,
        action: { kind: "goal", recordId: goal.recordId },
      });
    }
  }

  for (const check of snapshot.checks) {
    items.push({
      id: `workbook-check:${check.name}`,
      code: "workbook-check",
      priority: check.status === "ERROR" ? "Critical" : "High",
      title: check.name,
      detail: check.notes ?? `Workbook check status: ${check.status}.`,
      href: "/finance",
      amount: null,
      dueDate: null,
    });
  }

  return items.toSorted((left, right) => {
    const priorityDifference = priorityRank[left.priority] - priorityRank[right.priority];
    if (priorityDifference !== 0) return priorityDifference;
    return (left.dueDate ?? "9999-12-31").localeCompare(right.dueDate ?? "9999-12-31");
  });
}
