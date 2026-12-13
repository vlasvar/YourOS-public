import "server-only";
import { cache } from "react";

import { isCommandCenterDemo } from "@/lib/demo-mode";
import { demoFinanceTables } from "@/lib/finance/fixtures";
import { buildSnapshot } from "@/lib/finance/selectors";
import { ActiveRegisterRepository } from "@/lib/active-register/repository";
import { CommandCenterService } from "@/lib/sheets/service";

export const loadCommandCenterSnapshot = cache(async function loadCommandCenterSnapshot() {
  if (isCommandCenterDemo()) {
    return buildSnapshot(demoFinanceTables());
  }
  return new CommandCenterService(new ActiveRegisterRepository()).loadSnapshot();
});
