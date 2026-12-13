import "server-only";

import type { gmail_v1 } from "googleapis";

import type { GmailBillMessage } from "@/lib/bill-intake/types";
import { billGmailQuery } from "@/lib/bill-intake/provider-rules";

export const BILL_GMAIL_QUERY = billGmailQuery();

function decodeBase64Url(value: string): string {
  return Buffer.from(value.replaceAll("-", "+").replaceAll("_", "/"), "base64").toString("utf8");
}

function collectBodies(part: gmail_v1.Schema$MessagePart | undefined): string[] {
  if (!part) return [];
  const nested = (part.parts ?? []).flatMap(collectBodies);
  if (!part.body?.data) return nested;
  const decoded = decodeBase64Url(part.body.data);
  return part.mimeType === "text/plain" ? [decoded, ...nested] : [...nested, decoded];
}

export function sanitizeEmailBody(value: string): string {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&euro;/gi, "€")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 10_000);
}

function header(payload: gmail_v1.Schema$MessagePart | undefined, name: string): string {
  return payload?.headers?.find((item) => item.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

export interface BillGmailSource {
  searchRecent(): Promise<GmailBillMessage[]>;
}

export class GoogleGmailClient implements BillGmailSource {
  constructor(private readonly gmail: gmail_v1.Gmail) {}

  async searchRecent(): Promise<GmailBillMessage[]> {
    const listed = await this.gmail.users.messages.list({
      userId: "me",
      q: BILL_GMAIL_QUERY,
      maxResults: 100,
    });
    const messages = await Promise.all((listed.data.messages ?? []).map(async ({ id }) => {
      if (!id) return null;
      const response = await this.gmail.users.messages.get({ userId: "me", id, format: "full" });
      const message = response.data;
      if (!message.id || !message.threadId) return null;
      const received = Number(message.internalDate);
      return {
        messageId: message.id,
        threadId: message.threadId,
        receivedAt: Number.isFinite(received) ? new Date(received).toISOString() : new Date().toISOString(),
        sender: header(message.payload, "From"),
        subject: header(message.payload, "Subject"),
        body: sanitizeEmailBody(collectBodies(message.payload).join("\n")),
      } satisfies GmailBillMessage;
    }));
    return messages.filter((message): message is GmailBillMessage => message !== null);
  }
}
