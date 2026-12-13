import { requirePageOwner } from "@/lib/page-owner";
import { NutritionScreen } from "@/components/browse/nutrition-screen";
import { athensToday } from "@/lib/insights/dates";
import { listNutrition } from "@/lib/nutrition";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Read-only: the Nutrition tab is written outside the app. */
export default async function NutritionPage() {
  await requirePageOwner();
  const result = await listNutrition();
  const today = athensToday(new Date());
  return result.ok ? <NutritionScreen meals={result.meals} today={today} /> : <NutritionScreen meals={[]} today={today} error={result.tab} />;
}
