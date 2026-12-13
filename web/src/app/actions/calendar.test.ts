import { describe, expect, it } from "vitest";

import { runAddPayableAction } from "@/app/actions/calendar";

function form(sourceKind = "bill", recordId = "bill-1") {
  const data = new FormData();
  data.set("sourceKind", sourceKind);
  data.set("recordId", recordId);
  return data;
}

describe("Calendar Server Action", () => {
  it("checks the allowed session before creating an event", async () => {
    await expect(
      runAddPayableAction(form(), {
        requireSession: async () => { throw new Error("Unauthorized"); },
        addPayable: async () => ({ eventId: "should-not-run", htmlLink: null, reused: false }),
      }),
    ).resolves.toEqual({ ok: false, message: "Google Calendar could not verify this reminder." });
  });

  it("rejects unknown source kinds before invoking Calendar", async () => {
    let invoked = false;
    const result = await runAddPayableAction(form("transaction"), {
      requireSession: async () => undefined,
      addPayable: async () => {
        invoked = true;
        return { eventId: "event", htmlLink: null, reused: false };
      },
    });

    expect(result).toEqual({ ok: false, message: "Choose a valid payable item." });
    expect(invoked).toBe(false);
  });

  it("returns the verified Calendar link and duplicate status", async () => {
    const result = await runAddPayableAction(form(), {
      requireSession: async () => undefined,
      addPayable: async () => ({
        eventId: "event-1",
        htmlLink: "https://calendar.google.com/event?eid=1",
        reused: true,
      }),
    });

    expect(result).toEqual({
      ok: true,
      data: {
        eventId: "event-1",
        htmlLink: "https://calendar.google.com/event?eid=1",
        reused: true,
      },
    });
  });
});
