import { requirePageOwner } from "@/lib/page-owner";
import { GoalsScreen } from "@/components/browse/goals-screen";
import { loadDailyRegister } from "@/lib/active-register/daily-budget";
import { goalRows } from "@/lib/browse-model";
import { loadCommandCenterSnapshot } from "@/lib/command-center-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Two reads, each cached per request: the snapshot (goals) and the daily register (Επίπεδο 2, as on the home screen). */
export default async function GoalsPage() {
  await requirePageOwner();
  const [snapshot, register] = await Promise.allSettled([loadCommandCenterSnapshot(), loadDailyRegister()]);
  const goalsFailed = snapshot.status === "rejected" || Boolean(snapshot.value?.sectionErrors.goals);
  return (
    <GoalsScreen
      goals={snapshot.status === "fulfilled" && !goalsFailed ? goalRows(snapshot.value.goals) : null}
      goalsError={goalsFailed ? "Financial Goals" : null}
      level2={register.status === "fulfilled" ? register.value.picture.level2 : null}
      level2Error={register.status === "rejected"}
    />
  );
}
