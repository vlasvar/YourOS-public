import { requirePageOwner } from "@/lib/page-owner";
import { SummaryScreen } from "@/components/summary/summary-screen";
import { loadSummary } from "@/lib/summary";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OverviewPage() {
  await requirePageOwner();
  const data = await loadSummary();
  return <SummaryScreen data={data} />;
}
