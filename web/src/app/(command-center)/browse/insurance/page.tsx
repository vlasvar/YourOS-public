import { requirePageOwner } from "@/lib/page-owner";
import { InsuranceScreen } from "@/components/browse/insurance-screen";
import { insuranceModel } from "@/lib/browse-model";
import { loadCommandCenterSnapshot } from "@/lib/command-center-data";
import { athensToday } from "@/lib/insights/dates";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function InsurancePage() {
  await requirePageOwner();
  const data = await loadCommandCenterSnapshot().catch(() => null);
  const failed = !data || Boolean(data.sectionErrors.insurancePolicies);
  return <InsuranceScreen model={failed ? null : insuranceModel(data.insurancePolicies, athensToday(new Date()))} error={failed ? "Insurance" : null} />;
}
