import { requirePageOwner } from "@/lib/page-owner";
import { AccountsScreen } from "@/components/browse/accounts-screen";
import { loadDailyRegister } from "@/lib/active-register/daily-budget";
import { accountsModel } from "@/lib/browse-model";
import { loadCommandCenterSnapshot } from "@/lib/command-center-data";
import { athensToday } from "@/lib/insights/dates";
import { referenceWalletMonths } from "@/lib/reference-wallet-model";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AccountsPage() {
  await requirePageOwner();
  const today = athensToday(new Date());
  // Use raw rows for reference-wallet refunds and apply owner scope in the model.
  const [data, register] = await Promise.all([
    loadCommandCenterSnapshot().catch(() => null),
    loadDailyRegister().catch(() => null),
  ]);
  const failed = !data || Boolean(data.sectionErrors.accounts);
  return (
    <AccountsScreen
      model={failed ? null : accountsModel(data.accounts, today)}
      accountsError={failed ? "Accounts" : null}
      plan={data?.annualPlan ?? []}
      referenceWallet={register ? referenceWalletMonths(register.transactionRows, today) : null}
    />
  );
}
