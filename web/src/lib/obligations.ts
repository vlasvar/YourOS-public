import "server-only";

import { appNow } from "@/lib/clock";
import { loadDailyRegister } from "@/lib/active-register/daily-budget";
import { ActiveRegisterRepository } from "@/lib/active-register/repository";
import { SheetsBillIntakeRepository } from "@/lib/bill-intake/repository";
import type { BillCandidate } from "@/lib/bill-intake/types";
import { isCommandCenterDemo } from "@/lib/demo-mode";
import { athensToday } from "@/lib/insights/dates";
import { nextCycleFromRegister } from "@/lib/next-cycle";
import { buildObligations, visibleCandidates, type ObligationsModel } from "@/lib/obligations-model";

export type CandidatesResult =
  | { ok: true; candidates: BillCandidate[] }
  | { ok: false };

export type ObligationsPageData =
  | {
      ok: true;
      model: ObligationsModel;
      paymentAccounts: string[];
      refreshedAt: string;
      candidates: CandidatesResult;
    }
  | { ok: false; sources: string[] };

/** Synthetic e-mail candidates for demo mode (no Gmail, no Sheets). */
export function demoCandidates(now: Date): BillCandidate[] {
  const at = now.toISOString();
  const ago = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
  const day = (days: number) => athensToday(new Date(now.getTime() + days * 86400000));
  const base = {
    gmailMessageId: "demo-msg", threadId: "demo-thread", currency: "EUR", notes: null,
    createdAt: at, updatedAt: at, reviewedAt: null, linkedBillRecordId: null, scanStatus: "Pending review" as const,
    sourceEvidence: "Synthetic demo e-mail",
  };
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  return [
    // still relevant: received recently
    {
      ...base, candidateId: id(1), gmailMessageId: "demo-msg-1", fingerprint: "demo-1",
      receivedAt: ago(2), provider: "Lumen Power", bill: "Lumen Power bill", dueDate: day(9),
      amount: 84.1, evidenceStatus: "Confirmed candidate",
    },
    {
      ...base, candidateId: id(2), gmailMessageId: "demo-msg-2", fingerprint: "demo-2",
      receivedAt: ago(1), provider: "Nimbus Mobile", bill: "Nimbus Mobile plan", dueDate: null,
      amount: null, evidenceStatus: "Needs review",
    },
    // stale, as left by the old scan: hidden
    {
      ...base, candidateId: id(3), gmailMessageId: "demo-msg-3", fingerprint: "demo-3",
      receivedAt: ago(110), provider: "Aegis Insurance", bill: "Aegis premium notice", dueDate: null,
      amount: null, evidenceStatus: "Notice only",
    },
    {
      ...base, candidateId: id(4), gmailMessageId: "demo-msg-4", fingerprint: "demo-4",
      receivedAt: ago(95), provider: "Aegis Insurance", bill: "Aegis premium notice", dueDate: null,
      amount: null, evidenceStatus: "Notice only",
    },
    {
      ...base, candidateId: id(5), gmailMessageId: "demo-msg-5", fingerprint: "demo-5",
      receivedAt: ago(33), provider: "City Water co-op", bill: "City Water notice", dueDate: day(-12),
      amount: 41.2, evidenceStatus: "Confirmed candidate",
    },
    // recent, but the Schedule row it points at is already paid: hidden
    {
      ...base, candidateId: id(6), gmailMessageId: "demo-msg-6", fingerprint: "demo-6",
      receivedAt: ago(5), provider: "Nimbus Mobile", bill: "Nimbus Mobile plan (paid)", dueDate: null,
      amount: 29.9, evidenceStatus: "Confirmed candidate", linkedBillRecordId: "sch-mobile-now",
    },
    // already resolved: hidden
    {
      ...base, candidateId: id(7), gmailMessageId: "demo-msg-7", fingerprint: "demo-7",
      receivedAt: ago(50), provider: "Lumen Power", bill: "Lumen Power bill", dueDate: day(-20),
      amount: 75, evidenceStatus: "Confirmed candidate", scanStatus: "Approved", reviewedAt: ago(48),
    },
  ];
}

async function loadCandidates(now: Date): Promise<CandidatesResult> {
  if (isCommandCenterDemo()) return { ok: true, candidates: demoCandidates(now) };
  try {
    const list = await new SheetsBillIntakeRepository(new ActiveRegisterRepository()).list();
    return { ok: true, candidates: list };
  } catch {
    return { ok: false };
  }
}

/**
 * Everything /obligations needs. The Schedule matrix, the Today cells, the
 * accounts and the daily lines all come from the ONE cached `loadDailyRegister`
 * batchGet; the e-mail candidates (INBOX tab) are a second, isolated read whose
 * failure only degrades the "Από e-mail" section. Demo mode: fixtures only.
 */
export async function loadObligations(now: Date = appNow()): Promise<ObligationsPageData> {
  let register;
  try {
    register = await loadDailyRegister(now);
  } catch {
    return { ok: false, sources: ["Schedule", "Today", "Budget"] };
  }
  const today = athensToday(now);
  const loaded = await loadCandidates(now);
  // Only what is still worth a look (stale scans, resolved and already-paid ones are hidden).
  const candidates: CandidatesResult = loaded.ok
    ? { ok: true, candidates: visibleCandidates(loaded.candidates, today, register.scheduleMatrix) }
    : loaded;
  const model = buildObligations({
    today,
    scheduleMatrix: register.scheduleMatrix,
    todayCells: register.today,
    picture: register.picture,
    lines: register.picture.items.map((i) => ({
      id: i.id, paymentId: i.paymentId, name: i.name, dueDate: i.dueDate, amount: i.amount, paid: i.paid, type: i.type,
    })),
    // Same function and inputs as the home screen's next-cycle row (no extra Sheets read).
    next: nextCycleFromRegister(register),
  });
  const paymentAccounts = [
    ...new Set(register.accountRows.map((r) => String(r[1] ?? "").trim()).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));
  return { ok: true, model, paymentAccounts, refreshedAt: register.picture.refreshedAt, candidates };
}
