import { requirePageOwner } from "@/lib/page-owner";
import { PageHeader } from "@/components/glass";
import { QuickAddButton } from "@/components/quick-add/quick-add";
import { ObligationsError } from "@/components/obligations/obligations-error";
import { ObligationsScreen } from "@/components/obligations/obligations-screen";
import { loadObligations } from "@/lib/obligations";
import { parseTab } from "@/lib/obligations-model";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ObligationsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  await requirePageOwner();
  const [{ tab }, data] = await Promise.all([searchParams, loadObligations()]);
  if (!data.ok) {
    return (
      <>
        <PageHeader title="Obligations" lead="The data couldn't be read" action={<QuickAddButton />} />
        <ObligationsError sources={data.sources} />
      </>
    );
  }
  return <ObligationsScreen data={data} initialTab={parseTab(tab)} />;
}
