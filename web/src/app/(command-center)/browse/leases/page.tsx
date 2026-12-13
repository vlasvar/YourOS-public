import { requirePageOwner } from "@/lib/page-owner";
import { LeasesScreen } from "@/components/browse/leases-screen";
import { athensToday } from "@/lib/insights/dates";
import { listProperties } from "@/lib/properties";
import { propertiesModel } from "@/lib/properties-model";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** One Sheets values.get ('Properties'). Demo mode serves the fixture. */
export default async function LeasesPage() {
  await requirePageOwner();
  const result = await listProperties();
  return result.ok ? (
    <LeasesScreen model={propertiesModel(result.properties, athensToday(new Date()))} />
  ) : (
    <LeasesScreen model={null} error={result.tab} />
  );
}
