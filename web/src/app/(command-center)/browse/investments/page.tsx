import { requirePageOwner } from "@/lib/page-owner";
import { InvestmentsScreen } from "@/components/browse/investments-screen";
import { athensToday } from "@/lib/insights/dates";
import { listPortfolio } from "@/lib/investments";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function InvestmentsPage() {
  await requirePageOwner();
  const result = await listPortfolio();
  const today = athensToday(new Date());
  return result.ok ? (
    <InvestmentsScreen positions={result.positions} log={result.log} today={today} />
  ) : (
    <InvestmentsScreen positions={[]} log={[]} today={today} error={result.tab} />
  );
}
