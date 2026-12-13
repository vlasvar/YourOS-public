import { requirePageOwner } from "@/lib/page-owner";
import { DebtScreen } from "@/components/browse/debt-screen";
import { listDebts } from "@/lib/active-register/repository";
import { debtModel } from "@/lib/browse-model";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DebtPage() {
  await requirePageOwner();
  const debts = await listDebts().catch(() => null);
  return <DebtScreen model={debts ? debtModel(debts) : null} error={debts ? null : "Obligations"} />;
}
