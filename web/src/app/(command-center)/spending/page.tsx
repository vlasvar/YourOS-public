import { requirePageOwner } from "@/lib/page-owner";
import { SpendingScreen } from "@/components/spending/spending-screen";
import { loadSpending } from "@/lib/spending";
import { parseSpendingParams } from "@/lib/spending-model";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Κινήσεις (plan §3.2). One Sheets read per request (the cached daily
 * register). `view` / `metric` / `day` only seed the client state; later
 * changes are mirrored with history.replaceState, without a server read.
 */
export default async function SpendingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageOwner();
  const [data, sp] = await Promise.all([loadSpending(), searchParams]);
  return <SpendingScreen data={data} initial={parseSpendingParams(sp, data.today)} />;
}
