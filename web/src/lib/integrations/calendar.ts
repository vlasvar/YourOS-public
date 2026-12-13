import "server-only";

import type { calendar_v3 } from "googleapis";

import type { CommandCenterSnapshot } from "@/lib/finance/types";
import { formatCurrency } from "@/lib/format";

export type PayableSourceKind = "bill" | "obligation" | "insurance";

export type CalendarEventRecord = {
  id: string;
  htmlLink: string | null;
  summary: string;
  description: string | null;
  date: string;
  endDate: string;
  privateProperties: Record<string, string>;
  reminderMinutes: number[];
};

export type PayableCalendarGateway = {
  find(sourceKind: string, recordId: string): Promise<CalendarEventRecord | null>;
  insert(input: Omit<CalendarEventRecord, "id" | "htmlLink">): Promise<CalendarEventRecord>;
  get(eventId: string): Promise<CalendarEventRecord | null>;
};

export type CalendarActionResult = {
  eventId: string;
  htmlLink: string | null;
  reused: boolean;
};

type Payable = {
  name: string;
  date: string;
  amount: number | null;
  currency: string;
  counterparty: string | null;
  href: string;
};

const ACTIVE_BILL_STATUSES = new Set(["upcoming", "overdue", "payment pending"]);
const CLOSED_OBLIGATION_STATUSES = new Set(["paid", "cancelled", "closed"]);
const REMINDER_MINUTES = [10080, 1440, 540];

function nextDate(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}

function resolvePayable(
  snapshot: CommandCenterSnapshot,
  sourceKind: PayableSourceKind,
  recordId: string,
): Payable {
  if (sourceKind === "bill") {
    const bill = snapshot.bills.find((item) => item.recordId === recordId);
    if (!bill || !bill.dueDate || !ACTIVE_BILL_STATUSES.has(bill.status.toLowerCase())) {
      throw new Error("This bill is not payable");
    }
    return {
      name: bill.name,
      date: bill.dueDate,
      amount: bill.amount,
      currency: bill.currency,
      counterparty: bill.provider,
      href: `/bills#${encodeURIComponent(bill.recordId)}`,
    };
  }

  if (sourceKind === "obligation") {
    const obligation = snapshot.obligations.find((item) => item.recordId === recordId);
    if (
      !obligation ||
      !obligation.nextDueDate ||
      CLOSED_OBLIGATION_STATUSES.has(obligation.status.toLowerCase())
    ) {
      throw new Error("This obligation is not payable");
    }
    return {
      name: obligation.name,
      date: obligation.nextDueDate,
      amount: obligation.knownPayment,
      currency: "EUR",
      counterparty: obligation.creditor,
      href: `/debt#${encodeURIComponent(obligation.recordId)}`,
    };
  }

  const policy = snapshot.insurancePolicies.find((item) => item.recordId === recordId);
  if (!policy || !policy.nextPaymentDue || policy.status.toLowerCase() !== "active") {
    throw new Error("This insurance payment is not payable");
  }
  return {
    name: policy.name,
    date: policy.nextPaymentDue,
    amount: policy.lastPremiumPaid,
    currency: "EUR",
    counterparty: policy.insurer,
    href: `/insurance#${encodeURIComponent(policy.recordId)}`,
  };
}

function verifiedEvent(
  event: CalendarEventRecord | null,
  sourceKind: PayableSourceKind,
  recordId: string,
  date: string,
): event is CalendarEventRecord {
  return Boolean(
    event?.id &&
      event.date === date &&
      event.privateProperties.yourosSourceKind === sourceKind &&
      event.privateProperties.yourosRecordId === recordId,
  );
}

export class CalendarService {
  constructor(
    private readonly calendar: PayableCalendarGateway,
    private readonly loadSnapshot: () => Promise<CommandCenterSnapshot>,
  ) {}

  async addPayable(
    sourceKind: PayableSourceKind,
    recordId: string,
  ): Promise<CalendarActionResult> {
    const snapshot = await this.loadSnapshot();
    const payable = resolvePayable(snapshot, sourceKind, recordId);
    const existing = await this.calendar.find(sourceKind, recordId);

    if (existing) {
      const readBack = await this.calendar.get(existing.id);
      if (!verifiedEvent(readBack, sourceKind, recordId, payable.date)) {
        throw new Error("Calendar event verification failed");
      }
      return { eventId: readBack.id, htmlLink: readBack.htmlLink, reused: true };
    }

    const amount = payable.amount === null
      ? ""
      : ` — ${formatCurrency(payable.amount, payable.currency)}`;
    const inserted = await this.calendar.insert({
      summary: `Pay ${payable.name}${amount}`,
      description: [
        payable.counterparty ? `Payee: ${payable.counterparty}` : null,
        `YourOS: ${payable.href}`,
      ].filter(Boolean).join("\n"),
      date: payable.date,
      endDate: nextDate(payable.date),
      privateProperties: {
        yourosSourceKind: sourceKind,
        yourosRecordId: recordId,
      },
      reminderMinutes: REMINDER_MINUTES,
    });
    const readBack = await this.calendar.get(inserted.id);
    if (!verifiedEvent(readBack, sourceKind, recordId, payable.date)) {
      throw new Error("Calendar event verification failed");
    }
    return { eventId: readBack.id, htmlLink: readBack.htmlLink, reused: false };
  }
}

function mapGoogleEvent(event: calendar_v3.Schema$Event): CalendarEventRecord | null {
  if (!event.id || !event.start?.date || !event.end?.date) return null;
  return {
    id: event.id,
    htmlLink: event.htmlLink ?? null,
    summary: event.summary ?? "Payment reminder",
    description: event.description ?? null,
    date: event.start.date,
    endDate: event.end.date,
    privateProperties: event.extendedProperties?.private ?? {},
    reminderMinutes: (event.reminders?.overrides ?? [])
      .map((reminder) => reminder.minutes)
      .filter((minutes): minutes is number => typeof minutes === "number"),
  };
}

export class GoogleCalendarGateway implements PayableCalendarGateway {
  constructor(private readonly calendar: calendar_v3.Calendar) {}

  async find(sourceKind: string, recordId: string): Promise<CalendarEventRecord | null> {
    const response = await this.calendar.events.list({
      calendarId: "primary",
      maxResults: 1,
      singleEvents: true,
      privateExtendedProperty: [
        `yourosSourceKind=${sourceKind}`,
        `yourosRecordId=${recordId}`,
      ],
    });
    return mapGoogleEvent(response.data.items?.[0] ?? {});
  }

  async insert(input: Omit<CalendarEventRecord, "id" | "htmlLink">): Promise<CalendarEventRecord> {
    const response = await this.calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary: input.summary,
        description: input.description,
        start: { date: input.date },
        end: { date: input.endDate },
        extendedProperties: { private: input.privateProperties },
        reminders: {
          useDefault: false,
          overrides: input.reminderMinutes.map((minutes) => ({ method: "popup", minutes })),
        },
      },
    });
    const mapped = mapGoogleEvent(response.data);
    if (!mapped) throw new Error("Calendar did not return a complete event");
    return mapped;
  }

  async get(eventId: string): Promise<CalendarEventRecord | null> {
    const response = await this.calendar.events.get({ calendarId: "primary", eventId });
    return mapGoogleEvent(response.data);
  }
}
