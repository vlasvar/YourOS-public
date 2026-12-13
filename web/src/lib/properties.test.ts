import type { sheets_v4 } from "googleapis";
import { describe, expect, it, vi } from "vitest";

import { ACTIVE_REGISTER_ID } from "@/lib/active-register/model";
import { parsePropertyRows, propertiesModel } from "@/lib/properties-model";

const HEADER = ["ID", "Ακίνητο", "Address", "Type", "Owner", "Status", "Tenant", "Rent €/month", "Έναρξη", "Due", "Deposit €", "Έγγραφο", "In budget of Alex", "Note"];
const ROWS = [
  HEADER,
  ["p1", "Test flat 1", "Test St 1", "Διαμέρισμα", "Τίμη", "Μισθωμένο", "Test Tenant", 350, "01/03/2026", "28/02/2027", 350, "https://example.com/l1.pdf", "No", "σημ."],
  ["p2", "Test flat 2", "Test St 2", "Διαμέρισμα", "Τίμη", "Μισθωμένο", "Other Tenant", "€ 300,00", 46100, "31/12/2026", "", "", "No", ""],
  ["p3", "Test shop", "Test Ave 23", "Κατάστημα", "Alex", "", "", "", "", "", "", "", "Yes", ""],
  ["", "no id", "", "", "", "", "", "", "", "", "", "", "", ""],
];

const clientWith = (impl: () => Promise<unknown>) => {
  const get = vi.fn(impl);
  return { get, client: { spreadsheets: { values: { get } } } as unknown as sheets_v4.Sheets };
};

describe("parsePropertyRows / propertiesModel", () => {
  const rows = parsePropertyRows(ROWS);
  it("parses A–N, skipping rows without an id", () => {
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ owner: "Τίμη", monthlyRent: 350, leaseStart: "2026-03-01", leaseEnd: "2027-02-28", inOwnerBudget: false, documentUrl: "https://example.com/l1.pdf" });
    expect(rows[1]).toMatchObject({ monthlyRent: 300, leaseStart: "2026-03-19" });
    expect(rows[2]).toMatchObject({ status: null, monthlyRent: null, inOwnerBudget: true });
  });

  it("sums rented rent, flags it as the wife's income, never turns unknown into 0", () => {
    const m = propertiesModel(rows, "2026-11-14");
    expect(m.monthlyRent).toBe(650);
    expect(m.rentedCount).toBe(2);
    expect(m.rentIsOthers).toBe(true);
    expect(m.rentOwners).toEqual(["Τίμη"]);
    expect(m.unknownStatusCount).toBe(1);
    expect(m.nextLeaseEnd).toMatchObject({ id: "p2", date: "2026-12-31" });
    expect(m.groups.map((g) => g.owner)).toEqual(["Alex", "Τίμη"]);
    const free = propertiesModel([{ ...rows[0], status: "Η μίσθωση έληξε in έγγραφο — θέλει επιβεβαίωση" }], "2026-11-14");
    expect(free.rentedCount).toBe(0);
    expect(free.monthlyRent).toBeNull();
    expect(propertiesModel([rows[2]], "2026-11-14").monthlyRent).toBeNull();
  });
});

describe("listProperties", () => {
  it("reads 'Properties'!A1:N60 in ONE values.get", async () => {
    const { listProperties } = await import("./properties");
    const { get, client } = clientWith(async () => ({ data: { values: ROWS } }));
    const result = await listProperties(client);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(expect.objectContaining({ spreadsheetId: ACTIVE_REGISTER_ID, range: "'Properties'!A1:N60" }));
    expect(result).toMatchObject({ ok: true });
  });

  it("a missing tab is a typed error naming it, never a throw", async () => {
    const { listProperties } = await import("./properties");
    const { client } = clientWith(async () => {
      throw new Error("Unable to parse range: 'Properties'!A1:N60");
    });
    expect(await listProperties(client)).toMatchObject({ ok: false, tab: "Properties" });
  });
});
