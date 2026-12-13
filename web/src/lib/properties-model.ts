import { profile } from "@/lib/profile";
/**
 * Pure model of Ακίνητα & μισθώσεις, built from the `Properties` tab
 * (A–N: ID | Ακίνητο | Διεύθυνση | Τύπος | Ιδιοκτήτης | Κατάσταση | Μισθωτής |
 * Μίσθωμα €/μήνα | Έναρξη | Λήξη | Εγγύηση € | Έγγραφο | Στο budget του the owner | Σημείωση).
 * Unknown stays `null` and renders "—" / "Δεν έχει καταγραφεί"; it is never 0.
 */
import type { Iso } from "@/lib/insights/dates";
import { num, parseSheetDate } from "@/lib/insights/obligation-buckets";

export const PROPERTIES_RANGE = "'Properties'!A1:N60";
export const PROPERTY_STATUS_UNKNOWN = "Not recorded";

export type PropertyRecord = {
  id: string;
  name: string;
  address: string | null;
  type: string | null;
  owner: string | null;
  /** Raw status text; null when the Sheet has none. */
  status: string | null;
  tenant: string | null;
  monthlyRent: number | null;
  leaseStart: Iso | null;
  leaseEnd: Iso | null;
  deposit: number | null;
  documentUrl: string | null;
  /** "Ναι" → true, "Όχι" → false, blank/other → null. */
  inOwnerBudget: boolean | null;
  note: string | null;
};

const text = (v: unknown): string | null => {
  const s = String(v ?? "").trim();
  return s ? s : null;
};

const yesNo = (v: unknown): boolean | null => {
  const s = String(v ?? "").trim().toLowerCase();
  if (/^(ναι|yes|y|1|true)$/.test(s)) return true;
  if (/^(όχι|οχι|no|n|0|false)$/.test(s)) return false;
  return null;
};

/** `Properties`!A1:N60, header in row 0. Rows without an ID or a name are skipped. */
export function parsePropertyRows(values: readonly (readonly unknown[])[]): PropertyRecord[] {
  return values
    .slice(1)
    .filter((r) => text(r[0]) && text(r[1]))
    .map((r) => ({
      id: String(r[0]).trim(),
      name: String(r[1]).trim(),
      address: text(r[2]),
      type: text(r[3]),
      owner: text(r[4]),
      status: text(r[5]),
      tenant: text(r[6]),
      monthlyRent: num(r[7]),
      leaseStart: parseSheetDate(r[8]),
      leaseEnd: parseSheetDate(r[9]),
      deposit: num(r[10]),
      documentUrl: /^https?:\/\//i.test(String(r[11] ?? "").trim()) ? String(r[11]).trim() : null,
      inOwnerBudget: yesNo(r[12]),
      note: text(r[13]),
    }));
}

/** Only "Μισθωμένο" counts as rented; any other (free) text is shown as it is and left out of the rent total. */
export const isRented = (p: Pick<PropertyRecord, "status">): boolean => /^(μισθωμένο|μισθωμενο|rented)$/i.test((p.status ?? "").trim());

const isOwner = (owner: string | null) => (owner ?? "").trim().toLowerCase() === profile.ownerKey.toLowerCase();

export type PropertyGroup = { owner: string; mine: boolean; rows: PropertyRecord[] };

export type PropertiesModel = {
  rows: PropertyRecord[];
  groups: PropertyGroup[];
  rentedCount: number;
  unknownStatusCount: number;
  /** Sum of the known rents of rented properties; null when none is known. */
  monthlyRent: number | null;
  /** True when part of that rent is somebody else's income (owner ≠ the owner or "Στο budget" = Όχι). */
  rentIsOthers: boolean;
  /** Owner names whose rent is in the sum without being the owner' income. */
  rentOwners: string[];
  nextLeaseEnd: { id: string; name: string; date: Iso } | null;
};

export function propertiesModel(rows: PropertyRecord[], today: Iso): PropertiesModel {
  const rented = rows.filter(isRented);
  const rents = rented.map((p) => p.monthlyRent).filter((v): v is number => v !== null);
  const others = rented.filter((p) => !isOwner(p.owner) || p.inOwnerBudget === false);
  const upcoming = rows
    .filter((p): p is PropertyRecord & { leaseEnd: Iso } => p.leaseEnd !== null && p.leaseEnd >= today)
    .sort((a, b) => a.leaseEnd.localeCompare(b.leaseEnd))[0];

  const order: string[] = [];
  const byOwner = new Map<string, PropertyRecord[]>();
  for (const p of rows) {
    const key = p.owner ?? "Unknown owner";
    if (!byOwner.has(key)) order.push(key);
    byOwner.set(key, [...(byOwner.get(key) ?? []), p]);
  }
  // the owner' own properties first, then the others in sheet order.
  order.sort((a, b) => Number(isOwner(b)) - Number(isOwner(a)));

  return {
    rows,
    groups: order.map((owner) => ({ owner, mine: isOwner(owner), rows: byOwner.get(owner) ?? [] })),
    rentedCount: rented.length,
    unknownStatusCount: rows.filter((p) => p.status === null).length,
    monthlyRent: rents.length ? Math.round(rents.reduce((a, v) => a + v, 0) * 100) / 100 : null,
    rentIsOthers: others.length > 0,
    rentOwners: [...new Set(others.map((p) => p.owner).filter((o): o is string => Boolean(o)))],
    nextLeaseEnd: upcoming ? { id: upcoming.id, name: upcoming.name, date: upcoming.leaseEnd } : null,
  };
}
