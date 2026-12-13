import { requirePageOwner } from "@/lib/page-owner";
import { PageHeader } from "@/components/glass";
import { BudgetScreen } from "@/components/budget/budget-screen";
import { loadBudget } from "@/lib/budget-register";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Budget: the Budget tab by cycle, with edits for plan, date, item and status (v3 §3 guard). */
export default async function BudgetPage() {
  await requirePageOwner();
  const data = await loadBudget();
  if (!data.ok) {
    return (
      <>
        <PageHeader title="Budget" lead="The data couldn't be read" />
        <p role="alert" className="glass" style={{ padding: 16 }}>The Budget tab could not be read. Nothing is shown until it can.</p>
      </>
    );
  }
  return <BudgetScreen lines={data.lines} currentCycle={data.currentCycle} demo={data.demo} />;
}
