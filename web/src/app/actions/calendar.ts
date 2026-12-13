"use server";

import { google } from "googleapis";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAllowedSession } from "@/auth";
import {
  CalendarService,
  GoogleCalendarGateway,
  type CalendarActionResult,
  type PayableSourceKind,
} from "@/lib/integrations/calendar";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { createUserGoogleAuth } from "@/lib/integrations/google-oauth";
import { ActiveRegisterRepository } from "@/lib/active-register/repository";
import { CommandCenterService } from "@/lib/sheets/service";

export type AddPayableActionResult =
  | { ok: true; data: CalendarActionResult }
  | { ok: false; message: string };

const payableSchema = z.object({
  sourceKind: z.enum(["bill", "obligation", "insurance"]),
  recordId: z.string().trim().min(1),
});

type AddPayableDependencies = {
  requireSession: () => Promise<unknown>;
  addPayable: (
    sourceKind: PayableSourceKind,
    recordId: string,
  ) => Promise<CalendarActionResult>;
};

export async function runAddPayableAction(
  formData: FormData,
  dependencies: AddPayableDependencies,
): Promise<AddPayableActionResult> {
  const parsed = payableSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { ok: false, message: "Choose a valid payable item." };

  try {
    await dependencies.requireSession();
    const data = await dependencies.addPayable(parsed.data.sourceKind, parsed.data.recordId);
    return { ok: true, data };
  } catch {
    return { ok: false, message: "Google Calendar could not verify this reminder." };
  }
}

async function liveCalendarService(): Promise<CalendarService> {
  const auth = await createUserGoogleAuth();
  const calendar = google.calendar({ version: "v3", auth });
  const sheetService = new CommandCenterService(new ActiveRegisterRepository());
  return new CalendarService(
    new GoogleCalendarGateway(calendar),
    () => sheetService.loadSnapshot(),
  );
}

export async function addPayableToCalendarAction(
  _: AddPayableActionResult | null,
  formData: FormData,
): Promise<AddPayableActionResult> {
  if (isCommandCenterDemo()) {
    // Demo: pretend the reminder was created. Never builds a Calendar/Sheets client.
    const parsed = payableSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return { ok: false, message: "Choose a valid payable item." };
    return {
      ok: true,
      data: { eventId: `demo-event-${parsed.data.sourceKind}-${parsed.data.recordId}`, htmlLink: null, reused: false },
    };
  }
  const result = await runAddPayableAction(formData, {
    requireSession: requireAllowedSession,
    addPayable: async (sourceKind, recordId) => {
      const service = await liveCalendarService();
      return service.addPayable(sourceKind, recordId);
    },
  });
  if (result.ok) {
    ["/", "/bills", "/debt", "/insurance", "/obligations", "/browse/debt", "/browse/insurance"].forEach((path) => revalidatePath(path));
  }
  return result;
}
