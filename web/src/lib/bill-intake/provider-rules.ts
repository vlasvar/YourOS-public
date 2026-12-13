import type { ExtractedBill } from "@/lib/bill-intake/types";

/**
 * Bill-email providers are configured by each owner. None are built in:
 * a fresh installation recognises no provider until the owner lists their
 * own in YOUROS_BILL_PROVIDERS (server-only JSON array), for example:
 * [{"provider":"Example Water","domains":["water.example"],
 *   "markers":["water bill"],"bill":"Water bill"}]
 * Add "noticeOnly":true for senders whose messages without an amount or
 * due date should be staged as notices instead of bills needing review.
 */
export type ProviderRule = {
  provider: string;
  domains: string[];
  markers: string[];
  bill: string;
  noticeOnly?: boolean;
};

function isRule(value: unknown): value is ProviderRule {
  if (!value || typeof value !== "object") return false;
  const rule = value as Record<string, unknown>;
  const strings = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === "string" && s.trim());
  return (
    typeof rule.provider === "string" && Boolean(rule.provider.trim()) &&
    typeof rule.bill === "string" && Boolean(rule.bill.trim()) &&
    strings(rule.domains) && strings(rule.markers) &&
    (rule.noticeOnly === undefined || typeof rule.noticeOnly === "boolean")
  );
}

/** Owner-configured provider rules; empty when unset or invalid. */
export function configuredBillProviders(
  env: Record<string, string | undefined> = process.env,
): ProviderRule[] {
  const raw = env.YOUROS_BILL_PROVIDERS?.trim();
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRule).map((rule) => ({
      provider: rule.provider.trim(),
      bill: rule.bill.trim(),
      domains: rule.domains.map((d) => d.trim().toLowerCase()),
      markers: rule.markers.map((m) => m.trim().toLowerCase()),
      noticeOnly: rule.noticeOnly === true,
    }));
  } catch {
    return [];
  }
}

/** Gmail search query covering only the owner's configured providers. */
export function billGmailQuery(providers: ProviderRule[] = configuredBillProviders()): string {
  if (!providers.length) return "newer_than:90d subject:(__youros_no_providers_configured__)";
  const domains = [...new Set(providers.flatMap((p) => p.domains))];
  const markers = [...new Set(providers.flatMap((p) => p.markers))];
  return [
    "newer_than:90d",
    `(from:(${domains.join(" OR ")})`,
    `OR subject:(${markers.join(" OR ")}))`,
  ].join(" ");
}

function senderDomain(sender: string): string {
  const match = sender.toLowerCase().match(/@([a-z0-9.-]+)/);
  return match?.[1]?.replace(/[>),;].*$/, "") ?? "";
}

function validDate(day: number, month: number, year: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

export function parseBillDate(text: string): string | null {
  const match = text.match(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](20\d{2})\b/);
  return match ? validDate(Number(match[1]), Number(match[2]), Number(match[3])) : null;
}

export function parseBillAmount(text: string): number | null {
  const patterns = [
    /(?:€|eur)\s*(\d{1,6}(?:[.,]\d{1,2})?)/i,
    /(?:ποσό|σύνολο|πληρωτέο|amount(?:\s+due)?)\D{0,16}(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i,
    /(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:€|eur)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const amount = Number(match[1].replace(",", "."));
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  return null;
}

export function extractKnownProviderBill(
  input: { sender: string; subject: string; body: string },
  providers: ProviderRule[] = configuredBillProviders(),
): ExtractedBill | null {
  const domain = senderDomain(input.sender);
  const haystack = `${input.subject}\n${input.body}`.toLowerCase();
  const rule = providers.find(
    (candidate) =>
      candidate.domains.some((trusted) => domain === trusted || domain.endsWith(`.${trusted}`)) &&
      candidate.markers.some((marker) => haystack.includes(marker)),
  );
  if (!rule) return null;

  const amount = parseBillAmount(haystack);
  const dueDate = parseBillDate(haystack);
  const noticeOnly = rule.noticeOnly === true && (!amount || !dueDate);
  const complete = amount !== null && dueDate !== null;
  return {
    provider: rule.provider,
    bill: rule.bill,
    dueDate,
    amount,
    currency: "EUR",
    evidenceStatus: noticeOnly ? "Notice only" : complete ? "Confirmed candidate" : "Needs review",
    sourceEvidence: `Trusted ${rule.provider} email`,
  };
}
