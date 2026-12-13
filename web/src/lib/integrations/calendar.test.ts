import { describe, expect, it } from "vitest";

import {
  CalendarService,
  type CalendarEventRecord,
  type PayableCalendarGateway,
} from "@/lib/integrations/calendar";
import { emptyFinanceTables } from "@/lib/finance/fixtures";
import { buildSnapshot } from "@/lib/finance/selectors";

class FakeCalendar implements PayableCalendarGateway {
  events: CalendarEventRecord[] = [];
  inserted = 0;
  corruptReadBack = false;

  async find(sourceKind: string, recordId: string) {
    return this.events.find(
      (event) =>
        event.privateProperties.yourosSourceKind === sourceKind &&
        event.privateProperties.yourosRecordId === recordId,
    ) ?? null;
  }

  async insert(input: Omit<CalendarEventRecord, "id" | "htmlLink">) {
    this.inserted += 1;
    const event = {
      ...input,
      id: `event-${this.inserted}`,
      htmlLink: `https://calendar.google.com/event?eid=${this.inserted}`,
    };
    this.events.push(event);
    return event;
  }

  async get(eventId: string) {
    const event = this.events.find((item) => item.id === eventId) ?? null;
    return event && this.corruptReadBack ? { ...event, date: "2026-01-01" } : event;
  }
}

function payableSnapshot() {
  const tables = emptyFinanceTables();
  tables.bills = [{
    recordId: "bill-1", rowNumber: 2, name: "Electricity", provider: "Example Power",
    dueDate: "2026-08-20", amount: 80, currency: "EUR", status: "Upcoming",
    paymentType: "Utility", frequency: "Monthly", priority: "High",
    essentiality: "Essential", evidenceStatus: "Confirmed",
    paymentAccount: "Checking Account", category: "Utilities", notes: null,
  }];
  tables.obligations = [{
    recordId: "obligation-1", rowNumber: 2, name: "Tax arrangement", creditor: "Tax Authority",
    type: "Tax", status: "Active", priority: "High", currentBalance: 1000,
    knownPayment: 288.38, nextDueDate: "2026-08-31", strategy: null,
    lastVerified: "2026-08-01", notes: null,
  }];
  tables.insurancePolicies = [{
    recordId: "policy-1", rowNumber: 2, name: "Vehicle insurance", insurer: "Example Insurer",
    policyType: "Vehicle", status: "Active", paymentStatus: "Upcoming",
    evidenceStatus: "Confirmed", insuredSubject: "Car", coverageStart: "2026-08-01",
    coverageEnd: "2027-07-31", renewalDate: "2027-07-31",
    nextPaymentDue: "2026-08-23", paymentFrequency: "Annual", lastPremiumPaid: 235.21,
    coverageLimit: null, notes: null,
  }];
  return buildSnapshot(tables, new Date("2026-08-14T06:00:00Z"));
}

describe("CalendarService", () => {
  it("creates and verifies one all-day Calendar event from a live Bill", async () => {
    const calendar = new FakeCalendar();
    const service = new CalendarService(calendar, async () => payableSnapshot());

    const result = await service.addPayable("bill", "bill-1");

    expect(result).toEqual({
      eventId: "event-1",
      htmlLink: "https://calendar.google.com/event?eid=1",
      reused: false,
    });
    expect(calendar.events[0]).toMatchObject({
      summary: "Pay Electricity — 80,00\u00a0€",
      date: "2026-08-20",
      endDate: "2026-08-21",
      privateProperties: { yourosSourceKind: "bill", yourosRecordId: "bill-1" },
      reminderMinutes: [10080, 1440, 540],
    });
  });

  it("reuses the verified private-property match on a second request", async () => {
    const calendar = new FakeCalendar();
    const service = new CalendarService(calendar, async () => payableSnapshot());

    await service.addPayable("obligation", "obligation-1");
    const second = await service.addPayable("obligation", "obligation-1");

    expect(second.reused).toBe(true);
    expect(calendar.inserted).toBe(1);
  });

  it("supports active insurance payments and rejects non-payable records", async () => {
    const calendar = new FakeCalendar();
    const snapshot = payableSnapshot();
    const service = new CalendarService(calendar, async () => snapshot);

    await expect(service.addPayable("insurance", "policy-1")).resolves.toMatchObject({
      reused: false,
    });
    snapshot.bills[0].status = "Paid";
    await expect(service.addPayable("bill", "bill-1")).rejects.toThrow(
      "This bill is not payable",
    );
  });

  it("fails when Calendar read-back does not match the requested due date", async () => {
    const calendar = new FakeCalendar();
    calendar.corruptReadBack = true;
    const service = new CalendarService(calendar, async () => payableSnapshot());

    await expect(service.addPayable("bill", "bill-1")).rejects.toThrow(
      "Calendar event verification failed",
    );
  });
});
